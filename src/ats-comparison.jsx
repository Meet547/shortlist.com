import React,{useMemo,useState} from 'react';
import {ArrowDownRight,ArrowUpRight,ChevronDown,RefreshCw} from 'lucide-react';
import {Badge,Button,Notice} from './ui.jsx';
import {Card,CardContent,CardHeader,CardTitle} from './components/core/card.jsx';
import {Progress} from './components/core/progress.jsx';
import {SearchLab} from './detail-views.jsx';
import {ScoreAudit} from './inspection-views.jsx';
import {ScoreDonut} from './score-donut.jsx';
import {RecruiterView} from './recruiter-view.jsx';
import {comparePlatforms} from './recruiter.js';
import {compareWriting} from './writing-quality.js';
import {revisionReport} from './revision-report.js';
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

export function AtsComparison({result,baseline,baselineScore,checked,stale,busy,onRun,onConfirmAnswers,applicationReviewed,tools}){
  const [platform,setPlatform]=useState('workday');
  const targeted=result.mode!=='general';
  const rows=useMemo(()=>checked&&targeted?comparePlatforms(result,applicationReviewed,baseline):[],[checked,targeted,result,applicationReviewed,baseline]);
  const writing=useMemo(()=>baseline?compareWriting(baseline.scoringText,result.scoringText):null,[baseline,result]);
  const report=useMemo(()=>baseline?revisionReport(baseline,result):null,[baseline,result]);
  const top=rows.reduce((best,row)=>row.delta>0&&(!best||row.delta>best.delta)?row:best,null);
  const ordered=top?[top,...rows.filter(row=>row!==top)]:rows;
  const sameText=baseline&&result.scoringText.trim()===baseline.scoringText.trim();
  const gained=rows.filter(row=>row.delta>0).length,lost=rows.filter(row=>row.delta<0).length;

  if(!targeted)return null;

  return <section aria-label="Before and after ATS results" className="ats-comparison">
    {stale&&<Notice kind="pending" action={<Button kind="small primary" disabled={busy} onClick={onRun}>Refresh comparison <RefreshCw size={14}/></Button>}>The simulation settings changed. Refresh to compare both versions under the same settings.</Notice>}
    {!stale&&!checked&&<Button kind="primary" disabled={busy} onClick={onRun}>Run ATS simulations <RefreshCw size={14}/></Button>}
    {checked&&<>
      {report&&<RevisionSummary report={report} originalScore={baselineScore??report.originalScore} originalScoreSaved={baselineScore!==null&&baselineScore!==undefined} writing={writing}/>}
      <p className="ats-score-note">{baseline?'Original and approved resume analyzed independently using the same job description, criteria and review date. Changes are shown in percentage points.':'The original resume score is unavailable for this saved review. The grid shows scores for the approved resume.'}</p>
      {baseline&&<Notice kind={gained?'success':'info'}>{sameText?'The approved resume has the same scored text as the original. Revise the draft to compare different content.':`Revised text confirmed. ${gained} of ${rows.length} simulations improved${lost?`, ${lost} declined`:''}.${!gained?' Wording changes may leave scores unchanged when no additional role evidence is present.':''}`}</Notice>}
      <ul className="ats-match-legend" aria-label="Simulated match score ranges">
        {matchLevels.map(level=><li key={level.id} data-match={level.id}><span aria-hidden="true"/><strong>{level.label}</strong> {level.range}</li>)}
      </ul>
      <div className="ats-bento" data-featured={Boolean(top)} aria-live="polite">
        {ordered.map(row=><AtsScoreCard key={row.id} row={row} featured={row===top} hasBaseline={Boolean(baseline)}/>)}
      </div>
      {!report&&<div className="ats-diagnostic"><h2>Shortlist diagnostic score</h2><strong>{result.total} / 100</strong></div>}
      <ScoreAudit result={result}/>
      <details className="tool-disclosure"><summary>Recruiter search and extracted keywords <ChevronDown size={15}/></summary><SearchLab result={result}/></details>
    </>}
    <details className="tool-disclosure"><summary>Configure application answers and inspect a provider <ChevronDown size={15}/></summary>
      <RecruiterView {...tools} selectedPlatform={platform} setSelectedPlatform={setPlatform} applicationReviewed={applicationReviewed}
        stale={stale} onRun={onConfirmAnswers} busy={busy}/>
    </details>
  </section>;
}

