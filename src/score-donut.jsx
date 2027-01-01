import React,{useState} from 'react';
import {BudgetDonut} from './budget-donut.tsx';
import './budget-donut.css';
import './score-donut.css';

export function ScoreDonut({result}){
  const [selected,setSelected]=useState(null);
  const pillars=result.pillars||[];
  const active=selected===null?null:pillars[selected];
  return <section className="score-donut-card" aria-labelledby="score-donut-title">
    <div className="score-donut-heading"><div><span className="section-eyebrow">Your review score</span><h2 id="score-donut-title">Where your points went</h2><p>Select a slice or category to see the checks behind it.</p></div></div>
    <div className="score-donut-layout">
      <BudgetDonut pillars={pillars} total={result.total} onSelect={setSelected}/>
      <div className="score-donut-detail" aria-live="polite">
        {active?<><h3>{active.name}: {Number((active.max-active.earned).toFixed(1))} points missed</h3>{active.items.filter(item=>item.earned<item.max).length?<ul>{active.items.filter(item=>item.earned<item.max).map(item=><li key={item.name}><div><strong>{item.name}</strong><p>{item.explanation}</p></div><span>−{Number((item.max-item.earned).toFixed(1))}</span></li>)}</ul>:<p>Full points earned in this category.</p>}</>:<><h3>Your diagnostic score: {result.total} / 100</h3><p>The five slices are the scoring categories. Choose one to see its earned points and the checks that cost points. Use 3D and Flat to change the view.</p></>}
      </div>
    </div>
  </section>;
}
