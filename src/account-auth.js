import {createClient} from '@supabase/supabase-js';
import {useEffect,useState} from 'react';

const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client=url&&key?createClient(url,key,{
  auth:{flowType:'pkce',detectSessionInUrl:false}
}):null;
export const auth=client?.auth??null;
export const billingEnabled=Boolean(client&&import.meta.env.VITE_SHORTLIST_BILLING==='true');

export async function proRequest(action,fields={}){
  if(!billingEnabled)throw new Error('Pro is currently unavailable.');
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

export function useAccount(){
  const [account,setAccount]=useState({ready:!auth,session:null});
  useEffect(()=>{
    if(!auth)return;
    const {data:{subscription}}=auth.onAuthStateChange((_event,session)=>setAccount({ready:true,session}));
    return ()=>subscription.unsubscribe();
  },[]);
  return account;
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
  window.history.replaceState(null,'',url.pathname);

  if(token){
    return auth.verifyOtp({token_hash:token,type:isRecovery?'recovery':'email'});
  }
  if(code)return auth.exchangeCodeForSession(code);
  return {error:new Error('Missing confirmation link')};
}
