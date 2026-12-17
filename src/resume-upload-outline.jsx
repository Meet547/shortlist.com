import {useLoopingMotion} from './looping-motion.js';
import React,{useLayoutEffect,useState} from 'react';

// Adapted from VantaUI File Upload's Outline. Both paths start at the
// top center and follow the rounded frame to meet at the bottom center.
// https://www.vantaui.com/explore/core/core-file-upload
export function ResumeUploadOutline({target,reading}){
  const [box,setBox]=useState(null);
  useLoopingMotion(target);

  useLayoutEffect(()=>{
    const node=target.current;
    if(!node)return;
    const measure=()=>setBox({
      width:node.clientWidth-2,
      height:node.clientHeight-2,
      radius:Math.max(0,parseFloat(getComputedStyle(node).borderTopLeftRadius)-2),
    });
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(node);
    return ()=>observer.disconnect();
  },[target]);

  if(!box||box.width<=0||box.height<=0)return null;
  const {width:w,height:h}=box;
  const r=Math.min(box.radius,w/2,h/2),c=w/2;
  const threads=[
    `M${c} 0H${w-r}A${r} ${r} 0 0 1 ${w} ${r}V${h-r}A${r} ${r} 0 0 1 ${w-r} ${h}H${c}`,
    `M${c} 0H${r}A${r} ${r} 0 0 0 0 ${r}V${h-r}A${r} ${r} 0 0 0 ${r} ${h}H${c}`,
  ];

  return <svg aria-hidden="true" className="resume-upload-outline" data-reading={reading}
    viewBox={`0 0 ${w} ${h}`} fill="none">
    {threads.map(thread=><path key={thread} d={thread} pathLength="1"/>)}
  </svg>;
}
