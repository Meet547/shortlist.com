import {useEffect,useState} from 'react';

const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const authConfigured=Boolean(url&&key);
export const billingEnabled=authConfigured&&import.meta.env.VITE_SHORTLIST_BILLING==='true';

let clientPromise;
const sessionKey=url?`sb-${new URL(url).hostname.split('.')[0]}-auth-token`:null;
function loadClient(){
  return clientPromise??=import('@supabase/supabase-js').then(({createClient})=>createClient(url,key,{
    auth:{flowType:'pkce',detectSessionInUrl:false}
  }));
}

export async function getAuth(){return (await loadClient()).auth;}

function hasStoredSession(){
  if(!authConfigured)return false;
  try{return Boolean(localStorage.getItem(sessionKey));}
  catch{return false;}
}

export async function proRequest(action,fields={}){
  if(!billingEnabled)throw new Error('Pro is currently unavailable.');
  const client=await loadClient();
  const {data,error}=await client.functions.invoke('shortlist-pro',{body:{...fields,action}});
  if(!error)return data;
  const status=error.context?.status;
  if(status===401)throw new Error('Log in again and retry.');
  if(status===403)throw new Error('This action requires an eligible account or an active Pro subscription.');
  if(status===409&&action==='save')throw new Error('Review history is full. Delete an older review and try again.');
  if(status===409&&action==='checkout')throw new Error('Manage your existing subscription in Account.');
  throw new Error('Shortlist couldn’t complete that request. Please try again.');
}

export async function openBilling(action){
  const {url}=await proRequest(action);
  const target=new URL(url);
  const host=action==='checkout'?'checkout.stripe.com':'billing.stripe.com';
  if(target.protocol!=='https:'||target.host!==host)throw new Error('The Stripe link was unavailable.');
  window.location.assign(target.href);
}

export function useAccount(path){
  const [storedSession]=useState(hasStoredSession);
  const needed=authConfigured&&(storedSession||['/login','/signup','/forgot-password','/reset-password','/auth/confirm','/account','/history'].includes(path));
  const [started,setStarted]=useState(needed);
  const [account,setAccount]=useState({ready:false,session:null});
  useEffect(()=>{if(needed)setStarted(true);},[needed]);
  useEffect(()=>{
    if(!authConfigured||started)return;
    const onStorage=event=>{if(event.key===sessionKey&&event.newValue)setStarted(true);};
    window.addEventListener('storage',onStorage);
    return ()=>window.removeEventListener('storage',onStorage);
  },[started]);
  useEffect(()=>{
    if(!started)return;
    let active=true,subscription;
    getAuth().then(auth=>{
      if(!active)return;
      const {data}=auth.onAuthStateChange((_event,session)=>setAccount({ready:true,session}));
      subscription=data.subscription;
    }).catch(()=>{if(active)setAccount({ready:true,session:null});});
    return ()=>{active=false;subscription?.unsubscribe();};
  },[started]);
  return needed||started?account:{ready:true,session:null};
}

export function authMessage(error){
  switch(error.code){
    case 'invalid_credentials':return 'Check your email and password and try again.';
    case 'email_not_confirmed':return 'Confirm your email before logging in.';
    case 'weak_password':return 'Choose a stronger password and try again.';
    case 'same_password':return 'Choose a password different from your current one.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':return 'Too many attempts. Wait a moment and try again.';
    default:return 'We couldn’t complete that request. Please try again.';
  }
}

export async function readAccountLink(){
  const url=new URL(window.location.href);
  const token=new URLSearchParams(url.hash.slice(1)).get('token_hash');
  const code=url.searchParams.get('code');
  const isRecovery=url.pathname.replace(/\/$/,'')==='/reset-password';
  window.history.replaceState(window.history.state,'',url.pathname);
  const auth=await getAuth();

  if(token){
    return auth.verifyOtp({token_hash:token,type:isRecovery?'recovery':'email'});
  }
  if(code)return auth.exchangeCodeForSession(code);
  return {error:new Error('Missing confirmation link')};
}
