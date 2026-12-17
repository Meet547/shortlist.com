import {history,productScreen} from './lazy-screens.js';
import {preloadOnIntent} from './lazy-view.jsx';
import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';

const Navigation=createContext(null);
const pages={
  '/':'Private Resume Review','/pricing':'Pricing','/login':'Log in','/signup':'Sign up',
  '/forgot-password':'Reset password','/reset-password':'Choose a new password',
  '/auth/confirm':'Confirm your email','/account':'Account','/history':'Review history'
};
const pathname=()=>window.location.pathname.replace(/\/$/,'')||'/';

export function SiteNavigation({children}){
  const [path,setPath]=useState(pathname);
  const didNavigate=useRef(false);

  const navigate=useCallback((href,{replace=false}={})=>{
    if(href===window.location.pathname+window.location.search)return;
    window.history[replace?'replaceState':'pushState'](null,'',href);
    didNavigate.current=true;
    setPath(pathname());
  },[]);

  useEffect(()=>{
    const onPop=()=>{didNavigate.current=true;setPath(pathname());};
    window.addEventListener('popstate',onPop);
    return ()=>window.removeEventListener('popstate',onPop);
  },[]);

  useEffect(()=>{
    document.title=`${pages[path]??'Page not found'} | Shortlist`;
    if(!didNavigate.current)return;
    const heading=document.querySelector('[data-route-heading], .workspace:not([hidden]) h1');
    if(heading){
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
    }
    window.scrollTo({top:0,behavior:'instant'});
  },[path]);

  return <Navigation.Provider value={{path,navigate}}>{children}</Navigation.Provider>;
}

export function useSiteNavigation(){return useContext(Navigation);}

export function SiteLink({href,component:Component='a',children,onClick,...props}){
  const {navigate}=useSiteNavigation();
  const preload=()=>Promise.all([productScreen(href.split(/[?#]/)[0]).load(),...(href==='/history'?[history.load()]:[])]);
  return <Component href={href} {...(href==='/'?{}:preloadOnIntent(preload))} {...props} onClick={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    onClick?.(event);
    navigate(href);
  }}>{children}</Component>;
}
