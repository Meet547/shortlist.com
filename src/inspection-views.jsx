import React,{useDeferredValue,useMemo,useState} from 'react';
import {Check,AlertTriangle,ChevronDown,ArrowRight,ShieldCheck} from 'lucide-react';
import {Panel,Button,Badge,Copy,TextareaField} from './ui.jsx';
import {compareExpectedText,textRunStatus} from './extraction-audit.js';
import {visibleControls} from './security.js';
import {scoreExecutionAudit,platformExecutionAudit} from './check-audit.js';

const STATUS_LABELS={blank:'Blank line',found:'Extracted',missing:'Missing from stream',partial:'Partially found',review:'Needs review',excluded:'Excluded from scoring'};
export function ExtractionInspector({result}){
  const raw=result.rawText??result.text,[pageIndex,setPageIndex]=useState(0),[selected,setSelected]=useState(null),[overlay,setOverlay]=useState(true),[reference,setReference]=useState('');
  const pages=result.extraction.segments||[],page=pages[pageIndex];
  const runs=useMemo(()=>page?.segments.filter(s=>s.text.trim()).map(segment=>({...segment,...textRunStatus(segment,raw,result.security,result.extraction,page)}))||[],[page,raw,result]);
  const deferredReference=useDeferredValue(reference);
  const referenceRows=useMemo(()=>compareExpectedText(deferredReference,raw),[deferredReference,raw]);
  const selectedRun=runs[selected];
  const issues=result.layoutProblems??result.issues;
  let offset=0;const rawLines=raw.split('\n').map((text,index)=>{const start=offset;offset+=text.length+1;const excluded=result.security.excludedRanges.some(r=>r.start<offset&&r.end>start);const warning=issues.some(p=>p.line===index+1);return {text,line:index+1,status:!text.trim()?'blank':excluded?'excluded':warning?'review':'found'};});
  return <>
    <div className="inspection-explanation"><h3>What the colours mean</h3><div className="inspection-legend">{['found','missing','review','excluded'].map(status=><span key={status}><i className={`status-dot ${status}`}/>{STATUS_LABELS[status]}</span>)}</div></div>
    {page&&<Panel title="Original page & extraction overlay" subtitle="Select a box to inspect the text from your PDF." action={<select aria-label="Inspector page" value={pageIndex} onChange={e=>{setPageIndex(Number(e.target.value));setSelected(null);}}>{pages.map((p,i)=><option key={i} value={i}>Page {p.number}</option>)}</select>}>
      <div className="inspector-toolbar"><label><input type="checkbox" checked={overlay} onChange={e=>setOverlay(e.target.checked)}/> Show text boxes</label><span>{runs.filter(r=>r.status==='found').length} extracted · {runs.filter(r=>r.status==='review').length} need review · {runs.filter(r=>r.status==='excluded').length} excluded</span></div>
      <div className="page-inspector-grid"><div className="original-page"><svg viewBox={`0 0 ${page.width} ${page.height}`} role="group" aria-label={`Original PDF page ${page.number} with selectable text overlays`}>
        <rect width={page.width} height={page.height} fill="#fff"/>
        {page.preview?<foreignObject width={page.width} height={page.height}><img src={page.preview} width={page.width} height={page.height} loading="lazy" decoding="async" alt=""/></foreignObject>:<text x="22" y="30" fontSize="12" fill="currentColor">Preview unavailable. Boxes show where text was found.</text>}
        {overlay&&runs.map((run,index)=><rect key={index} className={`text-run ${run.status} ${selected===index?'selected':''}`} x={run.x} y={run.y} width={Math.max(run.width,2)} height={Math.max(run.height,2)} tabIndex="0" role="button" aria-label={`${run.label}: ${run.text}`} onClick={()=>setSelected(index)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected(index);}}}><title>{run.label}: {run.text}</title></rect>)}
      </svg></div><div className="run-details"><h4>Text-run details</h4>{selectedRun?<><div className={`run-status ${selectedRun.status}`}><i className={`status-dot ${selectedRun.status}`}/>{selectedRun.label}</div><blockquote>{visibleControls(selectedRun.text)}</blockquote><p>{selectedRun.reason}</p><dl><div><dt>Position</dt><dd>X {selectedRun.x.toFixed(1)} · Y {selectedRun.y.toFixed(1)} pt</dd></div><div><dt>Font height</dt><dd>{selectedRun.height.toFixed(1)} pt</dd></div><div><dt>Preview visibility</dt><dd>{selectedRun.visibility||'Not inspected'}</dd></div><div><dt>Raw character span</dt><dd>{selectedRun.start??'—'}–{selectedRun.end??'—'}</dd></div></dl></>:<p>Select a text box to see its details.</p>}<div className="subtle-note"><p>Scanned pages and text drawn as shapes can be missed.</p></div></div></div>
    </Panel>}
    {result.extraction.sourceRegions?.length>0&&<Panel title="Text outside the main body"><div className="source-regions">{result.extraction.sourceRegions.map((region,i)=><article key={i}><span><i className="status-dot missing"/>{region.name} · not in body stream</span><pre>{region.text}</pre></article>)}</div></Panel>}
    <Panel title="Extracted text" action={<Copy text={raw}/>}><div className="stream audited-stream">{rawLines.map(line=><div key={line.line} className={line.status==='excluded'?'excluded-line':line.status==='review'?'flag-line':''}><span>{String(line.line).padStart(2,'0')}</span><i className={`status-dot ${line.status}`} title={STATUS_LABELS[line.status]} aria-label={STATUS_LABELS[line.status]}/><code>{line.text||' '}</code></div>)}</div>{!raw.trim()&&<p className="text-note raw-empty">No selectable text found. Scans need text recognition first.</p>}</Panel>
    <details className="tool-disclosure"><summary>Check for missing text using a reference <ChevronDown size={15}/></summary><div className="reference-comparison"><TextareaField label="Text you expect the document to contain" id="expected-text" value={reference} onChange={e=>setReference(e.target.value)} placeholder="Paste one passage per line from the original document."/><p className="input-caption">Compare the text you paste with the text Shortlist extracted.</p>{referenceRows.length>0&&<><p className="reference-summary">{referenceRows.filter(r=>r.status==='found').length} of {referenceRows.length} reference passages found exactly after whitespace normalization.</p><div className="reference-results">{referenceRows.map(row=><article key={row.line}><span><i className={`status-dot ${row.status==='partial'?'review':row.status}`}/>{STATUS_LABELS[row.status]}</span><p>{row.text}</p>{row.status!=='found'&&<><small>{row.location}</small>{row.missingWords.length>0?<p className="reference-missing-words"><i className="status-dot missing"/>Missing words: {row.missingWords.join(', ')}</p>:<small>The words occur in another order or context; the full passage was not found.</small>}</>}</article>)}</div></>}</div></details>
  </>;
}

