// Remove only the different paths to the same fixture; retain severity, position and text.
export function normalize({exitCode,stdout,stderr}) {
  const clean=s=>s.replace(/(?:[^\s:'"]+\/)?Main\.lean:/g,'Main.lean:').replace(/\r\n/g,'\n');
  return {exitCode,stdout:clean(stdout),stderr:clean(stderr)};
}
export function conforms(f,r) {
  return r.exitCode===f.exitCode &&
    (f.out===undefined || (r.stdout===f.out && !r.stderr)) &&
    (f.error===undefined || f.error.test(r.stdout+r.stderr));
}
export function compare(f, raw, golden) {
  const actual=normalize(raw);
  return {id:f.id, matched:!raw.outputCapped && conforms(f,actual) &&
    Object.keys(actual).every(k=>actual[k]===golden?.[k]),actual,expected:golden};
}
