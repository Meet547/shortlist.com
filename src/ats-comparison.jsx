import React,{useMemo,useState} from 'react';
import {ArrowDownRight,ArrowUpRight,ChevronDown,RefreshCw} from 'lucide-react';
import {Badge,Button,Notice} from './ui.jsx';
import {Card,CardContent,CardHeader,CardTitle} from './components/core/card.jsx';
import {Progress} from './components/core/progress.jsx';
import {SearchLab} from './detail-views.jsx';
import {ScoreAudit} from './inspection-views.jsx';
import {RecruiterView} from './recruiter-view.jsx';
import {comparePlatforms} from './recruiter.js';
import './ats-comparison.css';

const format=value=>value===null?'Unavailable':`${value}%`;
const formatDelta=value=>`${value<0?'−':'+'}${Math.abs(value)} pts`;
const MEDIUM_MATCH=50;
const HIGH_MATCH=85;
const matchLevels=[
  {id:'low',label:'Low',range:`Under ${MEDIUM_MATCH}%`},
  {id:'medium',label:'Medium',range:`${MEDIUM_MATCH}% to under ${HIGH_MATCH}%`},
  {id:'high',label:'High',range:`${HIGH_MATCH}% and above`}
];

export function AtsComparison({result,baseline,checked,stale,busy,onRun,onConfirmAnswers,applicationReviewed,tools}){
  const [platform,setPlatform]=useState('workday');
  const targeted=result.mode!=='general';
  const rows=useMemo(()=>checked&&targeted?comparePlatforms(result,applicationReviewed,baseline):[],[checked,targeted,result,applicationReviewed,baseline]);
  const top=rows.reduce((best,row)=>row.delta>0&&(!best||row.delta>best.delta)?row:best,null);
  const ordered=top?[top,...rows.filter(row=>row!==top)]:rows;

  if(!targeted)return null;

  return <section aria-label="Before and after ATS results" className="ats-comparison">
    {stale&&<Notice kind="pending" action={<Button kind="small primary" disabled={busy} onClick={onRun}>Refresh comparison <RefreshCw size={14}/></Button>}>The simulation settings changed. Refresh to compare both versions under the same settings.</Notice>}
    {!stale&&!checked&&<Button kind="primary" disabled={busy} onClick={onRun}>Run ATS simulations <RefreshCw size={14}/></Button>}
    {checked&&<>
      <p className="ats-score-note">{baseline?'Both versions use the same job description and criteria. Changes are shown in percentage points.':'The original resume score is unavailable for this saved review. The grid shows scores for the approved resume.'}</p>
      <ul className="ats-match-legend" aria-label="Simulated match score ranges">
        {matchLevels.map(level=><li key={level.id} data-match={level.id}><span aria-hidden="true"/><strong>{level.label}</strong> {level.range}</li>)}
      </ul>
      <div className="ats-bento" data-featured={Boolean(top)} aria-live="polite">
        {ordered.map(row=><AtsScoreCard key={row.id} row={row} featured={row===top} hasBaseline={Boolean(baseline)}/>)}
      </div>
      <div className="ats-diagnostic"><h2>Shortlist diagnostic score</h2><strong>{result.total} / 100</strong></div>
      <ScoreAudit result={result}/>
      <details className="tool-disclosure"><summary>Recruiter search and extracted keywords <ChevronDown size={15}/></summary><SearchLab result={result}/></details>
    </>}
    <details className="tool-disclosure"><summary>Configure application answers and inspect a provider <ChevronDown size={15}/></summary>
      <RecruiterView {...tools} selectedPlatform={platform} setSelectedPlatform={setPlatform} applicationReviewed={applicationReviewed}
        stale={stale} onRun={onConfirmAnswers} busy={busy}/>
    </details>
  </section>;
}

function AtsScoreCard({row,featured,hasBaseline}){
  const tone=row.delta>0?'gain':row.delta<0?'loss':'flat';
  const currentScore=format(row.score);
  const originalScore=format(row.beforeScore);
  const level=row.score>=HIGH_MATCH?matchLevels[2]:row.score>=MEDIUM_MATCH?matchLevels[1]:matchLevels[0];

  return <Card className="ats-score-card" data-featured={featured} data-change={tone} aria-labelledby={`ats-${row.id}`}>
    <CardHeader>
      <CardTitle as="h3" id={`ats-${row.id}`}>{row.name}</CardTitle>
      {featured&&<span className="ats-best">Largest gain</span>}
    </CardHeader>
    <CardContent>
      <div className="ats-score-line">
        <div className="ats-score-values">
          {hasBaseline&&<div><span>Before</span><strong>{originalScore}</strong></div>}
          <div><span>After</span><strong>{currentScore}</strong></div>
        </div>
        {row.delta!==null&&<span className="ats-change" aria-label={row.delta===0?'No change':`${Math.abs(row.delta)} percentage point ${row.delta>0?'gain':'loss'}`}>
          {row.delta>0&&<ArrowUpRight size={15} aria-hidden="true"/>}{row.delta<0&&<ArrowDownRight size={15} aria-hidden="true"/>}
          {row.delta===0?'No change':formatDelta(row.delta)}
        </span>}
      </div>
      {row.score!==null&&<div className="ats-match" data-match={level.id}>
        <div className="ats-score-track" style={row.beforeScore===null?undefined:{'--ats-before':`${row.beforeScore}%`}}>
          <Progress value={row.score} aria-label={`${row.name} revised score`} getAriaValueText={()=>`${currentScore}, ${level.label.toLowerCase()} match`}/>
          {row.beforeScore!==null&&<span className="ats-original-marker" aria-hidden="true"/>}
        </div>
        <span className="ats-match-label">{level.label} match</span>
      </div>}
      <p className="ats-score-rating">{row.score===null?'No applicable checks':row.rating}</p>
      <p className="ats-score-basis">{row.basis}.</p>
      {row.outcome&&<Badge tone={row.outcome.kind==='blocked'?'red':'neutral'}>{row.outcome.title}</Badge>}
      <AtsScoreDetails row={row} hasBaseline={hasBaseline}/>
    </CardContent>
  </Card>;
}

function AtsScoreDetails({row,hasBaseline}){
  const gained=row.changedEvidence.length>0;
  const lost=row.removedEvidence.length>0;
  if(!row.factors&&!row.note&&!gained&&!lost)return null;

  return <details className="ats-score-details">
    <summary>Score details <ChevronDown size={13} aria-hidden="true"/></summary>
    {row.factors&&<dl>{row.factors.map(factor=><div key={factor.label}>
      <dt>{factor.label}</dt><dd>{factor.before!==null&&`${factor.before} → `}{factor.value} / {factor.max}</dd>
    </div>)}</dl>}
    {gained&&<p><strong>{hasBaseline?'Newly matched':'Matched evidence'}</strong> {row.changedEvidence.join(', ')}.</p>}
    {lost&&<p><strong>No longer matched</strong> {row.removedEvidence.join(', ')}.</p>}
    {row.note&&<p>{row.note}</p>}
  </details>;
}
