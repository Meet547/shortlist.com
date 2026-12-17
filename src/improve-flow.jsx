import {useLoopingMotion} from './looping-motion.js';
import {transitionView} from './view-transition.js';
import React,{useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronDown,LoaderCircle,Pencil,Sparkles} from 'lucide-react';
import {Badge,Button,Notice,TextareaField} from './ui.jsx';
import {Checklist} from './detail-views.jsx';
import {ResumeCleanup} from './resume-cleanup.jsx';
import {improvementGroups,rewriteBrief,skillEvidence} from './improvement.js';
import {maskRevisionContacts,MAX_DETAILS_LENGTH,MAX_RESUME_LENGTH,restoreRevisionContacts,validRevision} from './resume-revision.js';
import {useResumeAnalysis} from './use-resume-analysis.js';
import './improve-flow.css';

const stages=[['issues','Fix issues'],['preview','Review resume preview']];

export function ImproveFlow({result,analysisInputs,draft,canCompare,textInput,onApprove,onBack,onCompare,tools,onEdit,onNotice}){
  const [stage,setStage]=useState('issues');
  const [details,setDetails]=useState('');
  const [preview,setPreview]=useState(null);
  const [editing,setEditing]=useState(false);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const request=useRef(null);
  const heading=useRef(null);
  const motion=useLoopingMotion();
  useEffect(()=>()=>request.current?.abort(),[]);

  const updated=useResumeAnalysis(draft.text===analysisInputs.text?null:draft);
  const waiting=draft.text!==analysisInputs.text&&!updated;
  const current=updated?.result??result;
  const source=waiting||updated?.error?'':current.security.scoreText.trim();
  const previewText=useDeferredValue(preview?.text);
  const previewInput=useMemo(()=>stage==='preview'&&previewText?.trim()?textInput(previewText):null,[textInput,previewText,stage]);
  const projection=useResumeAnalysis(previewInput,150);
  const projected=projection?.result;
  const groups=improvementGroups(current);
  const missing=skillEvidence(current).missing;
  const active=stages.findIndex(([id])=>id===stage);
  const canGenerate=Boolean(source)&&source.length<=MAX_RESUME_LENGTH;

  function move(next){
    transitionView(()=>{
      setStage(next);setError('');
    },()=>{
      window.scrollTo({top:0,behavior:'instant'});
      heading.current?.focus({preventScroll:true});
    });
  }

  async function generate(event){
    event.preventDefault();
    if(!canGenerate||request.current)return;
    const controller=new AbortController();
    request.current=controller;
    setPending(true);setError('');
    const masked=maskRevisionContacts(source,details.trim());
    const brief=rewriteBrief(current);
    try{
      const response=await fetch('/api/rewrite-resume',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({resume:masked.resume,details:masked.details,brief}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(90000)])
      });
      const data=await response.json().catch(()=>null);
      if(!data)throw new Error('AI revisions are unavailable on this deployment.');
      if(!response.ok)throw new Error(data.error||'AI couldn’t generate the resume preview. Try again.');
      if(!validRevision(masked.resume,masked.details,data.resume,brief.confirmedAliases))throw new Error('AI returned an incomplete revision. Try again.');
      setPreview({text:restoreRevisionContacts(data.resume,masked.contacts),original:draft.text,ai:true});
      setEditing(false);
      move('preview');
    }catch(problem){
      if(!controller.signal.aborted)setError(problem.name==='TimeoutError'?'The revision took too long. Try again.':problem.message);
    }finally{
      request.current=null;
      if(!controller.signal.aborted)setPending(false);
    }
  }

  function manualPreview(){
    setPreview({text:draft.text,original:draft.text,ai:false});
    setEditing(true);
    move('preview');
  }

  function approve(){
    if(preview.original!==draft.text){setError('Your working resume changed. Open a new preview to review the latest text.');return;}
    onApprove(preview.text);
  }

  return <div className="improve-flow" ref={motion}>
    <ol className="improve-progress" aria-label="Improvement steps">
      {stages.map(([id,label],index)=><li key={id} aria-current={id===stage?'step':undefined} data-done={index<active}>
        <span aria-hidden="true">{index<active?<Check size={13}/>:index+1}</span>{label}
      </li>)}
    </ol>

    {stage==='issues'&&<>
      <div className="improve-section-heading"><div>
        <h2 tabIndex={-1} ref={heading}>What’s holding back your resume</h2>
        <p>Review the gaps, then generate one revised draft for the entire resume.</p>
      </div>{typeof current.total==='number'&&<div className="improve-score"><span>Current diagnostic</span><strong>{current.total}<small> / 100</small></strong></div>}</div>
      {missing.length>0&&<div className="improve-missing"><h3>{tools?'Missing required skills':'Job terms missing from your resume'}</h3><div className="token-cloud">{missing.map(term=><Badge key={term} tone="amber">{term}</Badge>)}</div></div>}
      <IssueGroups groups={groups}/>
      <form className="resume-revision-card" onSubmit={generate}>
        <div className="revision-card-title"><Sparkles size={21} aria-hidden="true"/><div><h3>Revise the full resume with AI</h3><p>AI can improve the wording and structure using the experience you already have.</p></div></div>
        <TextareaField label="Verified details to add" detail="Optional" rows={3} maxLength={MAX_DETAILS_LENGTH} value={details} disabled={pending}
          onChange={event=>setDetails(event.target.value)} placeholder="Add a real project date, tool you used, or measured outcome that’s missing from your resume."/>
        <p className="fine-print" id="revision-privacy">Cloudflare AI receives the resume text, findings, and any details you add. Detected email addresses, phone numbers, and links are masked.</p>
        {waiting&&<p className="input-caption" role="status">Checking your edits…</p>}
        {updated?.error&&<Notice kind="error">{updated.error}</Notice>}
        {!canGenerate&&!waiting&&!updated?.error&&<p className="input-caption">{source?'This resume exceeds the AI input limit. You can still edit and preview it manually.':'Add readable resume text or edit the resume manually to continue.'}</p>}
        {pending&&<p className="input-caption" role="status">Reviewing the full resume and preparing your preview…</p>}
        {error&&<Notice kind="error">{error}</Notice>}
        <div className="revision-actions">
          <Button kind="primary" type="submit" disabled={pending||!canGenerate} aria-describedby="revision-privacy">{pending?<LoaderCircle size={16} className="revision-spinner"/>:<Sparkles size={16}/>} {pending?'Preparing preview…':'Fix all issues with AI'}</Button>
          <Button onClick={manualPreview} disabled={pending}><Pencil size={14}/> Open manual preview</Button>
        </div>
      </form>
      {!pending&&<details className="tool-disclosure revision-manual"><summary>Manual improvement tools <ChevronDown size={15}/></summary>
        <ResumeCleanup text={draft.text} onApply={onEdit}/>
        {tools&&<Checklist {...tools} initialOpen={-1} onNotice={onNotice}/>}
      </details>}
      <div className="page-end"><Button onClick={onBack}><ArrowLeft size={14}/> Back to skill evidence</Button>{canCompare&&<Button onClick={onCompare}>Return to ATS comparison <ArrowRight size={14}/></Button>}</div>
    </>}

    {stage==='preview'&&preview&&<>
      <div className="improve-section-heading">
        <div><h2 tabIndex={-1} ref={heading}>{preview.ai?'AI resume preview':'Resume preview'}</h2><p>Read the complete draft and verify dates, skills, and results before using it.</p></div>
        {typeof projected?.total==='number'&&<div className="improve-score" aria-live="polite"><span>Projected diagnostic</span>
          <strong>{projected.total}<small> / 100</small></strong><span>Before revision {current.total}/100</span></div>}
      </div>
      {preview.ai&&<div className="preview-actions"><Button onClick={()=>setEditing(value=>!value)}><Pencil size={14}/>{editing?'Show formatted preview':'Edit preview'}</Button>
        <details className="tool-disclosure"><summary>Read original resume <ChevronDown size={15}/></summary><pre>{preview.original}</pre></details></div>}
      {editing?<TextareaField label="Edit revised resume" className="revision-editor" value={preview.text} maxLength={250000} rows={18}
        onChange={event=>{const text=event.target.value;setPreview(value=>({...value,text}));}}/>:<ResumePreview text={preview.text}/>}
      {projected?.provisional&&<p className="input-caption">The document layout score remains provisional until the final PDF is checked.</p>}
      {previewInput&&!projection&&<p className="input-caption" role="status">Checking the preview…</p>}
      {projection?.error&&<Notice kind="error">{projection.error}</Notice>}
      {projected&&<details className="tool-disclosure"><summary>Issues still open after this revision <ChevronDown size={15}/></summary><IssueGroups groups={improvementGroups(projected)}/></details>}
      {error&&<Notice kind="error">{error}</Notice>}
      <div className="page-end"><Button onClick={()=>move('issues')}><ArrowLeft size={14}/> Back to issues</Button>
        <Button kind="primary" disabled={!preview.text.trim()} onClick={approve}>Apply resume &amp; compare ATS <ArrowRight size={14}/></Button></div>
    </>}

  </div>;
}

