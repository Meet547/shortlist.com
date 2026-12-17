import {useEffect,useState} from 'react';
import {analyzeInBackground} from './resume-tasks.js';

export function useResumeAnalysis(input,delay=0){
  const [completed,setCompleted]=useState(null);
  useEffect(()=>{
    if(!input)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      analyzeInBackground(input,controller.signal).then(result=>{
        if(!controller.signal.aborted)setCompleted({input,result});
      }).catch(error=>{
        if(!controller.signal.aborted)setCompleted({input,error:error.message});
      });
    },delay);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[input,delay]);
  return input&&completed?.input===input?completed:null;
}
