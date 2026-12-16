import React from 'react';

const colors=['ember','iris','tide','flare','orchid','cobalt'];

export function ColorRibbons(){
  return <div className="ribbons" aria-hidden="true">
    {colors.map(color=><div key={color} className={`ribbon ${color}`}><i/><i/><i/><i/></div>)}
  </div>;
}