function IssueGroups({groups}){
  if(!groups.length)return <p className="improve-empty">No open issues were detected in the checks available for this resume.</p>;
  return <div className="issue-groups">
    {groups.map((group,index)=><details className="issue-group" key={group.title} open={index===0?true:undefined}>
      <summary><span>{group.title}</span>{group.points!=null&&<strong>{group.points} points missed</strong>}<ChevronDown size={15} aria-hidden="true"/></summary>
      <ul>{group.items.map((item,index)=><li key={index}><div><strong>{item.title}</strong>{item.detail&&<p>{item.detail}</p>}</div>
        {item.points!=null&&<span className="issue-points">−{item.points}</span>}</li>)}</ul>
    </details>)}
  </div>;
}

function ResumePreview({text}){
  const lines=text.trim().split(/\r?\n/);
  return <article className="resume-preview" aria-label="Revised resume">
    <h3>{lines[0]}</h3>
    {lines.slice(1).map((line,index)=>{
      if(!line.trim())return <div className="resume-preview-space" key={index}/>;
      if(/^(?:summary|profile|education|experience|professional experience|work experience|internships|projects|engineering projects|(?:technical )?skills|certifications|awards|activities|publications)\s*:?$/i.test(line.trim()))return <h4 key={index}>{line}</h4>;
      return <p key={index}>{line}</p>;
    })}
  </article>;
}
