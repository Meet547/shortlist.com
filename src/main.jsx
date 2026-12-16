import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight,ArrowLeft,ArrowUpRight,ArrowDownToLine,Check,ChevronDown,ChevronRight,FileText,Upload,LockKeyhole,ListChecks,Info,X,RefreshCw,RotateCcw,HelpCircle,Braces} from 'lucide-react';
import {PRESETS} from './data.js';
import {analyze} from './engine.js';
import {analyzeGeneral} from './general-review.js';
import {parseFile,textExtraction} from './parsers.js';
import {STEPS,REVIEW_TABS,newWorkspace,restoreWorkspace,isReviewStale,validateReview,reviewTasks,changeDomain} from './workflow.js';
import {Badge,Button,Panel,Notice,TextareaField} from './ui.jsx';
import {PillarDetails,Pipeline,Skills,SearchLab,Checklist,Methodology} from './detail-views.jsx';
import {RecruiterView} from './recruiter-view.jsx';
import {SecurityInspector,ScoreAudit} from './inspection-views.jsx';
import {exportFile,requestDownload} from './exports.js';
import './styles.css';
import './workspace.css';
import {JobView} from './job-view.jsx';
import {WorkspaceIntro} from './workspace-intro.jsx';
import {ResumeCleanup} from './resume-cleanup.jsx';
import {ResumeUploadOutline} from './resume-upload-outline.jsx';
import {LoadingScreen,WorkspaceOpening} from './loading-screen.jsx';
import {ErrorBoundary} from './error-boundary.jsx';

const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const readSession=()=>{try{return JSON.parse(sessionStorage.getItem('shortlist-session')||'null');}catch{return null;}};

