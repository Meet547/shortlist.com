import {useEffect,useRef} from 'react';

let observer;

export function useLoopingMotion(target){
  const ref=useRef(null);
  useEffect(()=>{
    const node=(target??ref).current;
    if(!node||!('IntersectionObserver' in window))return;
    observer??=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        target.toggleAttribute('data-motion-offscreen',!isIntersecting);
      }
    });
    observer.observe(node);
    return ()=>{observer.unobserve(node);node.removeAttribute('data-motion-offscreen');};
  },[target]);
  return ref;
}

export function usePauseHiddenMotion(){
  useEffect(()=>{
    const root=document.documentElement;
    const sync=()=>root.toggleAttribute('data-motion-hidden',document.hidden);
    sync();
    document.addEventListener('visibilitychange',sync);
    return ()=>{document.removeEventListener('visibilitychange',sync);root.removeAttribute('data-motion-hidden');};
  },[]);
}
