import React,{useEffect,useState} from 'react';

const HOLD_MS=4000;
const REVEAL_MS=820;

export function LoadingScreen({message='Opening your workspace',opening=false,revealing=false}){
  return <div className={`loading-screen ${opening?'opening-curtain':'loading-screen-overlay'}`}
    data-revealing={revealing} role="status" aria-live="polite" aria-busy={!revealing}>
    <div className="loading-content">
      <div className="loading-bars" aria-hidden="true"><i/><i/><i/><i/></div>
      <strong>shortlist<span>.</span></strong>
      <p>{message}</p>
      <div className="loading-track" aria-hidden="true"><span/></div>
    </div>
  </div>;
}

export function WorkspaceOpening({children}){
  const [phase,setPhase]=useState('loading');

  useEffect(()=>{
    // Wait for the cover to reach the screen before starting the minimum hold.
    let revealTimer,finishTimer;
    let secondFrame;
    const firstFrame=requestAnimationFrame(()=>{
      secondFrame=requestAnimationFrame(()=>{
        revealTimer=setTimeout(()=>{
          setPhase('revealing');
          finishTimer=setTimeout(()=>setPhase('ready'),REVEAL_MS);
        },HOLD_MS);
      });
    });
    return ()=>{
      cancelAnimationFrame(firstFrame);
      if(secondFrame!==undefined)cancelAnimationFrame(secondFrame);
      clearTimeout(revealTimer);
      clearTimeout(finishTimer);
    };
  },[]);

  return <>
    <div className="opening-workspace" data-phase={phase} inert={phase!=='ready'}>{children}</div>
    {phase!=='ready'&&<LoadingScreen opening revealing={phase==='revealing'}/>}
  </>;
}