function App(){
  const [workspace,setWorkspace]=useState(()=>restoreWorkspace(readSession(),today()));
  const [step,setStep]=useState(()=>workspace.analysisInputs?'review':'setup');
  const [reviewTab,setReviewTab]=useState('summary');
  const [help,setHelp]=useState(false),[fixIndex,setFixIndex]=useState(0);
  const [busy,setBusy]=useState(false),[busyMessage,setBusyMessage]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [previousScore,setPreviousScore]=useState(null),[selectedPlatform,setSelectedPlatform]=useState('general'),[undoWorkspace,setUndoWorkspace]=useState(null);
  const [uploadCompletion,setUploadCompletion]=useState(0),[draggingResume,setDraggingResume]=useState(false);
  const uploadRef=useRef(null),uploadButtonRef=useRef(null),operationRef=useRef(0);
  const {draft,analysisInputs,company,isExample,applicationReviewed}=workspace;
  const {text,jd,domain,customDomain,extraction,application,asOf,criteria}=draft;
  const result=useMemo(()=>analysisInputs?(!PRESETS[analysisInputs.domain]||!analysisInputs.jd.trim()?analyzeGeneral(analysisInputs):analyze(analysisInputs)):null,[analysisInputs]);
  const stale=isReviewStale(draft,analysisInputs);
  const readingResume=busy&&busyMessage==='Reading your resume';

  useEffect(()=>{
    try{sessionStorage.setItem('shortlist-session',JSON.stringify(workspace));}
    catch{setNotice('This tab’s storage is full. Your draft is still open; export it before closing the tab.');}
  },[workspace]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),(notice==='Workspace cleared for this tab.'||notice.startsWith('Loaded fictional audit'))?10000:4500);return()=>clearTimeout(timer);},[notice]);
  const setDraft=(key,value)=>setWorkspace(w=>({...w,draft:{...w.draft,[key]:value}}));
  const setCompany=value=>setWorkspace(w=>({...w,company:value}));
  const setCriteria=value=>setDraft('criteria',value);
  const setApplication=value=>setWorkspace(w=>({...w,applicationReviewed:false,draft:{...w.draft,application:value}}));
  function go(next,preferredCheck=null){if(next!=='setup'&&!result)return;if(next==='improve'&&result.mode!=='general'){const firstIncomplete=result.checklist.findIndex(check=>!check.pass);setFixIndex(preferredCheck??(firstIncomplete>=0?firstIncomplete:4));}setStep(next);setHelp(false);setError('');window.scrollTo({top:0,behavior:'instant'});}
  function navigate(destination,check=0){
    if(destination==='improve'||destination==='checklist'){go('improve',check);return;}
    if(destination==='workbench'||destination==='setup'){go('setup');return;}
    if(destination==='methodology'){setHelp(true);window.scrollTo({top:0,behavior:'instant'});return;}
    if(destination==='application'){setReviewTab('platforms');go('review');return;}
    setReviewTab(['summary','skills','platforms','pipeline','security'].includes(destination)?destination:'summary');go('review');
  }
  function runReview(destination=step,confirmAnswers=false){
    const validation=validateReview(draft);
    if(validation){setError(validation);return false;}
    setPreviousScore(result?.total??null);
    setWorkspace(w=>({...w,analysisInputs:w.draft,applicationReviewed:confirmAnswers||w.applicationReviewed}));
    setError('');setNotice('Review updated. The findings now match your latest draft.');
    setStep(destination==='setup'?'review':destination);setHelp(false);
    if(destination==='setup'){setReviewTab('summary');window.scrollTo({top:0,behavior:'instant'});}
    return true;
  }
  function editText(value){
    setWorkspace(w=>({...w,draft:{...w.draft,text:value,extraction:w.draft.extraction.type==='text'?w.draft.extraction:{...textExtraction('Edited resume text'),sourceFile:w.draft.extraction.name,issues:[{code:'edited-draft',severity:'info',message:'Text changed after extraction. Upload the revised PDF or DOCX to verify its layout again.'}]}}}));
  }
  async function readFile(file){
    if(!file||busy)return;
    const operation=++operationRef.current;setBusyMessage('Reading your resume');setBusy(true);setError('');setUploadCompletion(0);
    try{
      const parsed=await parseFile(file);if(operation!==operationRef.current)return;
      setWorkspace(w=>({...w,isExample:false,draft:{...w.draft,text:parsed.text,extraction:parsed.extraction}}));
      setUploadCompletion(operation);
      setNotice('Resume ready. Check the target role, then review it.');
    }catch(e){if(operation===operationRef.current)setError(e.message);}
    finally{if(operation===operationRef.current)setBusy(false);}
  }
  async function loadExample(strong=true){
    if(busy)return;const operation=++operationRef.current;setBusyMessage('Opening the fictional sample');setBusy(true);setError('');
    try{
      const sampleDomain=PRESETS[domain]?domain:'aero';
      const response=await fetch(`/samples/${strong?'anchored':'orphan'}-${sampleDomain}.pdf`);
      if(!response.ok)throw new Error('Could not load the example. You can still upload a resume or paste text.');
      const parsed=await parseFile(new File([await response.blob()],`${strong?'structured':'two-column'}-example.pdf`,{type:'application/pdf'}));
      if(operation!==operationRef.current)return;
      const exampleInputs={...draft,text:parsed.text,extraction:parsed.extraction,domain:sampleDomain,jd:PRESETS[sampleDomain].jd,criteria:null};
      setPreviousScore(result?.total??null);
      setWorkspace(w=>({...w,isExample:true,applicationReviewed:false,draft:exampleInputs,analysisInputs:exampleInputs}));
      setStep('review');setReviewTab('summary');setNotice('Showing a fictional example. Choose Resume & role to add your own document.');window.scrollTo({top:0,behavior:'instant'});
    }catch(e){if(operation===operationRef.current)setError(e.message);}
    finally{if(operation===operationRef.current)setBusy(false);}
  }
  async function loadAuditExample(type='pdf'){
    if(busy)return;const operation=++operationRef.current;setBusyMessage('Opening the fictional sample');setBusy(true);setError('');
    try{const response=await fetch(`/samples/security-audit-demo.${type}`);if(!response.ok)throw new Error('Could not load the audit test document.');
      const parsed=await parseFile(new File([await response.blob()],`security-audit-demo.${type}`,{type:type==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
      if(operation!==operationRef.current)return;
      const inputs={...draft,text:parsed.text,extraction:parsed.extraction,jd:PRESETS.aero.jd,domain:'aero',criteria:null};
      setUndoWorkspace({workspace,step,reviewTab});setWorkspace(w=>({...w,isExample:true,applicationReviewed:false,draft:inputs,analysisInputs:inputs}));setStep('review');setReviewTab('security');setNotice('Loaded fictional audit test document. Undo restores your previous draft.');
    }catch(error){if(operation===operationRef.current)setError(error.message);}finally{if(operation===operationRef.current)setBusy(false);}
  }
  function reset(){
    setUndoWorkspace({workspace,step,reviewTab});++operationRef.current;setBusy(false);setUploadCompletion(0);setWorkspace(newWorkspace(today()));setStep('setup');setReviewTab('summary');setHelp(false);setPreviousScore(null);setError('');setSelectedPlatform('general');setNotice('Workspace cleared for this tab.');
  }
  const common=result&&result.mode!=='general'?{result,navigate,editText,text,jd,domain,extraction,application,setApplication,company,setCompany,asOf,criteria,setCriteria}:null;

  return <div className="app">
    {busy&&!readingResume&&<LoadingScreen message={busyMessage}/>}
    <header className="site-header"><div className="header-inner">
      <a className="wordmark" href="#" onClick={e=>{e.preventDefault();go('setup');}}><span className="brand-icon" aria-hidden="true"><i/><i/><i/></span>shortlist<span>.</span></a>
      <div className="header-actions">
        <Button kind="header-action header-help" onClick={()=>{setHelp(!help);window.scrollTo({top:0,behavior:'instant'});}}>
          {help?<ArrowLeft size={15} aria-hidden="true"/>:<HelpCircle size={15} aria-hidden="true"/>}
          {help?'Workspace':'How it works'}
        </Button>
        <Button kind="header-action header-reset" onClick={reset} disabled={busy}>
          <RotateCcw size={14} aria-hidden="true"/>Start over
        </Button>
      </div>
    </div></header>
    <div className="workspace">
      <JourneyNav step={step} help={help} canReview={Boolean(result)} resumeReviewed={Boolean(result)&&!stale} onNavigate={go}/>
      <main id="main-content">
        {error&&<Notice kind="error" action={<button onClick={()=>setError('')} aria-label="Dismiss error"><X size={16}/></button>}>{error}</Notice>}
        {result&&stale&&!help&&<Notice kind="pending" action={<Button kind="small primary" onClick={()=>runReview(step)} disabled={busy}>Update review <RefreshCw size={13}/></Button>}>Update the review before exporting your latest draft.</Notice>}
        {help?<><PageHeading title="How Shortlist works"/><ol className="help-steps">
          <li>Upload a resume or paste the text.</li>
          <li>Add a job description for role-specific feedback.</li>
          <li>Edit your draft, update the review, and download it.</li>
          <li>Compare your resume with live job listings.</li>
        </ol><Methodology/><Button onClick={()=>setHelp(false)}><ArrowLeft size={14}/> Back to workspace</Button></>:<>
          {step==='setup'&&<>
            <WorkspaceIntro onExample={()=>loadExample(true)} busy={busy}/>
            <div className="setup-grid">
              <section className="input-section" aria-labelledby="resume-heading"><div className="section-title"><FileText className="section-icon" size={21}/><div><h2 id="resume-heading">Your resume</h2></div></div>
                <div className="resume-upload-frame">
                  <button ref={uploadButtonRef} type="button" className="upload-area" disabled={busy}
                    aria-busy={readingResume} data-dragging={draggingResume&&!busy}
                    onClick={()=>uploadRef.current?.click()}
                    onPointerMove={e=>{
                      const box=e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--upload-pointer',`${e.clientX-box.left}px ${e.clientY-box.top}px`);
                    }}
                    onDragOver={e=>{
                      e.preventDefault();
                      if(!busy&&e.dataTransfer.types.includes('Files')){
                        e.dataTransfer.dropEffect='copy';
                        setDraggingResume(true);
                      }
                    }}
                    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setDraggingResume(false);}}
                    onDrop={e=>{e.preventDefault();setDraggingResume(false);readFile(e.dataTransfer.files[0]);}}>
                    {(readingResume||uploadCompletion>0)&&<ResumeUploadOutline key={uploadCompletion} target={uploadButtonRef} reading={readingResume}/>}
                    <strong className="resume-upload-title"><Upload size={16} aria-hidden="true"/>
                      {readingResume?'Reading document…':draggingResume&&!busy?'Drop to upload':'Drag and drop or browse files'}
                    </strong>
                    <span className="resume-upload-hint">{draggingResume&&!busy?'Release anywhere inside the frame':'PDF, DOCX, or TXT up to 15 MB'}</span>
                  </button>
                </div>
                <span className="resume-upload-status" role="status">{readingResume?'Reading your resume…':''}</span>
                {(text||extraction.pages?.length>0||extraction.sourceRegions?.length>0)&&<div className="file-receipt"><FileText size={16}/><span>{extraction.name||'Pasted resume'}</span><Badge>{extraction.type?.toUpperCase()||'TEXT'}</Badge>{isExample&&<Badge>Example</Badge>}</div>}
                <TextareaField fieldClassName="editor-label" label={text?'Review or edit the extracted text':'Or paste your resume text'} detail={text?`${text.length.toLocaleString()} characters`:null} id="resume-text" className="input-resume" placeholder={'Name and contact details\n\nEducation\n\nExperience or internships\n\nEngineering projects\n\nTechnical skills'} value={text} maxLength={250000} onChange={e=>editText(e.target.value)} spellCheck={false} />
              </section>
              <section className="input-section" aria-labelledby="role-heading"><div className="section-title"><Braces className="section-icon" size={21}/><div><h2 id="role-heading">Your review focus</h2></div></div>
                <label htmlFor="target-domain">Career area</label><select id="target-domain" value={domain} onChange={e=>setWorkspace(w=>({...w,draft:changeDomain(w.draft,e.target.value)}))}><option value="general">General — any career</option>{Object.entries(PRESETS).map(([key,preset])=><option key={key} value={key}>{preset.label}</option>)}<option value="custom">Other — enter your own</option></select>
                {domain==='custom'&&<label className="custom-domain-label" htmlFor="custom-domain">Your career area<input id="custom-domain" value={customDomain} maxLength={80} onChange={e=>setDraft('customDomain',e.target.value)} placeholder="e.g. Data science, finance, design"/></label>}
                <details className="advanced-options jd-options" defaultOpen={Boolean(jd.trim())}>
                  <summary>Job description (optional) <ChevronDown size={14}/></summary>
                  <TextareaField label="Job description" action={PRESETS[domain]&&<button className="inline-link" onClick={()=>setWorkspace(w=>({...w,draft:{...w.draft,jd:PRESETS[domain].jd,criteria:null}}))}>Use a fictional example</button>} id="job-description" className="input-jd" value={jd} maxLength={50000} onChange={e=>setWorkspace(w=>({...w,draft:{...w.draft,jd:e.target.value,criteria:null}}))} placeholder="Paste the role title, required skills and qualifications…" />
                  <p className="input-caption">Add a job description to compare keywords or score a supported engineering role.</p>
                </details>
                <details className="advanced-options"><summary>Optional review settings <ChevronDown size={14}/></summary><div className="form-grid"><label>Company or team<input value={company} maxLength={120} onChange={e=>setCompany(e.target.value)} placeholder="Used in the follow-up draft"/></label><label>Calculate experience as of<input type="date" value={asOf} max={today()} onChange={e=>setDraft('asOf',e.target.value)}/></label></div></details>
              </section>
            </div>
            <div className="setup-bottom"><p><LockKeyhole size={14}/> Your resume is reviewed and saved in this browser tab.</p><Button kind="primary" onClick={()=>runReview('setup')} disabled={busy}>Review resume <ArrowRight size={16}/></Button></div>
            <details className="advanced-options"><summary>Test a two-column resume <ChevronDown size={14}/></summary><Button onClick={()=>loadExample(false)} disabled={busy}>Load two-column example</Button></details>
          </>}
          {step==='review'&&result?.mode==='general'&&<GeneralReview result={result} onImprove={()=>go('improve')} onSetup={()=>go('setup')}/>}
          {step==='review'&&result&&result.mode!=='general'&&<>
            <PageHeading title="Resume findings" description={`${result.contact.FullName} · ${result.jdInfo.title}`} action={<Button kind="primary" onClick={()=>go('improve',reviewTasks(result,{applicationReviewed}).find(t=>t.destination==='improve')?.check??null)}>Improve resume <ArrowRight size={15}/></Button>}/>
            <div className="review-context"><span><FileText size={14}/>{analysisInputs.extraction.name||'Pasted resume'}{isExample&&<Badge>Fictional example</Badge>}</span><button className="inline-link" onClick={()=>go('setup')}>Change resume or role</button></div>
            <div className="review-tabs" role="tablist" aria-label="Review details" onKeyDown={e=>{const ids=REVIEW_TABS.map(t=>t.id),at=ids.indexOf(reviewTab);let next=null;if(e.key==='ArrowRight')next=ids[(at+1)%ids.length];if(e.key==='ArrowLeft')next=ids[(at+ids.length-1)%ids.length];if(e.key==='Home')next=ids[0];if(e.key==='End')next=ids.at(-1);if(next){e.preventDefault();setReviewTab(next);e.currentTarget.querySelector(`#tab-${next}`)?.focus();}}}>{REVIEW_TABS.map(tab=><button key={tab.id} id={`tab-${tab.id}`} role="tab" aria-selected={reviewTab===tab.id} tabIndex={reviewTab===tab.id?0:-1} aria-controls={`panel-${tab.id}`} onClick={()=>setReviewTab(tab.id)}>{tab.label}</button>)}</div>
            <div key={reviewTab} className="review-tab-content" id={`panel-${reviewTab}`} role="tabpanel" aria-labelledby={`tab-${reviewTab}`}>
              {reviewTab==='summary'&&<Summary result={result} previousScore={previousScore} applicationReviewed={applicationReviewed} onNavigate={navigate}/>}
              {reviewTab==='skills'&&<><div className="view-intro"><h2>Which skills have supporting evidence?</h2><p>Skills have supporting evidence when they appear in dated project or internship bullets.</p></div><Skills {...common}/><details className="tool-disclosure"><summary>Try a recruiter search <ChevronDown size={15}/></summary><SearchLab {...common}/></details></>}
              {reviewTab==='security'&&<SecurityInspector {...common} onNotice={setNotice} onLoadExample={loadAuditExample} onRun={()=>runReview('review')}/>}
              {reviewTab==='pipeline'&&<><div className="view-intro"><h2>Check the reading order</h2><p>Check that dates, sections, and columns appear in the right order.</p></div><Pipeline {...common}/></>}
              {reviewTab==='platforms'&&<RecruiterView {...common} selectedPlatform={selectedPlatform} setSelectedPlatform={setSelectedPlatform} applicationReviewed={applicationReviewed} stale={stale} onRun={()=>runReview('review',true)} busy={busy}/>}
            </div>
          </>}
          {step==='improve'&&result?.mode==='general'&&<GeneralEditor text={text} reviewedText={analysisInputs.text} stale={stale} onEdit={editText} onReview={()=>runReview('improve')} onBack={()=>go('review')}/>}
          {step==='improve'&&result&&result.mode!=='general'&&<>
            <PageHeading title="Improve your resume" action={<Button kind="primary" onClick={()=>runReview('improve')} disabled={busy||!stale}>Update review <RefreshCw size={15}/></Button>}/>
            <ResumeCleanup text={text} onApply={editText}/><div className="improve-grid"><div className="improvement-tools"><Checklist {...common} key={fixIndex} initialOpen={fixIndex} onNotice={setNotice}/></div><aside className="draft-pane"><div className="draft-pane-header"><h2>Your working draft</h2><Badge>{stale?'Changes pending':'Up to date'}</Badge></div><TextareaField label="Working resume draft" id="working-draft" value={text} maxLength={250000} onChange={e=>editText(e.target.value)} spellCheck={false}/><div className="draft-pane-footer"><span>{text.length.toLocaleString()} characters</span><Button kind="small primary" onClick={()=>runReview('improve')} disabled={busy||!stale}>Update review</Button></div><p className="input-caption">Upload your final PDF or DOCX to check its layout.</p></aside></div>
            <ExportActions result={result} text={analysisInputs.text} disabled={stale} applicationReviewed={applicationReviewed}/>
            <div className="page-end"><Button onClick={()=>{setReviewTab('summary');go('review');}}><ArrowLeft size={14}/> Back to findings</Button><Button kind="primary" onClick={()=>go('jobs')}>Find matching jobs <ArrowRight size={14}/></Button></div>
          </>}
          {step==='jobs'&&result&&<><PageHeading title="Job matches" description="See up to 25 European jobs that match skills in your resume."/>{!stale&&<JobView resume={result.security.scoreText}/>}</>}
        </>}
        <PrintReport result={result} applicationReviewed={applicationReviewed} stale={stale}/>
      </main>
    </div>
    <footer className="site-footer">
      <div className="footer-bars" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      <div className="footer-inner">
        <div className="footer-intro"><span className="footer-brand">shortlist<span>.</span></span></div>
        <div className="footer-contact"><a href="mailto:meetpardeshi4@gmail.com">meetpardeshi4@gmail.com</a><a href="tel:+919324340861">+91 9324340861</a></div>
        <div className="footer-links"><button onClick={()=>{setHelp(true);window.scrollTo({top:0,behavior:'instant'});}}>How Shortlist works <ArrowUpRight size={13}/></button><button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>Back to top <ArrowUpRight size={13}/></button></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Shortlist</span></div>
      </div>
    </footer>
    <input ref={uploadRef} hidden type="file" accept=".pdf,.docx,.txt" onChange={e=>{const file=e.target.files[0];e.target.value='';readFile(file);}}/>
    {notice&&<div key={notice} className="toast" role="status"><Check size={16}/><span>{notice}</span>{undoWorkspace&&(notice==='Workspace cleared for this tab.'||notice.startsWith('Loaded fictional audit'))&&<button className="undo-button" onClick={()=>{setWorkspace(undoWorkspace.workspace);setStep(undoWorkspace.step);setReviewTab(undoWorkspace.reviewTab);setUndoWorkspace(null);setNotice('Previous workspace restored.');}}>Undo</button>}<button onClick={()=>setNotice('')} aria-label="Dismiss notification"><X size={14}/></button></div>}
  </div>;
}

