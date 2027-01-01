import {usePauseHiddenMotion} from './looping-motion.js';
import {focusHeading,reducedMotion,transitionView} from './view-transition.js';
import {LazyView,preloadOnIntent} from './lazy-view.jsx';
import {productScreen,stepScreen,improve,ats,jobs,reviewTabs,pipeline,skills,methodology,extractionInspector,securityInspector,saveReview} from './lazy-screens.js';
import './review-feedback.css';
import './improve-flow.css';
import {SiteFooter} from './site-footer.jsx';
import {useInteractionFeedback} from './interaction-feedback.jsx';
import {CareerPicker} from './career-picker.jsx';
import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight,ArrowLeft,ArrowDownToLine,Check,ChevronDown,ChevronRight,FileText,Upload,LockKeyhole,ListChecks,Info,X,RefreshCw,RotateCcw,HelpCircle,Braces} from 'lucide-react';
import {PRESETS} from './data.js';
import {parseFile} from './resume-tasks.js';
import {textExtraction} from './resume-input.js';
import {useResumeAnalysis} from './use-resume-analysis.js';
import {STEPS,REVIEW_TABS,SCORING_VERSION,JOB_DESCRIPTION_REQUIRED,advanceReview,newWorkspace,restoreWorkspace,isReviewStale,validateReview,changeDomain} from './workflow.js';
import {Badge,Button,Panel,Notice,TextareaField} from './ui.jsx';
import {skillEvidence} from './improvement.js';
import {exportFile,requestDownload} from './exports.js';
import './styles.css';
import './workspace.css';
import {WorkspaceIntro} from './workspace-intro.jsx';
import {ScoreDonut} from './score-donut.jsx';
import {ResumeUploadOutline} from './resume-upload-outline.jsx';
import {LoadingScreen,WorkspaceOpening} from './loading-screen.jsx';
import {ErrorBoundary} from './error-boundary.jsx';
import {SiteLink,SiteNavigation,useSiteNavigation} from './site-navigation.jsx';
import {billingEnabled,useAccount} from './account-auth.js';
import './site-pages.css';
import './disclosures.css';

const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const readSession=()=>{try{return JSON.parse(sessionStorage.getItem('shortlist-session')||'null');}catch{return null;}};
function draftWithText(draft,text){
  const {extraction}=draft;
  if(text===draft.text)return draft;
  return {...draft,text,extraction:extraction.type==='text'?extraction:{
    ...textExtraction('Edited resume text'),sourceFile:extraction.name,
    issues:[{code:'edited-draft',severity:'info',message:'Text changed after extraction. Upload the revised PDF or DOCX to verify its layout again.'}]
  }};
}

