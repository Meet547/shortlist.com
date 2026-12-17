import React from 'react';
import {useLoopingMotion} from './looping-motion.js';

const colors=['ember','iris','tide','flare','orchid','cobalt'];

export function ColorRibbons(){
  const motion=useLoopingMotion();
  return <div ref={motion} className="ribbons" aria-hidden="true">
    {colors.map(color=><div key={color} className={`ribbon ${color}`}><i/><i/><i/><i/></div>)}
  </div>;
}
