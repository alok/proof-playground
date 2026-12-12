import {spawnSync} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {cases} from '../web/cases.js';
import {normalize,conforms} from '../web/compare.js';
const lean=process.env.LEAN ?? 'lean';
const version=spawnSync(lean,['--version'],{encoding:'utf8'});
if(version.status!==0 || !version.stdout.includes('commit 5045d0056413266e57c625dcd7c365b10e377c52'))
  throw new Error('Need native Lean 4.34.1 (5045d005), got '+(version.stdout||version.error));
const dir=await mkdtemp(join(tmpdir(),'lean-parity-'));
const results={};
try {
  for(const f of cases) {
    const file=join(dir,'Main.lean');
    await writeFile(file,f.source);
    const r=spawnSync(lean,['-j1',...(f.mode==='run'?['--run']:[]),file],{encoding:'utf8',timeout:10000});
    if(r.error) throw r.error;
    const n=normalize({exitCode:r.status,stdout:r.stdout,stderr:r.stderr});
    if(!conforms(f,n)) throw new Error(f.id+' violates its independent oracle: '+JSON.stringify(n));
    results[f.id]=n;
  }
} finally {await rm(dir,{recursive:true,force:true});}
const baseline={reference:version.stdout.trim(),results};
await writeFile(new URL('../web/baseline.json',import.meta.url), JSON.stringify(baseline,null,2)+'\n');
console.log(Object.keys(results).length+' native fixtures checked');