function App(){
  useInteractionFeedback();
  usePauseHiddenMotion();
  const {path,navigate:navigateSite}=useSiteNavigation();
  const account=useAccount(path);
  const inWorkspace=path==='/';
  const [workspace,setWorkspace]=useState(()=>restoreWorkspace(readSession(),today()));
  const [step,setStep]=useState(()=>workspace.resumeApproved?'ats':workspace.analysisInputs?'review':'setup');
  const [reviewSelection,setReviewTab]=useState(null);
  const [documentView,setDocumentView]=useState(null);
  const [help,setHelp]=useState(false);
  const [busy,setBusy]=useState(false),[busyMessage,setBusyMessage]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [undoWorkspace,setUndoWorkspace]=useState(null);
  const [uploadCompletion,setUploadCompletion]=useState(0),[draggingResume,setDraggingResume]=useState(false);
  const uploadRef=useRef(null),uploadButtonRef=useRef(null),operationRef=useRef(0);
  const focusResult=useRef(null),stepNavigation=useRef(0),pointerFrame=useRef(0);
  const {draft,analysisInputs,company,isExample,applicationReviewed,reviewedSections,resumeApproved,atsChecked,atsBaselineText,atsBaselineScore,atsBaselineScoreVersion}=workspace;
  const {text,jd,domain,customDomain,extraction,application,asOf,criteria}=draft;
  const review=useResumeAnalysis(analysisInputs);
  const result=review?.result;
  const baselineInput=useMemo(()=>step==='ats'&&analysisInputs&&PRESETS[analysisInputs.domain]&&atsBaselineText!==null
    ?{...analysisInputs,text:atsBaselineText,extraction:textExtraction()} : null,[step,analysisInputs,atsBaselineText]);
  const baseline=useResumeAnalysis(baselineInput);
  const atsBaseline=baseline?.result;
  const baselinePending=Boolean(baselineInput&&!baseline);
  const textInput=useCallback(value=>draftWithText(draft,value),[draft]);
  const firstPending=REVIEW_TABS.find(tab=>!reviewedSections.includes(tab.id));
  const reviewComplete=Boolean(result)&&!firstPending;
  const reviewTab=reviewSelection??firstPending?.id??'summary';
  const reviewAdvance=advanceReview(reviewedSections,reviewTab);
  const stale=isReviewStale(draft,analysisInputs);
  const canReview=Boolean(result)&&Boolean(jd.trim())&&(step!=='setup'||!stale);
  const canCompare=canReview&&reviewComplete&&resumeApproved;
  const canFindJobs=canCompare&&atsChecked&&!stale&&!baselinePending;
  const readingResume=busy&&busyMessage==='Reading your resume';
  const jobDescriptionError=step==='setup'&&error===JOB_DESCRIPTION_REQUIRED;

  useLayoutEffect(()=>{
    let pending=true;
    function flush(){
      if(!pending)return;
      try{
        sessionStorage.setItem('shortlist-session',JSON.stringify(workspace));
        pending=false;
      }catch{
        setNotice('This tab’s storage is full. Your draft is still open; export it before closing the tab.');
      }
    }
    const timer=setTimeout(flush,300);
    window.addEventListener('pagehide',flush);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('pagehide',flush);
    };
  },[workspace]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),(notice==='Workspace cleared for this tab.'||notice.startsWith('Loaded fictional audit'))?10000:4500);return()=>clearTimeout(timer);},[notice]);
  useEffect(()=>{
    if(!inWorkspace||!result||focusResult.current!==step)return;
    focusResult.current=null;
    focusHeading('.workspace main h1');
  },[step,result,inWorkspace]);
  useEffect(()=>()=>cancelAnimationFrame(pointerFrame.current),[]);
  const setDraft=(key,value)=>setWorkspace(w=>({...w,draft:{...w.draft,[key]:value},atsChecked:false}));
  const setCompany=value=>setWorkspace(w=>({...w,company:value}));
  const setCriteria=value=>setDraft('criteria',value);
  const setApplication=value=>setWorkspace(w=>({...w,applicationReviewed:false,atsChecked:false,draft:{...w.draft,application:value}}));
  function setJobDescription(value){
    setWorkspace(w=>({...w,draft:{...w.draft,jd:value,criteria:null},atsChecked:false}));
    if(jobDescriptionError&&value.trim())setError('');
  }
  async function moveStep(update,view,selector='.workspace main h1'){
    const id=++stepNavigation.current;
    if(view)await view.load().catch(()=>{});
    if(id!==stepNavigation.current)return;
    let committed=false;
    transitionView(()=>{
      if(id!==stepNavigation.current)return;
      update();
      committed=true;
    },()=>{
      if(!committed)return;
      window.scrollTo({top:0,behavior:'instant'});
      focusHeading(selector);
    });
  }
  function go(next){
    if(next!=='setup'&&!canReview)return;
    if(next==='improve'&&!reviewComplete)return;
    if(next==='ats'&&!canCompare)return;
    if(next==='jobs'&&!canFindJobs)return;
    void moveStep(()=>{setStep(next);setHelp(false);setError('');},stepScreen(next));
  }
  function navigate(destination){
    if(destination==='pipeline')setDocumentView('parsed');
    setReviewTab(destination==='skills'&&reviewedSections.includes('summary')?'skills':'summary');
    go('review');
  }
  function toggleGuide(open){
    void moveStep(()=>setHelp(open),open?methodology:stepScreen(step));
  }
  async function openFromFooter(showGuide){
    if(inWorkspace){toggleGuide(showGuide);return;}
    if(showGuide)await methodology.load().catch(()=>{});
    setHelp(showGuide);
    if(showGuide)void navigateSite('/');
  }
  function runReview(destination=step,confirmAnswers=false,nextDraft=draft,progress={}){
    const validation=validateReview(nextDraft);
    if(validation){
      setError(validation);
      if(destination==='setup'&&validation===JOB_DESCRIPTION_REQUIRED)document.getElementById('job-description')?.focus();
      return false;
    }
    const newReview=destination==='setup'&&stale;
    const update=()=>{
      setWorkspace(w=>({...w,draft:nextDraft,analysisInputs:nextDraft,applicationReviewed:confirmAnswers||w.applicationReviewed,
        ...(newReview?{reviewedSections:[],resumeApproved:false,atsChecked:false,atsBaselineText:null,atsBaselineScore:null,atsBaselineScoreVersion:null}:progress)}));
      setError('');
      setStep(destination==='setup'?'review':destination);setHelp(false);
      if(destination==='setup'){setReviewTab('summary');setDocumentView(null);}
    };
    if(destination==='setup'){
      void moveStep(()=>{focusResult.current='review';update();},reviewTabs);
    }else update();
    return true;
  }
  function finishReviewSection(){
    const {sections,next}=reviewAdvance;
    void moveStep(()=>{
      setWorkspace(w=>({...w,reviewedSections:sections,
        atsBaselineText:!next&&!w.resumeApproved?w.atsBaselineText??result.security.scoreText:w.atsBaselineText,
        atsBaselineScore:!next&&!w.resumeApproved?w.atsBaselineScore??result.total:w.atsBaselineScore,
        atsBaselineScoreVersion:!next&&!w.resumeApproved?SCORING_VERSION:w.atsBaselineScoreVersion}));
      if(next)setReviewTab(next);
      else setStep('improve');
      setError('');
    },next?skills:improve,next?'.review-tabs [aria-selected="true"]':'#improve-heading');
  }
  function approveResume(value){
    const nextDraft=draftWithText(draft,value);
    void moveStep(()=>{
      const approved=runReview('ats',false,nextDraft,{
        resumeApproved:true,atsChecked:true,atsBaselineText:atsBaselineText??result.security.scoreText,atsBaselineScore:atsBaselineText===null?result.total:atsBaselineScoreVersion===SCORING_VERSION?atsBaselineScore:null,atsBaselineScoreVersion:SCORING_VERSION
      });
      if(approved){
        focusResult.current='ats';
        setNotice('Resume applied.');
      }
    },ats);
  }
  function editText(value){
    setWorkspace(w=>value===w.draft.text?w:{...w,draft:draftWithText(w.draft,value),resumeApproved:false,atsChecked:false});
  }
  async function readFile(file){
    if(!file||busy)return;
    const operation=++operationRef.current;setBusyMessage('Reading your resume');setBusy(true);setError('');setUploadCompletion(0);
    try{
      const parsed=await parseFile(file);if(operation!==operationRef.current)return;
      setWorkspace(w=>({...w,isExample:false,draft:{...w.draft,text:parsed.text,extraction:parsed.extraction},resumeApproved:false,atsChecked:false}));
      setUploadCompletion(operation);
      setNotice('Resume ready. Check the target role, then review it.');
    }catch(e){if(operation===operationRef.current)setError(e.message);}
    finally{if(operation===operationRef.current)setBusy(false);}
  }
  async function loadExample(strong=true){
    if(busy)return;const operation=++operationRef.current;setBusyMessage('Opening the fictional sample');setBusy(true);setError('');
    try{
      const sampleDomain=['aero','ev','uav','robotics'].includes(domain)?domain:'aero';
      const response=await fetch(`/samples/${strong?'anchored':'orphan'}-${sampleDomain}.pdf`);
      if(!response.ok)throw new Error('Could not load the example. You can still upload a resume or paste text.');
      const parsed=await parseFile(new File([await response.blob()],`${strong?'structured':'two-column'}-example.pdf`,{type:'application/pdf'}));
      if(operation!==operationRef.current)return;
      const exampleInputs={...draft,text:parsed.text,extraction:parsed.extraction,domain:sampleDomain,jd:PRESETS[sampleDomain].jd,criteria:null};
      setWorkspace(w=>({...w,isExample:true,applicationReviewed:false,draft:exampleInputs,analysisInputs:exampleInputs,reviewedSections:[],resumeApproved:false,atsChecked:false,atsBaselineText:null,atsBaselineScore:null,atsBaselineScoreVersion:null}));
      setDocumentView(null);
      focusResult.current='review';setStep('review');setReviewTab('summary');setNotice('Showing a fictional example. Choose Resume & role to add your own document.');window.scrollTo({top:0,behavior:'instant'});
    }catch(e){if(operation===operationRef.current)setError(e.message);}
    finally{if(operation===operationRef.current)setBusy(false);}
  }
  async function loadAuditExample(type='pdf'){
    if(busy)return;const operation=++operationRef.current;setBusyMessage('Opening the fictional sample');setBusy(true);setError('');
    try{const response=await fetch(`/samples/security-audit-demo.${type}`);if(!response.ok)throw new Error('Could not load the audit test document.');
      const parsed=await parseFile(new File([await response.blob()],`security-audit-demo.${type}`,{type:type==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
      if(operation!==operationRef.current)return;
      const inputs={...draft,text:parsed.text,extraction:parsed.extraction,jd:PRESETS.aero.jd,domain:'aero',criteria:null};
      setUndoWorkspace({workspace,step,reviewTab,documentView});setWorkspace(w=>({...w,isExample:true,applicationReviewed:false,draft:inputs,analysisInputs:inputs,reviewedSections:[],resumeApproved:false,atsChecked:false,atsBaselineText:null,atsBaselineScore:null,atsBaselineScoreVersion:null}));focusResult.current='review';setStep('review');setReviewTab('summary');setDocumentView('security');setNotice('Loaded fictional audit test document. Undo restores your previous draft.');
    }catch(error){if(operation===operationRef.current)setError(error.message);}finally{if(operation===operationRef.current)setBusy(false);}
  }
  function reset(){
    setUndoWorkspace({workspace,step,reviewTab,documentView});++operationRef.current;setBusy(false);setUploadCompletion(0);setWorkspace(newWorkspace(today()));setStep('setup');setReviewTab('summary');setDocumentView(null);setHelp(false);setError('');setNotice('Workspace cleared for this tab.');
  }
  const common=result&&result.mode!=='general'?{result,navigate,editText,text,jd,domain,extraction,application,setApplication,company,setCompany,asOf,criteria,setCriteria}:null;

  return <div className="app">
    {inWorkspace&&busy&&!readingResume&&<LoadingScreen message={busyMessage}/>}
    <header className="site-header"><div className="header-inner">
      <SiteLink className="wordmark" href="/" onClick={()=>{if(inWorkspace)go('setup');}}><span className="brand-icon" aria-hidden="true"><i/><i/><i/></span>shortlist<span>.</span></SiteLink>
      <nav className="product-nav" aria-label="Main navigation">
        {!inWorkspace&&<SiteLink className="product-workspace-link" href="/">Workspace</SiteLink>}
        <SiteLink href="/pricing" aria-current={path==='/pricing'?'page':undefined}>Pricing</SiteLink>
        <SiteLink className="product-account-link" href={account.session?'/account':'/login'}>{account.session?'Account':'Log in'}</SiteLink>
      </nav>
      {inWorkspace&&<div className="header-actions">
        <Button kind="header-action header-help" data-guide-open={help} {...preloadOnIntent(methodology.load)} onClick={()=>toggleGuide(!help)}>
          {help?<ArrowLeft size={15} aria-hidden="true"/>:<HelpCircle size={15} aria-hidden="true"/>}
          {help?'Workspace':'How it works'}
        </Button>
        <Button kind="header-action header-reset" onClick={reset} disabled={busy}>
          <RotateCcw size={14} aria-hidden="true"/>Start over
        </Button>
      </div>}
    </div></header>
    {!inWorkspace&&<LazyView key={path} view={productScreen(path)} account={account}/>}
    <div className="workspace" hidden={!inWorkspace}>
      <JourneyNav step={step} help={help} canReview={canReview} reviewComplete={reviewComplete} stale={stale} canCompare={canCompare} canFindJobs={canFindJobs} onNavigate={go}/>
      <main id="main-content">
        {!help&&step!=='setup'&&analysisInputs&&!review&&<p role="status">Reviewing your resume…</p>}
        {!help&&step!=='setup'&&review?.error&&<Notice kind="error" action={<Button onClick={()=>runReview(step,false,{...analysisInputs})}>Try again</Button>}>{review.error}</Notice>}
        {error&&!jobDescriptionError&&<Notice kind="error" action={<button onClick={()=>setError('')} aria-label="Dismiss error"><X size={16}/></button>}>{error}</Notice>}
        {result&&stale&&!help&&step==='review'&&<Notice kind="pending" action={<Button kind="small primary" onClick={()=>runReview('review')} disabled={busy}>Update review <RefreshCw size={13}/></Button>}>These findings describe your last reviewed draft.</Notice>}
        {help?<><PageHeading title="How Shortlist works"/><ol className="help-steps">
          <li>Upload a resume or paste the text.</li>
          <li>Paste the job description for the role you’re applying to.</li>
          <li>Review each section of your findings.</li>
          <li>Fix issues and approve your resume preview.</li>
          <li>Compare ATS simulations for the original and revised resume.</li>
          <li>Compare your resume with live job listings.</li>
        </ol><LazyView view={methodology}/><Button onClick={()=>toggleGuide(false)}><ArrowLeft size={14}/> Back to workspace</Button></>:<>
          {step==='setup'&&<>
            <WorkspaceIntro onExample={()=>loadExample(true)} busy={busy} {...preloadOnIntent(reviewTabs.load)}/>
            <div className="setup-grid">
              <section className="input-section" aria-labelledby="resume-heading"><div className="section-title"><FileText className="section-icon" size={21}/><div><h2 id="resume-heading">Your resume</h2></div></div>
                <div className="resume-upload-frame">
                  <button ref={uploadButtonRef} type="button" className="upload-area" disabled={busy}
                    aria-busy={readingResume} data-dragging={draggingResume&&!busy}
                    onClick={()=>uploadRef.current?.click()}
                    onPointerMove={e=>{
                      if(reducedMotion())return;
                      const {currentTarget,clientX,clientY}=e;
                      cancelAnimationFrame(pointerFrame.current);
                      pointerFrame.current=requestAnimationFrame(()=>{
                        const box=currentTarget.getBoundingClientRect();
                        currentTarget.style.setProperty('--upload-pointer',`${clientX-box.left}px ${clientY-box.top}px`);
                      });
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
                <CareerPicker value={domain} onChange={value=>setWorkspace(w=>({...w,draft:changeDomain(w.draft,value)}))}/>
                {domain==='custom'&&<label className="custom-domain-label" htmlFor="custom-domain">Your career area<input id="custom-domain" value={customDomain} maxLength={80} onChange={e=>setDraft('customDomain',e.target.value)} placeholder="e.g. Data science, finance, design"/></label>}
                <div className="job-description-field">
                  <TextareaField label="Job description" detail="Required" id="job-description" className="input-jd" value={jd} required maxLength={50000}
                    aria-invalid={jobDescriptionError||undefined} aria-describedby={jobDescriptionError?'job-description-error':undefined}
                    onChange={e=>setJobDescription(e.target.value)} placeholder="Paste the role title, responsibilities, and required qualifications…"/>
                  {jobDescriptionError&&<p id="job-description-error" className="job-description-error" role="alert">{error}</p>}
                  {PRESETS[domain]&&<button className="inline-link job-description-example" type="button" onClick={()=>setJobDescription(PRESETS[domain].jd)}>Use a fictional job description</button>}
                </div>
                <details className="advanced-options"><summary>Optional review settings <ChevronDown size={14}/></summary><div className="form-grid"><label>Company or team<input value={company} maxLength={120} onChange={e=>setCompany(e.target.value)} placeholder="Used in the follow-up draft"/></label><label>Calculate experience as of<input type="date" value={asOf} max={today()} onChange={e=>setDraft('asOf',e.target.value)}/></label></div></details>
              </section>
            </div>
            <div className="setup-bottom"><p><LockKeyhole size={14}/> Your resume is reviewed and saved in this browser tab.</p><Button kind="primary" onClick={()=>runReview('setup')} disabled={busy} {...preloadOnIntent(reviewTabs.load)}>Review resume <ArrowRight size={16}/></Button></div>
            <details className="advanced-options"><summary>Test a two-column resume <ChevronDown size={14}/></summary><Button onClick={()=>loadExample(false)} disabled={busy}>Load two-column example</Button></details>
          </>}
          {step==='review'&&result&&<div className="review-flow">
            <PageHeading title="Review your findings"/>
            <div className="review-context">
              <span><FileText size={14} aria-hidden="true"/>{analysisInputs.extraction.name||'Pasted resume'}{isExample&&<Badge>Fictional example</Badge>}</span>
              <button className="inline-link" onClick={()=>go('setup')}>Change resume or role</button>
            </div>
            <LazyView view={reviewTabs} tabs={REVIEW_TABS} value={reviewTab} onChange={setReviewTab} completed={reviewedSections}>
              {reviewTab==='summary'?<>
                <Findings result={result}/>
                <section className="review-document" aria-labelledby="review-document-title">
                  <h2 id="review-document-title">Document details</h2>
                  <details className="tool-disclosure" open={documentView==='parsed'} onToggle={event=>{
                    const open=event.currentTarget.open;
                    setDocumentView(current=>open?'parsed':current==='parsed'?null:current);
                  }}>
                    <summary {...preloadOnIntent(()=>Promise.all([extractionInspector.load(),...(common?[pipeline.load()]:[])]))}>Parsed text and reading order <ChevronDown size={15}/></summary>
                    {documentView==='parsed'&&<div className="review-document-body">{common?<LazyView view={pipeline} result={result}/>:<LazyView view={extractionInspector} result={result}/>}</div>}
                  </details>
                  <details className="tool-disclosure" open={documentView==='security'} onToggle={event=>{
                    const open=event.currentTarget.open;
                    setDocumentView(current=>open?'security':current==='security'?null:current);
                  }}>
                    <summary {...preloadOnIntent(securityInspector.load)}>Document checks <ChevronDown size={15}/></summary>
                    {documentView==='security'&&<div className="review-document-body"><LazyView view={securityInspector} result={result} onLoadExample={loadAuditExample}/></div>}
                  </details>
                </section>
              </>:common?<><div className="view-intro"><h2>Which skills have supporting evidence?</h2><p>Open a skill to read the resume lines and dates behind it.</p></div><LazyView view={skills} result={result}/></>:<GeneralSkillEvidence result={result}/>}
            </LazyView>
            <div className="page-end review-section-actions">
              <Button onClick={()=>reviewTab==='summary'?go('setup'):navigate('summary')}><ArrowLeft size={14}/> {reviewTab==='summary'?'Resume & role':'Back to findings'}</Button>
              <Button kind="primary" onClick={finishReviewSection} {...preloadOnIntent((reviewAdvance.next?skills:improve).load)}>{reviewAdvance.next?'Mark reviewed & see skill evidence':'Continue to Improve'} <ArrowRight size={14}/></Button>
            </div>
          </div>}
          {step==='improve'&&result&&<>
            <PageHeading id="improve-heading" title="Improve your resume"/>
            <LazyView view={improve} result={result} analysisInputs={analysisInputs} draft={draft}
              canCompare={canCompare} textInput={textInput} onApprove={approveResume}
              onBack={()=>navigate('skills')} onCompare={()=>go('ats')}
              tools={common} onEdit={editText} onNotice={setNotice}/>
          </>}
          {step==='ats'&&result&&canCompare&&<>
            <PageHeading id="ats-heading" title="ATS comparison" description={common?'See how your approved resume performs against the original across eight local simulations.':'Your revised resume is ready. ATS simulations are available for supported career areas.'}/>
            {baselinePending?<p role="status">Comparing both resume versions…</p>:<LazyView view={ats} result={result} baseline={atsBaseline} baselineScore={atsBaselineScore} checked={atsChecked&&!stale} stale={stale} busy={busy}
              onRun={()=>runReview('ats',false,draft,{atsChecked:true})}
              onConfirmAnswers={()=>runReview('ats',true,draft,{atsChecked:true})}
              applicationReviewed={applicationReviewed} tools={common}/>}
            {baseline?.error&&<Notice kind="error">{baseline.error}</Notice>}
            <ExportActions result={result} text={analysisInputs.text} disabled={stale} applicationReviewed={applicationReviewed}/>
            <div className="page-end"><Button onClick={()=>go('improve')}><ArrowLeft size={14}/> Back to Improve</Button>
              <Button kind="primary" disabled={!canFindJobs} onClick={()=>go('jobs')} {...preloadOnIntent(jobs.load)}>Continue to Job matches <ArrowRight size={14}/></Button></div>
          </>}
          {step==='jobs'&&result&&<><PageHeading title="Job matches" description="Find current India-based jobs and remote roles open to applicants in India."/>{!stale&&<LazyView view={jobs} resume={result.security.scoreText} area={draft.domain} targetTitle={result.jdInfo?.title??draft.customDomain}/>}</>}
        </>}
        {billingEnabled&&!help&&step==='ats'&&result&&atsChecked&&<LazyView view={saveReview} result={result} stale={stale} session={account.session}/>}
        <PrintReport result={result} applicationReviewed={applicationReviewed} stale={stale}/>
      </main>
    </div>
    <SiteFooter onOpenWorkspace={()=>openFromFooter(false)} onOpenGuide={()=>openFromFooter(true)} signedIn={Boolean(account.session)}/>
    <input ref={uploadRef} hidden type="file" accept=".pdf,.docx,.txt" onChange={e=>{const file=e.target.files[0];e.target.value='';readFile(file);}}/>
    {inWorkspace&&notice&&<div key={notice} className="toast vanta-toast" role="status"><Check size={16}/><span>{notice}</span>{undoWorkspace&&(notice==='Workspace cleared for this tab.'||notice.startsWith('Loaded fictional audit'))&&<button className="undo-button" onClick={()=>{setWorkspace(undoWorkspace.workspace);setStep(undoWorkspace.step);setReviewTab(undoWorkspace.reviewTab);setDocumentView(undoWorkspace.documentView);setUndoWorkspace(null);setNotice('Previous workspace restored.');}}>Undo</button>}<button onClick={()=>setNotice('')} aria-label="Dismiss notification"><X size={14}/></button></div>}
  </div>;
}

function PageHeading({id,title,description}){
  return <div className="page-heading"><div><h1 id={id} tabIndex={id?-1:undefined}>{title}</h1>{description&&<p>{description}</p>}</div></div>;
}

function JourneyNav({step,help,canReview,reviewComplete,stale,canCompare,canFindJobs,onNavigate}){
  const current=STEPS.findIndex(item=>item.id===step);

  return <nav className="step-nav" style={{'--journey-count':STEPS.length}} aria-label="Resume review steps">
    <div className="journey-track" aria-hidden="true">
      <div className="journey-fill" style={{'--journey-progress':current/(STEPS.length-1)}}/>
    </div>
    <ol className="journey-steps">
      {STEPS.map((item,index)=>{
        const reached=[true,canReview,canReview&&reviewComplete,canCompare,canFindJobs][index];
        const complete=[canReview&&!stale,reviewComplete,canCompare,canFindJobs,false][index];
        return <li key={item.id}>
        <Button className="journey-step" aria-current={!help&&current===index?'step':undefined}
          data-passed={index<current} {...(reached&&stepScreen(item.id)?preloadOnIntent(stepScreen(item.id).load):{})} onClick={()=>onNavigate(item.id)} disabled={!reached}>
          <span className="journey-marker" aria-hidden="true">
            {complete?<Check size={14}/>:item.number}
          </span>
          <span className="sr-only">Step {index+1} of {STEPS.length}. </span>
          <span>{item.label}</span>
          {complete&&<span className="sr-only">, reviewed</span>}
        </Button>
      </li>;})}
    </ol>
  </nav>;
}

function Findings({result}){
  const general=result.mode==='general';
  const {anchored,unanchored,missing}=skillEvidence(result);
  const sections=general?result.headings:Object.entries({
    Education:result.document.zones.Education,
    Experience:result.document.zones.WorkExperience_Internships,
    Projects:result.document.zones.EngineeringProjects_Competitions,
    'Technical skills':result.document.zones.TechnicalSkills,
    'Certifications and publications':result.document.zones.Certifications_Publications
  }).filter(([,lines])=>lines.length).map(([name])=>name);
  const issues=(result.layoutProblems??result.issues).filter(issue=>issue.severity!=='info');
  return <>
    {!general&&<ScoreDonut result={result}/>}
    <div className="findings-grid" data-mode={general?'general':'targeted'}>
      <section className="findings-card" data-state="found">
        <h2>Found in your resume</h2>
        <ReviewKeywords label="Recognized sections" terms={sections} empty="No standard sections detected." shared/>
        <ReviewKeywords label={general?'Shared job description terms':'Role skills with dated evidence'} terms={anchored}
          empty={general?'No shared terms detected.':'No role skills with dated evidence were detected.'} shared/>
      </section>
      {!general&&<section className="findings-card" data-state="evidence">
        <h2>Listed but needs evidence</h2>
        <ReviewKeywords label="Skills without dated examples" terms={unanchored} empty="Every matched skill has dated evidence, or there are no matches."/>
      </section>}
      <section className="findings-card" data-state="missing">
        <h2>{general?'Terms missing from your resume':'Missing from your resume'}</h2>
        <ReviewKeywords label={general?'Only in the job description':'Required role skills'} terms={missing}
          empty="No missing terms detected among the requirements checked."/>
        {!general&&!result.titleMatch&&<p className="finding-note">The target role title was not found near the top.</p>}
      </section>
    </div>
    {(issues.length>0||result.security.counts.high>0)&&<div className="finding-flags">
      <h2>Reading and document findings</h2>
      <ul>
        {issues.map((issue,index)=><li key={index}>{issue.message}</li>)}
        {result.security.counts.high>0&&<li>{result.security.counts.high} high-priority document findings. Open Document checks to inspect them.</li>}
      </ul>
    </div>}
  </>;
}

function GeneralSkillEvidence({result}){
  const bullets=result.security.scoreText.split(/\r?\n/).filter(line=>/^\s*[-•▪●*‣]\s+\S/.test(line));
  return <>
    <div className="view-intro"><h2>Review the evidence in your bullets</h2><p>Check that each skill you list appears in an example of work you did.</p></div>
    <Panel title="Resume bullets"><div className="general-evidence">
      {bullets.length?<ul>{bullets.map((line,index)=><li key={index}>{line.trim().replace(/^[-•▪●*‣]\s+/,'')}</li>)}</ul>:<p>No bulleted lines were found in the extracted text.</p>}
    </div></Panel>
    <section className="general-issues general-keywords">
      <h2>Words in your job description</h2>
      <p>Compare the words used in the role with the words in your resume.</p>
      <div className="keyword-groups">
        <ReviewKeywords label="Also in your resume" terms={result.sharedTerms} empty="No shared terms found in this sample." shared/>
        <ReviewKeywords label="Only in the job description" terms={result.jdOnlyTerms} empty="None found in the first terms checked."/>
      </div>
    </section>
  </>;
}

function ReviewKeywords({label,terms,empty,shared=false}){
  return <div className="keyword-group" data-shared={shared}>
    <h3>{label}</h3>
    {terms.length
      ?<ul className="review-chips">{terms.map(term=><li key={term}>{shared&&<Check size={12} aria-hidden="true"/>}<span>{term}</span></li>)}</ul>
      :<p>{empty}</p>}
  </div>;
}

function ExportActions({result,text,disabled,applicationReviewed}){
  const [downloadNotice,setDownloadNotice]=useState(''),[downloadError,setDownloadError]=useState('');
  function download(kind){
    if(disabled)return;
    try{const file=exportFile(kind,{result,text,applicationReviewed,stale:disabled});requestDownload(file);setDownloadError('');setDownloadNotice(`Check your downloads for ${file.name}.`);}catch(error){setDownloadError(error.message);}
  }
  return <section className="export-section" aria-labelledby="export-heading"><div><h2 id="export-heading">Export your work</h2>{disabled&&<p className="input-caption">Update the review to export your latest draft.</p>}</div><div className="export-actions"><Button kind="primary" disabled={disabled} onClick={()=>download('resume')}><ArrowDownToLine size={15}/> Resume text</Button>{result.mode!=='general'&&<><Button disabled={disabled} onClick={()=>download('audit')}>Audit report <span>.json</span></Button><Button disabled={disabled} onClick={()=>download('profile')}>Candidate profile <span>.json</span></Button><Button disabled={disabled} onClick={()=>window.print()}>Print audit / save PDF</Button></>}</div>{downloadNotice&&!disabled&&<p role="status">{downloadNotice}</p>}{downloadError&&<p role="alert">{downloadError}</p>}</section>;
}
function PrintReport({result,applicationReviewed,stale}){
  if(!result||result.mode==='general')return null;
  return <div className="print-report"><h1>Shortlist diagnostic report</h1><p>{result.contact.FullName} · {result.asOf} · {result.total}/100</p>{stale&&<p><b>Draft changes have not been reviewed. This report describes the previous review.</b></p>}<p>{result.profile.Diagnostics.Assumptions}</p>{!applicationReviewed&&<p>Application answers are example defaults and have not been confirmed by the user.</p>}{result.pillars.map(p=><section key={p.name}><h2>{p.name}: {p.earned}/{p.max}</h2>{p.items.map(item=><p key={item.name}><b>{item.name}: {item.earned}/{item.max}</b> — {item.explanation}</p>)}</section>)}<h2>Document findings</h2>{result.layoutProblems.map((item,index)=><p key={index}>{item.message}</p>)}<h2>Application rules</h2>{result.gate.fails.map(f=><p key={f.id}>{f.field}: {f.reason}</p>)}</div>;
}

const site=<SiteNavigation><App/></SiteNavigation>;
createRoot(document.getElementById('root')).render(<ErrorBoundary>
  <WorkspaceOpening>{site}</WorkspaceOpening>
</ErrorBoundary>);
