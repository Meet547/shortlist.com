import React,{useEffect,useState} from 'react';
import {Bookmark,Trash2} from 'lucide-react';
import {TesselButton} from './components/ui/tessel-button';
import {billingEnabled,proRequest} from './account-auth.js';
import {SiteLink} from './site-navigation.jsx';

export function SaveReview({result,stale,session}){
  const [save,setSave]=useState(null);
  const userId=session?.user.id;
  const state=save?.result===result&&save?.userId===userId?save:null;
  if(!billingEnabled)return null;

  async function saveReview(){
    const id=state?.id??crypto.randomUUID();
    const request={id,result,userId};
    const summary=result.mode==='general'
      ?{mode:'general',checks:result.issues.length}
      :{mode:'targeted',score:result.total,matched:result.anchoredMatched.length,checks:result.checklist.filter(item=>!item.pass).length};
    setSave({...request,pending:true});
    try{
      await proRequest('save',{id,summary});
      setSave({...request,saved:true});
    }catch(error){
      setSave({...request,error:error.message});
    }
  }

  return <section className="history-save" aria-labelledby="save-review-title">
    <header><Bookmark size={17} aria-hidden="true"/><h2 id="save-review-title">Save to review history</h2></header>
    <p>Pro saves the review’s scores and counts to your account. Your resume text and file stay in this tab.</p>
    {session?<><TesselButton disabled={stale||state?.pending||state?.saved} onClick={saveReview}>
      {state?.pending?'Saving…':state?.saved?'Review saved':'Save review summary'}
    </TesselButton> <SiteLink className="secondary-link" href="/history">Open history</SiteLink></>:
      <SiteLink component={TesselButton} href="/pricing">Explore Pro</SiteLink>}
    {stale&&<p>Update your review before saving it.</p>}
    {state?.saved&&<p role="status">Saved to your review history.</p>}
    {state?.error&&<p role="alert" className="account-message account-error">{state.error}</p>}
  </section>;
}

const date=new Intl.DateTimeFormat('en',{dateStyle:'medium',timeStyle:'short'});
const reviewDate=review=>date.format(new Date(review.created_at));
const reviewType=review=>review.summary.mode==='general'?'General review':'Targeted review';

export function ReviewHistory({account}){
  const userId=account.session?.user.id;
  const [state,setState]=useState({loading:true,pro:false,reviews:[],error:''});
  const [selected,setSelected]=useState([]);
  const [deleting,setDeleting]=useState('');
  const [deleteError,setDeleteError]=useState('');
  const [reload,setReload]=useState(0);

  useEffect(()=>{
    if(!userId||!billingEnabled)return;
    let active=true;
    setState({loading:true,pro:false,reviews:[],error:''});
    setSelected([]);
    proRequest('list').then(data=>{
      if(active)setState({loading:false,error:'',...data});
    }).catch(error=>{
      if(active)setState({loading:false,pro:false,reviews:[],error:error.message});
    });
    return ()=>{active=false;};
  },[userId,reload]);

  const compared=state.reviews.filter(review=>selected.includes(review.id));
  async function remove(id){
    setDeleting(id);
    setDeleteError('');
    try{
      await proRequest('delete',{id});
      setState(current=>({...current,reviews:current.reviews.filter(review=>review.id!==id)}));
      setSelected(current=>current.filter(selectedId=>selectedId!==id));
    }catch(error){
      setDeleteError(error.message);
    }finally{setDeleting('');}
  }

  return <main className="product-page history-page product-enter">
    <h1 tabIndex={-1} data-route-heading>Review history</h1>
    <p className="history-intro">Compare two saved summaries to see how your review results changed.</p>
    {!billingEnabled?<p role="status">Review history is currently unavailable.</p>:
      !account.ready?<p role="status">Checking your session…</p>:
      !userId?<SiteLink component={TesselButton} href="/login">Log in</SiteLink>:
      state.loading?<p role="status">Loading reviews…</p>:
      state.error?<><p role="alert">{state.error}</p><TesselButton onClick={()=>setReload(value=>value+1)}>Retry</TesselButton></>:
      <>
        {!state.pro&&<p>Pro unlocks saving and comparison. <SiteLink href="/pricing">See pricing</SiteLink></p>}
        {state.reviews.length===0?<p className="account-message">Saved reviews will appear here. <SiteLink href="/">Open the workspace</SiteLink></p>:
          <ul className="history-list">{state.reviews.map(review=><li key={review.id}>
            <label>
              {state.pro&&<input type="checkbox" checked={selected.includes(review.id)}
                disabled={selected.length===2&&!selected.includes(review.id)}
                onChange={event=>{const checked=event.currentTarget.checked;setSelected(current=>checked?[...current,review.id]:current.filter(id=>id!==review.id));}}/>}
              <span><strong>{reviewType(review)}</strong><small>{reviewDate(review)}</small></span>
            </label>
            <details>
              <summary><Trash2 size={15} aria-hidden="true"/> Delete</summary>
              <button type="button" disabled={Boolean(deleting)} onClick={()=>remove(review.id)}>{deleting===review.id?'Deleting…':'Confirm deletion'}</button>
            </details>
          </li>)}</ul>}
        {deleteError&&<p role="alert">{deleteError}</p>}
        {state.pro&&compared.length===2&&<Comparison reviews={compared}/>}
      </>}
  </main>;
}

function Comparison({reviews}){
  const modesMatch=reviews[0].summary.mode===reviews[1].summary.mode;
  return <section className="history-comparison" aria-labelledby="comparison-title">
    <h2 id="comparison-title">Review comparison</h2>
    {!modesMatch&&<p>General and targeted reviews use different checks.</p>}
    <div className="comparison-grid">{[...reviews].reverse().map(review=><article className="comparison-card" key={review.id}>
      <h3>{reviewType(review)}</h3>
      <p>{reviewDate(review)}</p>
      <dl>
        {review.summary.mode==='targeted'&&<>
          <div><dt>Diagnostic score</dt><dd>{review.summary.score} / 100</dd></div>
          <div><dt>Skills supported by dates</dt><dd>{review.summary.matched}</dd></div>
        </>}
        <div><dt>{review.summary.mode==='general'?'Document issues':'Checks to address'}</dt><dd>{review.summary.checks}</dd></div>
      </dl>
    </article>)}</div>
  </section>;
}
