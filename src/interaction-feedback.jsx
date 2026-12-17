import {useEffect} from 'react';

export function useInteractionFeedback(){
  useEffect(()=>{
    const clips=new Map();
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    const context=AudioContext?new AudioContext({latencyHint:'interactive'}):null;
    const buffers=new Map();
    let current=null;
    for(const name of ['click1','click3','switch6','switch12']){
      const url=`/audio/${name}.ogg`;
      const audio=new Audio(url);
      audio.volume=.18;audio.preload='auto';audio.load();clips.set(name,audio);
      if(context)fetch(url).then(response=>response.arrayBuffer())
        .then(bytes=>context.decodeAudioData(bytes)).then(buffer=>buffers.set(name,buffer)).catch(()=>{});
    }
    let lastActivation=0;
    function activate(event){
      const target=event.target instanceof Element?event.target:null;
      const control=target?.closest('button, a[href], summary, [role="button"], [role="option"], input[type="checkbox"], input[type="radio"]');
      if(!control||control.closest('[disabled], [aria-disabled="true"], [inert], [data-feedback="off"]'))return;
      const now=performance.now();
      if(now-lastActivation<65)return;
      lastActivation=now;
      const label=(control.getAttribute('aria-label')||control.textContent||'').trim();
      const important=control.matches('.primary, .tessel-button, [type="submit"]')||/^(review resume|update review|download|save review|apply|create account|log in|sign out|start over|confirm deletion)/i.test(label);
      const destructive=/^(start over|sign out|confirm deletion)/i.test(label);
      const disclosure=control.matches('summary, [aria-haspopup], [role="option"], input');
      const clip=destructive?'switch12':important?'click3':disclosure?'switch6':'click1';
      context?.resume().catch(()=>{});
      const buffer=buffers.get(clip);
      if(context&&buffer){
        const source=context.createBufferSource();
        const gain=context.createGain();gain.gain.value=.18;
        source.buffer=buffer;source.connect(gain);gain.connect(context.destination);source.start();
      }else{
        const audio=clips.get(clip);
        current?.pause();current=audio;
        if(audio){audio.currentTime=0;audio.play().catch(()=>{});}
      }
      if(important)navigator.vibrate?.(destructive?12:8);
    }
    // Click capture handles keyboard and touch activation, including portal controls.
    document.addEventListener('click',activate,true);
    return ()=>{
      document.removeEventListener('click',activate,true);
      current?.pause();context?.close().catch(()=>{});
    };
  },[]);
}
