import React,{useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,Download,RefreshCw} from 'lucide-react';
import {rankJobs,prepareJobs,jobWorkbook} from './job-matching.js';
import {Button} from './ui.jsx';
import {requestDownload} from './exports.js';

let feedCache;
export function JobView({resume}) {
  const [feed,setFeed]=useState(feedCache),[attempt,retry]=useState(0),[error,setError]=useState('');
  const [loading,setLoading]=useState(false),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
  const [location,setLocation]=useState(''),[remote,setRemote]=useState(false);
  useEffect(()=>{
    if (!attempt && feedCache && Date.now()-feedCache.time<900000) return;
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
      if(active){feedCache=next;setFeed(next);}
    })().catch(()=>{if(active)setError('Couldn’t load jobs. Try refreshing.');})
      .finally(()=>{clearTimeout(timeout);if(active)setLoading(false);});
    return ()=>{active=false;controller.abort();clearTimeout(timeout);};
  },[attempt]);
  const jobs=useMemo(()=>rankJobs(feed?.jobs || [],resume,location,remote),[feed,resume,location,remote]);
  async function download(){
    setExporting(true);setExportError('');
    try{requestDownload(await jobWorkbook(jobs));}catch{setExportError('Excel export failed. Please try again.');}
    finally{setExporting(false);}
  }
  return <section className="jobs-panel">
    <div className="jobs-tools"><label>Location<input placeholder="All locations" value={location} onChange={e=>setLocation(e.target.value)}/></label>
      <label className="remote-filter"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/>Remote only</label>
      <Button disabled={loading} onClick={()=>retry(n=>n+1)}><RefreshCw size={14}/> Refresh</Button>
      <Button kind="primary" disabled={!jobs.length || exporting} onClick={download}><Download size={14}/>{exporting?'Exporting…':'Export Excel'}</Button></div>
    {error&&<p role="alert">{error}</p>}{exportError&&<p role="alert">{exportError}</p>}
    <p role="status">{loading?'Reading live listings…':feed?`${jobs.length} matches from ${feed.jobs.length} listings · Retrieved ${new Date(feed.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}`:''}</p>
    {feed?.partial&&<p>Some listings couldn’t load.</p>}
    {feed&&<p className="job-method">Ranking uses the number and share of listed skills that match your resume.</p>}
    {feed&&!jobs.length&&<p>No jobs match your skills and filters.</p>}
    {jobs.map((job,i)=><article className="job-row" key={job.url}><span className="job-rank">{String(i+1).padStart(2,'0')}</span><div><h2><a href={job.url} target="_blank" rel="noreferrer">{job.title} <ArrowUpRight size={16}/></a></h2><p>{job.company} · {job.location}{job.remote?' · Remote':''}</p>
      <strong>{job.matched.length}/{job.skills.length} recognized skills match</strong><p>{job.matched.join(' · ')}</p>
      {job.missing.length>0&&<p>Other listed skills · {job.missing.join(', ')}</p>}</div></article>)}
  </section>;
}
