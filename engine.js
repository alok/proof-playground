export class Engine {
  constructor({status=()=>{}}={}) {
    this.status=status;
    this.sequence=0;
  }
  run(source, mode='check', timeout=180000) {
    if (this.pending) return Promise.reject(new Error('A run is already active'));
    this.worker ??= new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    const id=++this.sequence;
    return new Promise((resolve,reject)=>{
      const settle=(error,result)=>{
        if(this.pending?.id!==id) return;
        clearTimeout(timer); this.pending=null;
        if(error) reject(error); else resolve(result);
      };
      const timer=setTimeout(()=>this.stop(new Error('Lean timed out; the worker was stopped.')),timeout);
      this.pending={id,settle};
      this.worker.onmessage=({data})=>{
        if(data.message) this.status(data.message);
        if(data.id!==id) return;
        settle(data.error ? new Error(data.error) : null,data.result);
      };
      this.worker.onerror=e=>this.stop(new Error(e.message || 'Lean worker failed'));
      this.worker.postMessage({id,source,mode});
    });
  }
  stop(reason=new Error('Stopped.')) {
    this.worker?.terminate(); this.worker=null;
    this.pending?.settle(reason);
  }
}
