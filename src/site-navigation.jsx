import {history,productScreen} from './lazy-screens.js';
import {preloadOnIntent} from './lazy-view.jsx';
import {focusHeading,transitionView} from './view-transition.js';
import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';

const Navigation=createContext(null);
const pages={
  '/':'Private Resume Review','/pricing':'Pricing','/login':'Log in','/signup':'Sign up',
  '/forgot-password':'Reset password','/reset-password':'Choose a new password',
  '/auth/confirm':'Confirm your email','/account':'Account','/history':'Review history'
};
const pathname=()=>window.location.pathname.replace(/\/$/,'')||'/';

async function loadRoute(path){
  if(path==='/')return;
  await Promise.allSettled([productScreen(path).load(),...(path==='/history'?[history.load()]:[])]);
}

export function SiteNavigation({children}){
  const [path,setPath]=useState(pathname);
  const entry=useRef(null),positions=useRef(new Map()),navigationId=useRef(0);

  const show=useCallback(async (url,{pop=false,replace=false}={})=>{
    const destination=new URL(url,window.location.href);
    if(!pop&&destination.href===window.location.href)return;
    const next=destination.pathname.replace(/\/$/,'')||'/';
    const id=++navigationId.current;
    await loadRoute(next);
    if(id!==navigationId.current)return;
    let committed=false;
    transitionView(()=>{
      if(id!==navigationId.current)return;
      if(entry.current)positions.current.set(entry.current,window.scrollY);
      if(!pop){
        const key=replace?entry.current:crypto.randomUUID();
        window.history[replace?'replaceState':'pushState']({shortlistEntry:key},'',destination.href);
      }
      entry.current=window.history.state?.shortlistEntry??null;
      setPath(next);
      committed=true;
    },()=>{
      if(!committed)return;
      window.scrollTo({top:pop?(positions.current.get(entry.current)??0):0,behavior:'instant'});
      focusHeading('[data-route-heading], .workspace:not([hidden]) h1');
    });
  },[]);

  useEffect(()=>{
    const previous=window.history.scrollRestoration;
    window.history.scrollRestoration='manual';
    entry.current=window.history.state?.shortlistEntry??crypto.randomUUID();
    window.history.replaceState({...window.history.state,shortlistEntry:entry.current},'');
    const onPop=()=>{void show(window.location.href,{pop:true});};
    window.addEventListener('popstate',onPop);
    return ()=>{
      window.history.scrollRestoration=previous;
      window.removeEventListener('popstate',onPop);
    };
  },[show]);

  useEffect(()=>{
    document.title=`${pages[path]??'Page not found'} | Shortlist`;
  },[path]);

  return <Navigation.Provider value={{path,navigate:show}}>{children}</Navigation.Provider>;
}

export function useSiteNavigation(){return useContext(Navigation);}

export function SiteLink({href,component:Component='a',children,onClick,...props}){
  const {navigate}=useSiteNavigation();
  const preload=()=>loadRoute(href.split(/[?#]/)[0]);
  return <Component href={href} {...(href==='/'?{}:preloadOnIntent(preload))} {...props} onClick={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    onClick?.(event);
    navigate(href);
  }}>{children}</Component>;
}