function RevisionSummary({report,originalScore,originalScoreSaved,writing}){
  const delta=Math.round((report.revisedScore-originalScore)*10)/10;
  const changed=report.scoreChanges;
  return <section className="revision-summary" aria-labelledby="revision-summary-heading">
    <div className="revision-summary-head"><div><h2 id="revision-summary-heading">What changed after the revision</h2><p>{originalScoreSaved?'The original score is from the first review. The revised score is calculated from the approved text.':'Both versions were rescored under the current rules. An earlier saved score may differ after scoring corrections.'}</p></div>
      <div className="revision-score-change"><span>{originalScore} → {report.revisedScore} / 100</span><strong data-direction={delta>0?'up':delta<0?'down':'flat'}>{delta>0?'+':''}{delta} points</strong></div></div>
    <div className="revision-summary-grid">
      <div><h3>Diagnostic points</h3>{changed.length?<ul>{changed.map(item=><li key={`${item.pillar}-${item.name}`}><span>{item.name}<small>{item.pillar}</small></span><strong data-direction={item.delta>0?'up':'down'}>{item.before} → {item.after} ({item.delta>0?'+':''}{item.delta})</strong></li>)}</ul>:<p>No diagnostic checks changed.</p>}</div>
      <div><h3>Detected skills and evidence</h3><p><strong>Newly detected:</strong> {report.addedSkills.join(', ')||'None'}</p><p><strong>No longer detected:</strong> {report.removedSkills.join(', ')||'None'}</p><p><strong>Newly tied to dated work:</strong> {report.newlyDated.join(', ')||'None'}</p><p><strong>Lost dated context:</strong> {report.lostDated.join(', ')||'None'}</p></div>
      <div><h3>Structure and bullets</h3><p><strong>Recognized headings added:</strong> {report.headingsAdded.join(', ')||'None'}</p><p><strong>Recognized headings lost:</strong> {report.headingsRemoved.join(', ')||'None'}</p><p><strong>Bullets with all four impact elements:</strong> {report.bulletEvidence.before}/{report.bulletEvidence.beforeTotal} → {report.bulletEvidence.after}/{report.bulletEvidence.afterTotal}</p></div>
    </div>
    <details className="revision-issue-checks" open><summary>Cross-check every original score gap ({report.issueChecks.filter(item=>item.status==='fixed').length} fixed, {report.issueChecks.filter(item=>item.status==='improved').length} improved, {report.issueChecks.filter(item=>item.status==='unresolved').length} unresolved)</summary>
      <ul>{report.issueChecks.map(item=><li key={`${item.pillar}-${item.name}`}><div><strong>{item.name}</strong><small>{item.pillar}</small><p>{item.explanation}</p></div><span data-status={item.status}>{item.status}<b>{item.before} → {item.after} / {item.max}</b></span></li>)}</ul>
    </details>
    <details className="revision-text-changes"><summary>View exact text changes ({report.changedLines.added.length} new or rewritten lines, {report.changedLines.removed.length} removed or rewritten lines)</summary>
      <div><section><h3>In the approved resume</h3>{report.changedLines.added.length?<ul>{report.changedLines.added.slice(0,12).map((line,index)=><li key={index}>{line}</li>)}</ul>:<p>No new or rewritten lines.</p>}</section>
      <section><h3>In the original resume</h3>{report.changedLines.removed.length?<ul>{report.changedLines.removed.slice(0,12).map((line,index)=><li key={index}>{line}</li>)}</ul>:<p>No removed or rewritten lines.</p>}</section></div>
      {(report.changedLines.added.length>12||report.changedLines.removed.length>12)&&<p>Showing the first 12 lines in each column. Read the full approved resume in Improve.</p>}
    </details>
    {writing&&<details className="revision-writing"><summary>Writing checks: original → revised</summary><dl>{writing.checks.map(check=><div key={check.type}><dt>{check.type}</dt><dd>{check.before} → {check.after}</dd></div>)}</dl>{writing.revised.length>0&&<ul>{writing.revised.slice(0,8).map((issue,index)=><li key={`${issue.line}-${issue.type}-${index}`}><strong>Line {issue.line}: {issue.type}.</strong> {issue.excerpt.slice(0,180)}</li>)}</ul>}</details>}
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
