import {Engine} from './engine.js';
const by=id=>document.getElementById(id);
const source=by('source'), mode=by('mode'), go=by('run'), stop=by('stop'), status=by('status'), output=by('result');
const engine=new Engine({status:s=>{status.textContent=s;}});
const examples={
  proof:['check','theorem reverse_twice (xs : List Nat) : xs.reverse.reverse = xs := by\n  simp\n\n#eval (List.range 6).reverse\n'],
  rejected:['check','theorem impossible : (2 : Nat) = 3 := by\n  rfl\n'],
  program:['run','def main : IO Unit := do\n  let xs := List.range 6\n  IO.println s!"sum = {xs.foldl (· + ·) 0}"\n']
};
function choose(){const [m,s]=examples[by('example').value];mode.value=m;source.value=s;}
by('example').onchange=choose; choose();
go.onclick=async()=>{
  go.disabled=true;stop.disabled=false;output.textContent='';
  try {
    const r=await engine.run(source.value,mode.value);
    status.textContent='Lean exited with ' + r.exitCode;
    output.textContent=(r.stdout+r.stderr || '(no diagnostics)')+(r.outputCapped?'\n[Output truncated]':'');
  } catch(e){status.textContent='Run not completed';output.textContent=e.message;}
  finally {go.disabled=false;stop.disabled=true;}
};
stop.onclick=()=>engine.stop();
addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();go.click();}});