function PageHeading({title,description,action}){
  return <div className="page-heading"><div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action&&<div className="heading-action">{action}</div>}</div>;
}

function JourneyNav({step,help,canReview,resumeReviewed,onNavigate}){
  const current=STEPS.findIndex(item=>item.id===step);

  return <nav className="step-nav" aria-label="Resume review steps">
    <div className="journey-track" aria-hidden="true">
      <div className="journey-fill" style={{'--journey-progress':current/(STEPS.length-1)}}/>
    </div>
    <ol className="journey-steps">
      {STEPS.map((item,index)=><li key={item.id}>
        <Button className="journey-step" aria-current={!help&&current===index?'step':undefined}
          data-passed={index<current} onClick={()=>onNavigate(item.id)} disabled={index>0&&!canReview}>
          <span className="journey-marker" aria-hidden="true">
            {index===0&&resumeReviewed?<Check size={14}/>:item.number}
          </span>
          <span className="sr-only">Step {index+1} of {STEPS.length}. </span>
          <span>{item.label}</span>
          {index===0&&resumeReviewed&&<span className="sr-only">, reviewed</span>}
        </Button>
      </li>)}
    </ol>
  </nav>;
}

function GeneralReview({result,onImprove,onSetup}){
  const area=result.domain==='custom'?result.customDomain:PRESETS[result.domain]?.label||'Any career';
  return <div className="general-review">
    <PageHeading title="General resume review" description={area} action={<Button kind="primary" onClick={onImprove}>Edit your draft <ArrowRight size={15}/></Button>}/>
    <aside className="general-note" aria-label="Scoring information">
      <Info size={18} aria-hidden="true"/>
      <div><strong>No score for this review</strong><p>Scores require a job description in a supported engineering area.</p></div>
    </aside>
    <div className="general-grid">
      <section className="general-reading">
        <h2><FileText size={20} aria-hidden="true"/>What we could read</h2>
        {result.extraction.name&&<p className="general-filename">{result.extraction.name}</p>}
        <dl className="general-metrics">
          <div><dt>Characters extracted</dt><dd>{result.text.trim().length.toLocaleString()}</dd></div>
          <div><dt>Bullet lines found</dt><dd>{result.bulletCount.toLocaleString()}</dd></div>
        </dl>
        <h3>Recognized sections</h3>
        {result.headings.length
          ?<ul className="review-chips">{result.headings.map(heading=><li key={heading}>{heading.toLocaleLowerCase()}</li>)}</ul>
          :<p>No standard section headings found.</p>}
      </section>
      <section className="general-checks">
        <h2><ListChecks size={20} aria-hidden="true"/>What to check next</h2>
        <ol>
          <li><strong>Put recent work first</strong><p>Make your latest experience easy to find near the top.</p></li>
          <li><strong>Show evidence for your skills</strong><p>Use concrete projects or outcomes to support the skills you list.</p></li>
          <li><strong>Check the original document</strong><p>Verify dates, links, and reading order in the original file.</p></li>
        </ol>
      </section>
    </div>
    {result.jd.trim()&&<section className="general-issues general-keywords">
      <h2>Words in your job description</h2>
      <p>Compare the words used in the role with the words in your resume.</p>
      <div className="keyword-groups">
        <ReviewKeywords label="Also in your resume" terms={result.sharedTerms} empty="No shared terms found in this sample." shared/>
        <ReviewKeywords label="Only in the job description" terms={result.jdOnlyTerms} empty="None found in the first terms checked."/>
      </div>
    </section>}
    {(result.issues.length>0||result.security.counts.high>0)&&<section className="general-issues"><h2>Document details to inspect</h2>{result.issues.map((issue,index)=><p key={`${issue.code||'issue'}-${index}`}>{issue.message}</p>)}{result.security.counts.high>0&&<p>{result.security.counts.high} high-priority hidden or instruction-like content {result.security.counts.high===1?'finding needs':'findings need'} a closer look in the original document.</p>}</section>}
    <div className="page-end"><Button onClick={onSetup}>Change resume or focus</Button><Button kind="primary" onClick={onImprove}>Improve your draft <ArrowRight size={14}/></Button></div>
  </div>;
}

