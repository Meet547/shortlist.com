import React,{useDeferredValue,useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,Download,RefreshCw} from 'lucide-react';
import {rankJobs,prepareJobs} from './job-matching.js';
import {Button} from './ui.jsx';
import {preloadOnIntent} from './lazy-view.jsx';
import {requestDownload} from './exports.js';

const FEED_CACHE_KEY='shortlist-public-job-feed-v1';
const FRESH_FOR=15*60*1000;
let feedCache, rateLimitUntil=0;

function readCache(){
  try{
    const stored=JSON.parse(localStorage.getItem(FEED_CACHE_KEY));
    if(!feedCache&&Array.isArray(stored?.feed?.jobs)&&Number.isFinite(stored.feed.time))feedCache=stored.feed;
    if(Number.isFinite(stored?.rateLimitUntil))rateLimitUntil=Math.max(rateLimitUntil,stored.rateLimitUntil);
  }catch{}
  return feedCache;
}

function saveCache(){
  try{localStorage.setItem(FEED_CACHE_KEY,JSON.stringify({feed:feedCache,rateLimitUntil}));}catch{}
}

function rateLimitDelay(header,now){
  const value=header?.trim();
  const delay=/^\d+$/.test(value??'')?Number(value)*1000:Date.parse(value??'')-now;
  return Math.max(1000,Number.isFinite(delay)&&delay>=0?delay:60000);
}

export function JobView({resume}) {
  const [feed,setFeed]=useState(readCache),[attempt,retry]=useState(0),[error,setError]=useState('');
  const [retryAt,setRetryAt]=useState(()=>Math.max(0,rateLimitUntil));
  const [loading,setLoading]=useState(false),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
  const [location,setLocation]=useState(''),[remote,setRemote]=useState(false);
  const limited=retryAt>Date.now();
  useEffect(()=>{
    if(!retryAt)return;
    const timer=setTimeout(()=>setRetryAt(0),Math.min(2147483647,Math.max(0,retryAt-Date.now())));
    return ()=>clearTimeout(timer);
  },[retryAt]);
  useEffect(()=>{
    readCache();
    if(rateLimitUntil>Date.now()){setRetryAt(rateLimitUntil);return;}
    if (!attempt && feedCache && Date.now()-feedCache.time<FRESH_FOR) return;
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),25000);
    setLoading(true);setError('');
    (async()=>{
      const endpoint='https://www.arbeitnow.com/api/job-board-api';
      const rows=[];
      let partial=false;
      for(let page=1;page<=3;page++){
        try{
          const response=await fetch(page===1?endpoint:endpoint+'?page='+page,{signal:controller.signal,referrerPolicy:'no-referrer'});
          if(response.status===429){
            const now=Date.now();
            rateLimitUntil=now+rateLimitDelay(response.headers.get('retry-after'),now);
            saveCache();setRetryAt(rateLimitUntil);
          }
          if(!response.ok) throw new Error();
          const {data,links}=await response.json();
          if(!Array.isArray(data)) throw new Error();
          rows.push(...data);
          if(!data.length || !links?.next) break;
        }catch(error){
          if(!active || !rows.length) throw error;
          partial=true;
          break;
        }
      }
      if(!active) return;
      const next={jobs:prepareJobs(rows),time:Date.now(),partial};
      if(!partial||!feedCache||feedCache.partial)feedCache=next;
      saveCache();setFeed(feedCache);
      if(partial&&feedCache!==next)setError('Some pages couldn’t refresh. Showing cached listings.');
    })().catch(()=>{if(active)setError('Couldn’t load jobs. Try refreshing.');})
      .finally(()=>{clearTimeout(timeout);if(active)setLoading(false);});
    return ()=>{active=false;controller.abort();clearTimeout(timeout);};
  },[attempt]);
  const deferredLocation=useDeferredValue(location);
  const jobs=useMemo(()=>rankJobs(feed?.jobs || [],resume,deferredLocation,remote),[feed,resume,deferredLocation,remote]);
  async function download(){
    const latestJobs=location===deferredLocation?jobs:rankJobs(feed?.jobs || [],resume,location,remote);
    if(!latestJobs.length)return;
    setExporting(true);setExportError('');
    try{const {jobWorkbook}=await import('./job-workbook.js');requestDownload(jobWorkbook(latestJobs));}catch{setExportError('Excel export failed. Please try again.');}
    finally{setExporting(false);}
  }
  return <section className="jobs-panel">
    <div className="jobs-tools"><label>Location<input placeholder="All locations" value={location} onChange={e=>setLocation(e.target.value)}/></label>
      <label className="remote-filter"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/>Remote only</label>
      <Button disabled={loading||limited} onClick={()=>retry(n=>n+1)}><RefreshCw size={14}/> Refresh</Button>
      <Button kind="primary" disabled={!jobs.length || exporting} onClick={download} {...preloadOnIntent(()=>import('./job-workbook.js'))}><Download size={14}/>{exporting?'Exporting…':'Export Excel'}</Button></div>
    {limited?<p role="alert">Arbeitnow is rate limiting requests. Try again after {new Date(retryAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})}.</p>:error&&<p role="alert">{error}</p>}
    {exportError&&<p role="alert">{exportError}</p>}
    <p role="status">{loading?'Reading live listings…':feed?`${jobs.length} matches from ${feed.jobs.length} listings · Retrieved ${new Date(feed.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}`:''}</p>
    {feed?.partial&&<p>Some listings couldn’t load.</p>}
    {feed&&<p className="job-method">Ranking uses the number and share of listed skills that match your resume.</p>}
    <p className="job-method">Listings provided by <a href="https://www.arbeitnow.com/" target="_blank" rel="noreferrer">Arbeitnow</a>.</p>
    {feed&&!jobs.length&&<p>No jobs match your skills and filters.</p>}
    {jobs.map((job,i)=><article className="job-row" key={job.url}><span className="job-rank">{String(i+1).padStart(2,'0')}</span><div><h2><a href={job.url} target="_blank" rel="noreferrer">{job.title} <ArrowUpRight size={16}/></a></h2><p>{job.company} · {job.location}{job.remote?' · Remote':''}</p>
      <strong>{job.matched.length}/{job.skills.length} recognized skills match</strong><p>{job.matched.join(' · ')}</p>
      {job.missing.length>0&&<p>Other listed skills · {job.missing.join(', ')}</p>}</div></article>)}
  </section>;
}
