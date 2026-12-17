import {flushSync} from 'react-dom';

export const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function transitionView(update,afterUpdate){
  const commit=()=>{
    flushSync(update);
    afterUpdate?.();
  };
  if(!document.startViewTransition||reducedMotion()||document.hidden){
    commit();
    return;
  }
  const transition=document.startViewTransition(commit);
  void transition.finished.catch(()=>{});
}

export function focusHeading(selector){
  const heading=document.querySelector(selector);
  if(!heading)return;
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
}
