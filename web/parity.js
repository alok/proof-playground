import {cases} from './cases.js';
import {compare} from './compare.js';
import {Engine} from './engine.js';
const status=document.querySelector('#status'), result=document.querySelector('#result'),
  run=document.querySelector('#run'), stop=document.querySelector('#stop');
const set=s=>{status.textContent=s;};
const engine=new Engine({status:set});
stop.onclick=()=>engine.stop();
run.onclick=async()=>{
  run.disabled=true;stop.disabled=false; result.textContent='';
  const rows=[];
  try {
    const request=await fetch('./baseline.json');
    if(!request.ok) throw Error('Native baseline could not be loaded');
    const baseline=await request.json();
    for(const f of cases){
      const row=compare(f,await engine.run(f.source,f.mode),baseline.results[f.id]);
      rows.push(row);
      result.textContent+=(row.matched?'PASS ':'FAIL ')+row.id+'\n';
      if(!row.matched) result.textContent+='  wasm   '+JSON.stringify(row.actual)+'\n  native '+JSON.stringify(row.expected)+'\n';
    }
    set(rows.filter(x=>x.matched).length+'/'+rows.length+' matched native Lean');
    document.body.dataset.finished='true';
  } catch(e){set(e.message); document.body.dataset.finished='error';}
  finally {run.disabled=false;stop.disabled=true;}
};
