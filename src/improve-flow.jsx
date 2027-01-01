import {useLoopingMotion} from './looping-motion.js';
import {transitionView} from './view-transition.js';
import React,{useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronDown,LoaderCircle,Pencil,Sparkles} from 'lucide-react';
import {Badge,Button,Notice,TextareaField} from './ui.jsx';
import {Checklist} from './detail-views.jsx';
import {ResumeCleanup} from './resume-cleanup.jsx';
import {improvementGroups,rewriteBrief,skillEvidence} from './improvement.js';
import {addTargetHeadline,maskRevisionContacts,MAX_DETAILS_LENGTH,MAX_RESUME_LENGTH,restoreRevisionContacts,validRevision} from './resume-revision.js';
import {useResumeAnalysis} from './use-resume-analysis.js';
import {analyzeInBackground} from './resume-tasks.js';
import {textExtraction} from './resume-input.js';
import {revisionComparison} from './recruiter.js';
import {revisionReport} from './revision-report.js';
import {buildSourceBackedDraft} from './safe-rewrite.js';

const stages=[['issues','Fix issues'],['preview','Review resume preview']];

export function ImproveFlow({result,analysisInputs,draft,canCompare,textInput,onApprove,onBack,onCompare,tools,onEdit,onNotice}){
  const [stage,setStage]=useState('issues');
  const [details,setDetails]=useState('');
  const [revisionMode,setRevisionMode]=useState('rebuild');
  const [preview,setPreview]=useState(null);
  const [editing,setEditing]=useState(false);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const [aiAvailable,setAiAvailable]=useState(null);
  const request=useRef(null);
  const heading=useRef(null);
  const motion=useLoopingMotion();
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/rewrite-resume',{signal:controller.signal,cache:'no-store'})
      .then(async response=>response.ok&&(await response.json()).available===true)
      .then(available=>{if(!controller.signal.aborted)setAiAvailable(available);})
      .catch(()=>{if(!controller.signal.aborted)setAiAvailable(false);});
    return ()=>controller.abort();
  },[]);

  const updated=useResumeAnalysis(draft.text===analysisInputs.text?null:draft);
  const waiting=draft.text!==analysisInputs.text&&!updated;
  const current=updated?.result??result;
  const source=waiting||updated?.error?'':current.security.scoreText.trim();
  const previewText=useDeferredValue(preview?.text);
  const previewInput=useMemo(()=>stage==='preview'&&previewText?.trim()?textInput(previewText):null,[textInput,previewText,stage]);
  const projection=useResumeAnalysis(previewInput,150);
  const projected=projection?.result;
  const projectedChanges=useMemo(()=>projected?.jdInfo&&current?.jdInfo?revisionComparison(current,projected):null,[current,projected]);
  const projectedReport=useMemo(()=>projected?.pillars&&current?.pillars?revisionReport(current,projected):null,[current,projected]);
  const previewSummary=projectedChanges?(preview?.text.trim()===source
    ?'This preview matches the original resume, so its scores are unchanged.'
    :`${projectedChanges.gained} of 8 ATS simulations improve in this draft${projectedChanges.lost?`; ${projectedChanges.lost} decline`:''}. ${projectedChanges.diagnosticGain>0?`The local diagnostic rises ${projectedChanges.diagnosticGain} points. `:''}${projectedChanges.gained||projectedChanges.diagnosticGain>0?'Review the measured changes before applying.':'Add verified role-specific dates, skills or results if you have them to improve evidence-based scores.'}`):'';
  const projectedRegression=Boolean(preview?.ai&&current.jdInfo&&(!projectedChanges||projectedChanges.lost>0||projectedChanges.diagnosticGain<0));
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
    if(!aiAvailable||!canGenerate||request.current)return;
    const controller=new AbortController();
    request.current=controller;
    setPending(true);setError('');
    const masked=maskRevisionContacts(source,details.trim());
    const brief={...rewriteBrief(current,draft.jd),revisionMode};
    try{
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]);
      const rewrite=async payload=>{
        const response=await fetch('/api/rewrite-resume',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({resume:masked.resume,details:masked.details,brief:payload}),signal
        });
        const data=await response.json().catch(()=>null);
        if(!data||response.status===503){setAiAvailable(false);return null;}
        if(!response.ok)throw new Error(data.error||'AI couldn’t generate the resume preview. Try again.');
        const prepared=current.jdInfo?addTargetHeadline(data.resume,brief.target,brief.headlineSkills):data.resume;
        if(!validRevision(masked.resume,masked.details,prepared,brief.confirmedAliases))throw new Error('AI returned an incomplete revision. Try again.');
        return {text:restoreRevisionContacts(prepared,masked.contacts),sourceBacked:Boolean(data.sourceBacked)};
      };
      const firstDraft=await rewrite(brief);
      if(!firstDraft)return;
      let revised=firstDraft.text;
      let sourceBacked=firstDraft.sourceBacked;
      if(current.jdInfo&&!sourceBacked){
        const compareInput=text=>({...draft,text,extraction:textExtraction()});
        const original=await analyzeInBackground(compareInput(source),signal);
        const first=revisionComparison(original,await analyzeInBackground(compareInput(revised),signal));
        if(first.gained<2||first.diagnosticGain<=0||first.lost>0){
          try{
            const feedback=first.rows.map(row=>({simulation:row.name,before:row.beforeScore,after:row.score,remainingCheck:row.basis}));
            const openIssues=revisionReport(original,await analyzeInBackground(compareInput(revised),signal)).issueChecks
              .filter(item=>item.status==='unresolved'||item.status==='worse')
              .slice(0,12).map(item=>({name:item.name,detail:item.detail}));
            const alternative=await rewrite({...brief,simulationFeedback:feedback,openIssues,diagnosticGain:first.diagnosticGain});
            if(alternative){
              const second=revisionComparison(original,await analyzeInBackground(compareInput(alternative.text),signal));
              if(second.netGain>first.netGain||
                (second.netGain===first.netGain&&second.diagnosticGain>first.diagnosticGain)){
                revised=alternative.text;sourceBacked=alternative.sourceBacked;
              }
            }
          }catch(problem){if(controller.signal.aborted)throw problem;}
        }
      }
      setPreview({text:revised,original:draft.text,ai:!sourceBacked,local:sourceBacked,sourceBacked});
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

  function sourceBackedPreview(){
    if(!canGenerate)return;
    const brief=rewriteBrief(current,draft.jd);
    const text=buildSourceBackedDraft(source,{
      target:brief.target,skills:brief.headlineSkills,projectsFirst:/\b(?:AI|ML|machine learning|LLM)\b/i.test(brief.target)
    });
    if(text===source){setError('No safe structural edits were found. You can still edit the resume directly.');return;}
    setPreview({text,original:draft.text,local:true});
    setEditing(false);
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
        <p>Review the gaps, then create a draft you can inspect and edit.</p>
      </div>{typeof current.total==='number'&&<div className="improve-score"><span>Current diagnostic</span><strong>{current.total}<small> / 100</small></strong></div>}</div>
      {missing.length>0&&<div className="improve-missing"><h3>{tools?'Missing required skills':'Job terms missing from your resume'}</h3><div className="token-cloud">{missing.map(term=><Badge key={term} tone="amber">{term}</Badge>)}</div></div>}
      <IssueGroups groups={groups}/>
      <div className="source-draft-card">
        <div><h3>Make the fixes we can verify</h3><p>Build a draft from your résumé text: repair wrapped lines, standardize headings, put relevant projects first, and label the target role. No AI credits or invented experience.</p></div>
        <Button kind="primary" onClick={sourceBackedPreview} disabled={pending||!canGenerate}>Create source-backed draft <ArrowRight size={15}/></Button>
        <p className="source-draft-limit">Measured results, missing dates, and tools you have not documented still need your own verified details.</p>
      </div>
      <form className="resume-revision-card" onSubmit={generate}>
        <div className="revision-card-title"><Sparkles size={21} aria-hidden="true"/><div><h3>{aiAvailable===false?'Revise your resume':'Revise the full resume with AI'}</h3>{aiAvailable===true&&<p>AI can improve the wording and structure using the experience you already have.</p>}</div></div>
        {aiAvailable===true&&<>
        <fieldset className="revision-mode"><legend>How should AI revise this resume?</legend>
          <label><input type="radio" name="revision-mode" value="rebuild" checked={revisionMode==='rebuild'} disabled={pending} onChange={()=>setRevisionMode('rebuild')}/><span><strong>Rebuild for this role</strong><small>Reorder and rewrite the full resume around supported JD evidence.</small></span></label>
          <label><input type="radio" name="revision-mode" value="polish" checked={revisionMode==='polish'} disabled={pending} onChange={()=>setRevisionMode('polish')}/><span><strong>Polish current structure</strong><small>Keep the section order and make focused wording edits.</small></span></label>
        </fieldset>
        <TextareaField label="Verified details to add" detail="Optional" rows={3} maxLength={MAX_DETAILS_LENGTH} value={details} disabled={pending}
          onChange={event=>setDetails(event.target.value)} placeholder="Add a real project date, tool you used, or measured outcome that’s missing from your resume."/>
        <p className="fine-print" id="revision-privacy">The configured AI provider receives the resume text, findings, and any details you add. Detected email addresses, phone numbers, and links are masked. Groq is tried first when configured, followed by Ollama Cloud and Cloudflare AI.</p>
        {waiting&&<p className="input-caption" role="status">Checking your edits…</p>}
        {updated?.error&&<Notice kind="error">{updated.error}</Notice>}
        {!canGenerate&&!waiting&&!updated?.error&&<p className="input-caption">{source?'This resume exceeds the AI input limit. You can still edit and preview it manually.':'Add readable resume text or edit the resume manually to continue.'}</p>}
        {pending&&<p className="input-caption" role="status">Revising the resume and checking simulation results…</p>}
        </>}
        {aiAvailable===null&&<p className="input-caption" role="status">Checking AI availability…</p>}
        {aiAvailable===false&&<p className="input-caption">AI rewriting is unavailable here. The source-backed draft above still works.</p>}
        {error&&<Notice kind="error">{error}</Notice>}
        <div className="revision-actions">
          {aiAvailable===true&&<Button kind="primary" type="submit" disabled={pending||!canGenerate} aria-describedby="revision-privacy">{pending?<LoaderCircle size={16} className="revision-spinner"/>:<Sparkles size={16}/>} {pending?'Preparing preview…':'Generate AI revision'}</Button>}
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
        <div><h2 tabIndex={-1} ref={heading}>{preview.ai?'AI resume preview':preview.local?'Source-backed resume preview':'Resume preview'}</h2><p>Read the complete draft and verify dates, skills, and results before using it.</p></div>
        {typeof projected?.total==='number'&&<div className="improve-score" aria-live="polite"><span>Projected diagnostic</span>
          <strong>{projected.total}<small> / 100</small></strong><span>Before revision {current.total}/100</span></div>}
      </div>
      {(preview.ai||preview.local)&&<div className="preview-actions"><Button onClick={()=>setEditing(value=>!value)}><Pencil size={14}/>{editing?'Show formatted preview':'Edit preview'}</Button>
        <details className="tool-disclosure"><summary>Read original resume <ChevronDown size={15}/></summary><pre>{preview.original}</pre></details></div>}
      {editing?<TextareaField label="Edit revised resume" className="revision-editor" value={preview.text} maxLength={250000} rows={18}
        onChange={event=>{const text=event.target.value;setPreview(value=>({...value,text}));}}/>:<ResumePreview text={preview.text}/>}
      {projectedChanges&&<Notice kind={projectedChanges.gained>=2&&!projectedChanges.lost?'success':'info'}>{previewSummary}</Notice>}
      {preview.ai&&projectedChanges&&(projectedChanges.gained<2||projectedChanges.lost>0)&&<Notice kind="pending">This AI draft has limited measured improvement. Check the JD gaps and edit the preview with verified facts before using it.</Notice>}
      {projectedChanges&&projectedRegression&&<Notice kind="error">This AI draft lowers the diagnostic or a simulation result. Edit it or return to the source-backed draft before applying.</Notice>}
      {preview.sourceBacked&&<Notice kind="info">AI could not safely improve the full draft. This preview uses verified structural edits from your source text; check the remaining evidence gaps before applying.</Notice>}
      {projectedReport&&<section className="preview-issue-verification" aria-labelledby="preview-issue-verification-title"><h3 id="preview-issue-verification-title">Check the original issues</h3><p>{projectedReport.issueChecks.filter(item=>item.status==='fixed').length} fixed · {projectedReport.issueChecks.filter(item=>item.status==='improved').length} improved · {projectedReport.issueChecks.filter(item=>item.status==='unresolved').length} unresolved · {projectedReport.issueChecks.filter(item=>item.status==='worse').length} worse</p><ul>{projectedReport.issueChecks.map(item=><li key={`${item.pillar}-${item.name}`}><div><span>{item.name}</span>{item.status!=='fixed'&&<p>{item.detail}</p>}</div><strong data-status={item.status}>{item.before} → {item.after} / {item.max} · {item.status}</strong></li>)}</ul></section>}
      {projected?.provisional&&<p className="input-caption">The document layout score remains provisional until the final PDF is checked.</p>}
      {previewInput&&!projection&&<p className="input-caption" role="status">Checking the preview…</p>}
      {projection?.error&&<Notice kind="error">{projection.error}</Notice>}
      {projected&&<details className="tool-disclosure"><summary>Issues still open after this revision <ChevronDown size={15}/></summary><IssueGroups groups={improvementGroups(projected)}/></details>}
      {error&&<Notice kind="error">{error}</Notice>}
      <div className="page-end"><Button onClick={()=>move('issues')}><ArrowLeft size={14}/> Back to issues</Button>
        <Button kind="primary" disabled={!preview.text.trim()||projectedRegression} onClick={approve}>Apply resume &amp; compare ATS <ArrowRight size={14}/></Button></div>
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
      if(/^(?:summary|profile|education|experience|professional experience|work experience|internships|projects|engineering projects|(?:technical )?skills|certifications|achievements & certifications|awards|activities|publications)\s*:?$/i.test(line.trim()))return <h4 key={index}>{line}</h4>;
      return <p key={index}>{line}</p>;
    })}
  </article>;
}