export function SecurityInspector({result,onLoadExample}){
  const audit=result.security;
  return <>
    <div className="view-intro"><h2>Check for hidden text</h2><p>Find hidden text, unusual characters, and instructions aimed at resume reviewers.</p></div>
    <div className="detector-summary"><div><span className="section-eyebrow">AI authorship</span><h3>Undetermined</h3></div><div><span className="section-eyebrow">Document findings</span><h3>{audit.counts.high} high priority · {audit.counts.review} to review</h3><p>{audit.counts.info} notes</p></div></div>
    <Panel title="Checks performed"><div className="security-coverage">{audit.coverage.map(check=><div key={check.name}><span>{check.name}</span><Badge tone={check.state==='checked'?'green':'neutral'}>{check.state}</Badge></div>)}</div></Panel>
    {audit.findings.length>0?<div className="security-findings">{audit.findings.map(finding=><article className={`security-finding ${finding.severity}`} key={finding.id}><div><h3>{finding.title}</h3><Badge tone={finding.severity==='high'?'red':finding.severity==='review'?'amber':'neutral'}>{finding.severity==='high'?'High priority':finding.severity==='review'?'Review context':'Informational'}</Badge></div><p className="finding-location">{finding.source}{finding.line?` · line ${finding.line}, character ${finding.column}`:''}{finding.codepoint?` · ${finding.codepoint} × ${finding.count}`:''}</p><pre>{visibleControls(finding.evidence||'')}</pre><p>{finding.explanation}</p></article>)}</div>:<div className="no-findings"><ShieldCheck size={22}/><h3>No flagged patterns found</h3></div>}
    {result.mode!=='general'&&<Panel title="Scoring protection" subtitle={`${audit.excludedRanges.length} mapped ranges excluded from the local score.`}><div className="scoring-protection"><p>You can still see excluded text in the extracted text view.</p><details><summary>Inspect the text used for scoring</summary><pre>{audit.scoreText}</pre></details></div></Panel>}
    <div className="detector-limits"><h3>What these checks can miss</h3><p>These checks can miss hidden formatting and only inspect the text and structure they can read.</p><a href="https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/" target="_blank" rel="noreferrer">Why an AI-writing detector is not a reliable authorship verdict <ArrowRight size={13}/></a></div>
    {onLoadExample&&<div className="example-row"><div><h3>Try a sample document</h3></div><Button onClick={()=>onLoadExample('pdf')}>Inspect test PDF</Button><Button onClick={()=>onLoadExample('docx')}>Inspect test DOCX</Button></div>}
  </>;
}

export function ScoreAudit({result}){
  const audit=scoreExecutionAudit(result);
  return <details className="tool-disclosure score-audit"><summary>How is this score calculated? <ChevronDown size={15}/></summary><div className="audit-intro"><p>{audit.checks.length} checks across five categories add up to 100 possible points.</p><p><b>Checked total:</b> {audit.recomputedTotal}/100 · {audit.consistent?'matches the score above':'does not match — please review'}. Model: {audit.id}.</p></div><RuleTrace checks={audit.checks}/></details>;
}
export function PlatformAudit({result,platform,reviewed,stale,campus}){
  const audit=platformExecutionAudit(result,platform,{reviewed,stale,campus});
  return <section className="platform-audit"><h3>Simulation checks</h3><p>{audit.ready?`${audit.evaluatedChecks} local checks evaluated.`:'Confirm the current answers to evaluate this scenario.'}</p>{audit.reference&&<div className="fidelity-note"><b>Similarity and limits</b><p>{audit.reference.limitation}</p>{audit.reference.url&&<a href={audit.reference.url} target="_blank" rel="noreferrer">{audit.reference.title} <ArrowRight size={12}/></a>}</div>}<RuleTrace checks={audit.checks}/></section>;
}
function RuleTrace({checks}){
  return <div className="rule-trace">{checks.map(check=><details key={check.id}><summary><span>{check.name}</span><Badge tone={check.status==='pass'?'green':['not-run','not-applicable','manual','disabled'].includes(check.status)?'neutral':check.status==='partial'?'amber':'red'}>{check.status}</Badge></summary><div><p><b>Rule:</b> {check.rule}</p><p><b>Observed:</b> {check.observed??`${check.earned} / ${check.max} points`}</p><p><b>Basis:</b> {check.basis}</p>{check.evidence?.map((e,i)=><blockquote key={i}>{e.quote}<cite>{e.line?`Line ${e.line}`:''}</cite></blockquote>)}</div></details>)}</div>;
}
