import React from 'react';

// VantaUI Core Card's static slots, adapted to Shortlist's CSS.
export function Card({className,...props}){
  return <article {...props} className={className} data-slot="card"/>;
}

export function CardHeader(props){
  return <div {...props} data-slot="card-header"/>;
}

export function CardTitle({as:Tag='div',...props}){
  return <Tag {...props} data-slot="card-title"/>;
}

export function CardContent(props){
  return <div {...props} data-slot="card-content"/>;
}
