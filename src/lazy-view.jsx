import React,{lazy,Suspense} from 'react';

class ChunkError extends Error {}

export function lazyView(importModule,name){
  let pending,loaded;
  const load=()=>pending??=importModule().then(module=>{
    loaded={default:module[name]};
    return loaded;
  }).catch(cause=>{throw new ChunkError('Shortlist could not load this screen.',{cause});});
  // Let React read an already preloaded screen during the synchronous DOM update.
  const Component=lazy(()=>loaded?{then:resolve=>resolve(loaded)}:load());
  return {Component,load};
}

export function preloadOnIntent(load){
  const preload=()=>{void load().catch(()=>{});};
  return {onPointerEnter:preload,onFocus:preload,onTouchStart:preload};
}

class ChunkBoundary extends React.Component{
  state={error:null};
  static getDerivedStateFromError(error){return {error};}
  render(){
    const {error}=this.state;
    if(!error)return this.props.children;
    if(!(error instanceof ChunkError))throw error;
    return <div className="app-error" role="alert">
      <p>{error.message}</p>
      <button className="button primary" onClick={()=>window.location.reload()}>Try again</button>
    </div>;
  }
}

export function LazyView({view,...props}){
  return <ChunkBoundary><Suspense fallback={<p role="status">Loading…</p>}>
    <view.Component {...props}/>
  </Suspense></ChunkBoundary>;
}
