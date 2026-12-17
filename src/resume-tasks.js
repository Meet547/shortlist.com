let worker;
let nextId=0;
const pending=new Map();
class WorkerUnavailable extends Error {}

function runWorkerTask(type,value,signal){
  if(signal?.aborted)return Promise.reject(signal.reason);
  if(!worker){
    try{worker=new Worker(new URL('./resume-worker.js',import.meta.url),{type:'module'});}
    catch{return null;}
    worker.onmessage=({data:{id,result,error}})=>{
      pending.get(id)?.(result,error&&new Error(error));
    };
    worker.onerror=()=>{
      worker.terminate();
      worker=null;
      for(const settle of pending.values())settle(null,new WorkerUnavailable('The background review stopped.'));
    };
  }
  const id=++nextId;
  return new Promise((resolve,reject)=>{
    const finish=(result,error)=>{
      pending.delete(id);
      signal?.removeEventListener('abort',abort);
      if(error)reject(error);else resolve(result);
    };
    const abort=()=>finish(null,signal.reason);
    pending.set(id,finish);
    signal?.addEventListener('abort',abort,{once:true});
    try{worker.postMessage({id,type,value});}catch(error){finish(null,error);}
  });
}

export async function parseFile(file){
  if(!/\.pdf$/i.test(file.name)||typeof OffscreenCanvas==='function'){
    const task=runWorkerTask('parse',file);
    if(task){
      try{
        const parsed=await task;
        if(!parsed.extraction.segments?.some(page=>page.previewUnavailable))return parsed;
      }catch(error){
        // The browser's XML parser also handles valid XML that exceeds the worker parser's limits.
        if(!(error instanceof WorkerUnavailable)&&error.message!=='The DOCX contains invalid XML.')throw error;
      }
    }
  }
  const {parseLocalFile}=await import('./parsers.js');
  return parseLocalFile(file);
}

export async function analyzeInBackground(input,signal){
  const task=runWorkerTask('analyze',input,signal);
  if(task){
    try{return await task;}
    catch(error){if(!(error instanceof WorkerUnavailable))throw error;}
  }
  const {analyzeResume}=await import('./analyze-resume.js');
  signal?.throwIfAborted();
  return analyzeResume(input);
}