function ReviewKeywords({label,terms,empty,shared=false}){
  return <div className="keyword-group" data-shared={shared}>
    <h3>{label}</h3>
    {terms.length
      ?<ul className="review-chips">{terms.map(term=><li key={term}>{shared&&<Check size={12} aria-hidden="true"/>}{term}</li>)}</ul>
      :<p>{empty}</p>}
  </div>;
}

function GeneralEditor({text,reviewedText,stale,onEdit,onReview,onBack}){
  const [downloadNotice,setDownloadNotice]=useState('');
  function download(){requestDownload({name:'resume-reviewed.txt',content:reviewedText,type:'text/plain;charset=utf-8'});setDownloadNotice('Your reviewed text is ready in your downloads.');}
  return <div className="general-editor">
    <PageHeading title="Edit your resume" action={<Button kind="primary" onClick={onReview} disabled={!stale}>Update review <RefreshCw size={15}/></Button>}/>
    <TextareaField label="Your working draft" id="general-draft" value={text} maxLength={250000} onChange={e=>onEdit(e.target.value)} spellCheck={false}/>
    <p className="input-caption">Upload your final PDF or DOCX to check its layout.</p>
    <div className="page-end"><Button onClick={onBack}>Back to findings</Button><Button kind="primary" onClick={download} disabled={stale}>Download reviewed text <ArrowDownToLine size={15}/></Button></div>
    {stale&&<p className="input-caption">Update the review to download your latest draft.</p>}{downloadNotice&&<p role="status" className="input-caption">{downloadNotice}</p>}
  </div>;
}

