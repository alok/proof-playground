// Browser host for the upstream wasm-llvm cooperative Lean build.
const maxSource = 128 * 1024;
const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
const digest = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))]
  .map(x => x.toString(16).padStart(2, '0')).join('');
const utf8 = new TextDecoder();
let boot;
let running = false;
async function get(path, sha, size) {
  // Static hosts may consume .gz as precompressed siblings instead of serving raw bytes.
  const published = path.endsWith('.gz') ? path.slice(0, -3) + '.bin' : path;
  const url = new URL('./runtime/' + published, import.meta.url);
  const r = await fetch(url, {credentials:'omit', redirect:'error'});
  assert(r.ok, 'Runtime asset failed: ' + path + ' (' + r.status + ')');
  const b = await r.arrayBuffer();
  assert((size === undefined || b.byteLength === size) && await digest(b) === sha, 'Asset checksum mismatch: ' + path);
  return b;
}
async function unzip(b, length) {
  const reader = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const out = new Uint8Array(length);
  let n = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      assert(n + value.length <= length, 'Asset grew beyond advertised size');
      out.set(value,n); n += value.length;
    }
    assert(n === length, 'Truncated decompressed asset');
    return out;
  } finally { await reader.cancel(); }
}
const announce = message => postMessage({message});
async function load() {
  assert(typeof WebAssembly.Suspending === 'function' && typeof WebAssembly.promising === 'function',
    'This browser lacks WebAssembly JSPI. Try a recent desktop Chromium browser.');
  announce('Verifying Lean 4.34.1 runtime…');
  const receipt = JSON.parse(utf8.decode(await get('producer-receipt.json',
    '2c0df6afd5a0734fb26e3bd30c3635e81fc826a330c25ac1b093abb945002795')));
  const asset = (name) => get(name, receipt.assets[name].sha256, receipt.assets[name].bytes);
  const index = JSON.parse(utf8.decode(await get('lean-init.index.json',
    '030b375cee435f12f7163c58c16d128340f9e20fa27a77ab646198be61906555')));
  const factoryUrl = URL.createObjectURL(new Blob([await asset('lean.mjs')], {type:'text/javascript'}));
  let createLean;
  try { ({default:createLean} = await import(factoryUrl)); }
  finally { URL.revokeObjectURL(factoryUrl); }
  const wasm = await unzip(await asset('lean.wasm.gz'), receipt.assets['lean.wasm.gz'].uncompressed.bytes);
  const mod = await WebAssembly.compile(wasm);
  const pack = new Uint8Array(index.totalBytes);
  for (const [i, c] of index.chunks.entries()) {
    announce('Loading Init library: ' + (i+1) + '/' + index.chunks.length);
    pack.set(await unzip(await get(c.path,c.sha256,c.bytes), c.uncompressedBytes), c.offset);
  }
  return {createLean, mod, pack, files:index.files};
}
async function run(source, mode) {
  const {createLean, mod, pack, files} = await (boot ??= load().catch(e=>{boot=null; throw e;}));
  announce('Running Lean locally…');
  let stdout = '', stderr = '', exitCode, totalOutput = 0, outputCapped = false;
  const memory = new WebAssembly.Memory({initial:4096, maximum:8192});
  const collect = (line, stream) => {
    totalOutput += line.length + 1;
    if(totalOutput > 256 * 1024) {outputCapped = true; return;}
    if(stream === 'out') stdout += line + '\n'; else stderr += line + '\n';
  };
  const lean = await createLean({noInitialRun:true, wasmMemory:memory,
    instantiateWasm(imports,receive) {
      const instance = new WebAssembly.Instance(mod,imports);
      receive(instance,mod); return instance.exports;
    },
    stdin:()=>null, readStdin:async()=>new Uint8Array(),
    print:line=>collect(line,'out'), printErr:line=>collect(line,'err'),
    onExit:status=>{exitCode=status;}
  });
  lean.FS.mkdirTree('/lean/bin');
  for (const f of files) {
    const target = '/lean/lib/lean/' + f.path;
    lean.FS.mkdirTree(target.slice(0,target.lastIndexOf('/')));
    lean.FS.writeFile(target,pack.subarray(f.offset,f.offset+f.bytes),{canOwn:true});
  }
  lean.FS.mkdirTree('/work');
  lean.FS.chdir('/work');
  lean.FS.writeFile('/work/Main.lean',source);
  try {
    const result = await lean.callMain(['-j1', ...(mode === 'run' ? ['--run'] : []), '/work/Main.lean']);
    if (Number.isInteger(result)) exitCode = result;
  } catch (e) {
    if (e?.name !== 'ExitStatus') throw e;
    exitCode = e.status;
  }
  assert(Number.isInteger(exitCode), 'Lean did not return an exit status');
  return {exitCode, stdout, stderr, outputCapped};
}
self.onmessage = async ({data}) => {
  if (running) return;
  const {id,source,mode} = data;
  running = true;
  try {
    assert(typeof source === 'string' && new TextEncoder().encode(source).length <= maxSource, 'Source exceeds 128 KiB');
    postMessage({id, result:await run(source,mode)});
  } catch (e) {postMessage({id,error:e?.message ?? String(e)});}
  finally {running=false;}
};
