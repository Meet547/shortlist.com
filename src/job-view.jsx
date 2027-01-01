import React,{useDeferredValue,useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,Download,RefreshCw} from 'lucide-react';
import {rankJobs,prepareJobs} from './job-matching.js';
import {jobCareer} from './job-careers.js';
import {Button} from './ui.jsx';
import {Progress} from './components/core/progress.jsx';
import {preloadOnIntent} from './lazy-view.jsx';
import {requestDownload} from './exports.js';

const FEED_CACHE_KEY='shortlist-india-job-feed-v2-';
const FRESH_FOR=15*60*1000;
const feedCache=new Map();

function readCache(area){
  if(feedCache.has(area))return feedCache.get(area);
  try{
    const stored=JSON.parse(localStorage.getItem(FEED_CACHE_KEY+area));
    if(Array.isArray(stored?.jobs)&&Number.isFinite(stored.time)){
      feedCache.set(area,stored);return stored;
    }
  }catch{}
  return null;
}
function saveCache(area,feed){
  feedCache.set(area,feed);
  try{localStorage.setItem(FEED_CACHE_KEY+area,JSON.stringify(feed));}catch{}
}
const dateLabel=seconds=>new Date(seconds*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});

export function JobView({resume,area='general',targetTitle=''}) {
  const career=jobCareer(area);
  const [feed,setFeed]=useState(()=>readCache(career)),[attempt,retry]=useState(0),[error,setError]=useState('');
  const [loading,setLoading]=useState(false),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
  const [location,setLocation]=useState(''),[remote,setRemote]=useState(false),[entryOnly,setEntryOnly]=useState(()=>/\b(?:intern(?:ship)?|fresher|graduate|junior|trainee|entry.level)\b/i.test(targetTitle)||/\b(?:undergraduate|current student)\b/i.test(resume));
  useEffect(()=>{
    const cached=readCache(career);
    setFeed(cached);setError('');
    if(!attempt&&cached&&Date.now()-cached.time<FRESH_FOR)return;
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),30000);
    setLoading(true);
    (async()=>{
      const response=await fetch('/api/jobs?area='+encodeURIComponent(career),{signal:controller.signal,cache:'no-store',referrerPolicy:'no-referrer'});
      if(!response.ok)throw new Error('Job sources unavailable');
      const data=await response.json();
      if(!Array.isArray(data.rows))throw new Error('Invalid job feed');
      if(!active)return;
      const next={jobs:prepareJobs(data.rows),time:Number(data.updatedAt)||Date.now(),partial:Boolean(data.partial)};
      if(next.jobs.length||!cached||!next.partial){saveCache(career,next);setFeed(next);}
      else setError('Some job sources could not refresh. Showing previously retrieved listings.');
    })().catch(()=>{if(active)setError('Couldn’t refresh India job listings. Please try again.');})
      .finally(()=>{clearTimeout(timeout);if(active)setLoading(false);});
    return ()=>{active=false;controller.abort();clearTimeout(timeout);};
  },[attempt,career]);

  const deferredLocation=useDeferredValue(location);
  const filters=useMemo(()=>({area:career,targetTitle,entryOnly}),[career,targetTitle,entryOnly]);
  const jobs=useMemo(()=>rankJobs(feed?.jobs||[],resume,deferredLocation,remote,filters),[feed,resume,deferredLocation,remote,filters]);
  async function download(){
    const latestJobs=location===deferredLocation?jobs:rankJobs(feed?.jobs||[],resume,location,remote,filters);
    if(!latestJobs.length)return;
    setExporting(true);setExportError('');
    try{const {jobWorkbook}=await import('./job-workbook.js');requestDownload(jobWorkbook(latestJobs));}catch{setExportError('Excel export failed. Please try again.');}
    finally{setExporting(false);}
  }

  return <section className="jobs-panel">
    {loading&&<div className="jobs-loading" role="status" aria-live="polite">
      <div className="jobs-loading-heading"><span className="jobs-loading-pulse" aria-hidden="true"/>Finding similar jobs and checking the match…</div>
      <Progress value={null} aria-label="Searching job sources and matching listings" className="jobs-loading-progress"/>
    </div>}
    <div className="jobs-tools"><label>Indian location<input placeholder="All India locations" value={location} onChange={e=>setLocation(e.target.value)}/></label>
      <label className="remote-filter"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/>Remote only</label>
      <label className="remote-filter"><input type="checkbox" checked={entryOnly} onChange={e=>setEntryOnly(e.target.checked)}/>Entry level &amp; internships</label>
      <Button disabled={loading} onClick={()=>retry(n=>n+1)}><RefreshCw size={14}/> Refresh</Button>
      <Button kind="primary" disabled={!jobs.length||exporting} onClick={download} {...preloadOnIntent(()=>import('./job-workbook.js'))}><Download size={14}/>{exporting?'Exporting…':'Export Excel'}</Button></div>
    {error&&<p role="alert">{error}</p>}
    {exportError&&<p role="alert">{exportError}</p>}
    <p role="status">{loading?'Checking current India job sources…':feed?`${jobs.length} matches from ${feed.jobs.length} India-eligible listings · Retrieved ${new Date(feed.time).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}`:''}</p>
    {feed?.partial&&<p>Some job sources couldn’t refresh. Available listings are shown.</p>}
    {feed&&<p className="job-method">Mini ATS is an estimate from recognized skills (60 points), role title (25), and experience level (15). It is not an employer ATS result; check each listing for requirements we cannot score.</p>}
    <p className="job-method">Sources: employer career sites via <a href="https://www.greenhouse.com/" target="_blank" rel="noreferrer">Greenhouse</a> and <a href="https://www.lever.co/" target="_blank" rel="noreferrer">Lever</a>, <a href="https://www.youth4work.com/" target="_blank" rel="noreferrer">Youth4work</a> and <a href="https://himalayas.app/" target="_blank" rel="noreferrer">Himalayas</a>.</p>
    {feed&&!jobs.length&&!loading&&<p>No relevant India listings match the current skills and filters.</p>}
    {jobs.map((job,i)=><article className="job-row" key={job.url}><span className="job-rank">{String(i+1).padStart(2,'0')}</span><div className="job-row-content"><h2><a href={job.url} target="_blank" rel="noreferrer">{job.title} <ArrowUpRight size={16}/></a></h2><p>{job.company} · {job.location}{job.remote&&!job.location.toLowerCase().includes('remote')?' · Remote':''}</p>
      <p className="job-listing-meta">{[job.type,job.experience,job.salary,job.posted?`Posted ${dateLabel(job.posted)}`:job.updated?`Updated ${dateLabel(job.updated)}`:null,job.source].filter(Boolean).join(' · ')}</p>
      <div className="job-mini-ats"><div className="job-mini-ats-heading"><span>Mini ATS estimate</span><strong>{job.miniAts.score}/100</strong></div>
        <Progress value={job.miniAts.score} aria-label={`${job.title} mini ATS estimate`} className="job-mini-ats-progress"/>
        <p>Skills {job.miniAts.breakdown.skills}/60 · Role {job.miniAts.breakdown.role}/25 · Level {job.miniAts.breakdown.level}/15{job.miniAts.limitedEvidence?' · Limited listing detail':''}</p></div>
      <strong>{job.matched.length}/{job.skills.length} recognized skills match</strong><p>{job.matched.join(' · ')}</p>
      {job.missing.length>0&&<p>Other listed skills · {job.missing.join(', ')}</p>}</div></article>)}
  </section>;
}