function Summary({result,previousScore,applicationReviewed,onNavigate}){
  const tasks=reviewTasks(result,{applicationReviewed});
  const change=previousScore===null?null:Math.round((result.total-previousScore)*10)/10;
  return <>
    <section className="review-overview"><div className="score-summary"><span className="section-eyebrow">Diagnostic score</span><div className="score-value">{result.total}<span>/ 100</span></div>{change!==null&&change!==0&&<span className="score-change">{change>0?'+':''}{change} points since the previous review</span>}</div><div className="review-facts"><h2>What we found</h2><dl><div><dt>Skills supported by dates</dt><dd>{result.anchoredMatched.length} of {result.matched.length} matched skills</dd></div><div><dt>Project / internship timelines</dt><dd>{result.blocks.filter(b=>b.DateValid).length} of {result.blocks.length} recognized</dd></div><div><dt>Document layout</dt><dd>{result.provisional?'Needs a final document check':result.extraction.collision?'Reading-order issue detected':'PDF coordinates inspected'}</dd></div><div><dt>Application requirements</dt><dd>{!applicationReviewed?'Answers not confirmed':result.gate.passed?'Pass the configured rules':`${result.gate.fails.length} answers need review`}</dd></div></dl>{!applicationReviewed&&<p className="fine-print">Check the sample application answers in the ATS simulator.</p>}</div></section>
    {result.security.counts.high>0&&<Notice kind="pending" action={<Button kind="small" onClick={()=>onNavigate('security')}>Inspect document risks <ArrowRight size={13}/></Button>}>{result.security.counts.high} high-priority document-integrity findings. Mapped hidden/instruction content was excluded from local scoring.</Notice>}
    <section className="recommendations"><div className="section-header"><div><h2>Start with these changes</h2></div><span className="count-label">{tasks.length} {tasks.length===1?'recommendation':'recommendations'}</span></div><ol>{tasks.map((task,i)=><li key={task.id}><span className="task-index">{String(i+1).padStart(2,'0')}</span><div><h3>{task.title}</h3><p>{task.detail}</p></div><button className="task-action" onClick={()=>onNavigate(task.destination,task.check)}>{task.action}<ArrowRight size={14}/></button></li>)}</ol></section>
    <ScoreAudit result={result}/>
    <section className="score-breakdown"><div className="section-header"><div><h2>Where the points come from</h2></div></div>{result.pillars.map(p=><details key={p.name}><summary><span>{p.short}</span><span className="breakdown-score">{p.earned}<small> / {p.max}</small><ChevronDown size={14}/></span></summary><PillarDetails pillar={p}/></details>)}</section>
  </>;
}

function ExportActions({result,text,disabled,applicationReviewed}){
  const [downloadNotice,setDownloadNotice]=useState(''),[downloadError,setDownloadError]=useState('');
  function download(kind){
    if(disabled)return;
    try{const file=exportFile(kind,{result,text,applicationReviewed,stale:disabled});requestDownload(file);setDownloadError('');setDownloadNotice(`Check your downloads for ${file.name}.`);}catch(error){setDownloadError(error.message);}
  }
  return <section className="export-section" aria-labelledby="export-heading"><div><h2 id="export-heading">Export your work</h2></div><div className="export-actions"><Button kind="primary" disabled={disabled} onClick={()=>download('resume')}><ArrowDownToLine size={15}/> Resume text</Button><Button disabled={disabled} onClick={()=>download('audit')}>Audit report <span>.json</span></Button><Button disabled={disabled} onClick={()=>download('profile')}>Candidate profile <span>.json</span></Button><Button disabled={disabled} onClick={()=>window.print()}>Print audit / save PDF</Button></div>{downloadNotice&&!disabled&&<p role="status">{downloadNotice}</p>}{downloadError&&<p role="alert">{downloadError}</p>}</section>;
}
function PrintReport({result,applicationReviewed,stale}){
  if(!result||result.mode==='general')return null;
  return <div className="print-report"><h1>Shortlist diagnostic report</h1><p>{result.contact.FullName} · {result.asOf} · {result.total}/100</p>{stale&&<p><b>Draft changes have not been reviewed. This report describes the previous review.</b></p>}<p>{result.profile.Diagnostics.Assumptions}</p>{!applicationReviewed&&<p>Application answers are example defaults and have not been confirmed by the user.</p>}{result.pillars.map(p=><section key={p.name}><h2>{p.name}: {p.earned}/{p.max}</h2>{p.items.map(item=><p key={item.name}><b>{item.name}: {item.earned}/{item.max}</b> — {item.explanation}</p>)}</section>)}<h2>Document findings</h2>{result.layoutProblems.map((item,index)=><p key={index}>{item.message}</p>)}<h2>Application rules</h2>{result.gate.fails.map(f=><p key={f.id}>{f.field}: {f.reason}</p>)}</div>;
}

createRoot(document.getElementById('root')).render(<ErrorBoundary><WorkspaceOpening><App/></WorkspaceOpening></ErrorBoundary>);
