import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Eye,EyeOff,LockKeyhole} from 'lucide-react';
import {ColorRibbons} from './color-ribbons.jsx';
import {TesselButton} from './components/ui/tessel-button';
import {authConfigured,getAuth,authMessage,billingEnabled,openBilling,proRequest,readAccountLink} from './account-auth.js';
import {SiteLink,useSiteNavigation} from './site-navigation.jsx';
import {LazyView} from './lazy-view.jsx';
import {history} from './lazy-screens.js';
import './site-pages.css';

export function ProductPages({account}){
  const {path}=useSiteNavigation();
  if(path==='/account')return <Account account={account}/>;
  if(path==='/history')return <LazyView view={history} key={account.session?.user.id??'guest'} account={account}/>;
  if(path==='/auth/confirm'||path==='/reset-password')return <EmailLink key={path} recovery={path==='/reset-password'}/>;
  if(['/login','/signup','/forgot-password'].includes(path))return <AuthForm key={path} account={account} mode={path.slice(1)}/>;
  return <AccountLayout title="Page not found" description="We couldn’t find that Shortlist page.">
    <SiteLink component={TesselButton} href="/">Open workspace</SiteLink>
  </AccountLayout>;
}

function AccountLayout({title,description,children}){
  return <main className="product-page account-page">
    <div className="account-frame product-enter">
      <aside className="account-art">
        <ColorRibbons/>
        <p><LockKeyhole size={16} aria-hidden="true"/> Your working draft is stored in this browser tab.</p>
      </aside>
      <section className="account-panel">
        <header>
          <h1 tabIndex={-1} data-route-heading>{title}</h1>
          {description&&<p>{description}</p>}
        </header>
        {children}
        <SiteLink className="account-back" href="/"><ArrowLeft size={15} aria-hidden="true"/> Back to workspace</SiteLink>
      </section>
    </div>
  </main>;
}

const forms={
  login:{title:'Log in to Shortlist',description:'Enter your email address and password.',action:'Log in'},
  signup:{title:'Create your account',description:'Set up your free Shortlist account.',action:'Create account'},
  'forgot-password':{title:'Reset your password',description:'We’ll email you a link to choose a new password.',action:'Send reset link'},
  reset:{title:'Choose a new password',description:'Use at least 12 characters.',action:'Update password'}
};

function AuthForm({account,mode}){
  const {navigate}=useSiteNavigation();
  const [passwordVisible,setPasswordVisible]=useState(false);
  const [submission,setSubmission]=useState({pending:false,error:'',success:''});
  const [confirmationEmail,setConfirmationEmail]=useState('');
  const [resendMessage,setResendMessage]=useState('');
  const resendPending=useRef(false);
  const inFlight=useRef(false);
  const active=useRef(true);
  const {title,description,action}=forms[mode];
  const recovery=mode==='reset';
  const signup=mode==='signup';
  const login=mode==='login';
  const forgot=mode==='forgot-password';
  const callback=`${window.location.origin}/auth/confirm`;

  useEffect(()=>()=>{
    active.current=false;
  },[]);

  useEffect(()=>{
    if(account?.session&&!recovery)navigate('/account',{replace:true});
  },[account?.session,recovery,navigate]);

  async function submit(event){
    event.preventDefault();
    if(!authConfigured||inFlight.current)return;
    inFlight.current=true;
    setSubmission({pending:true,error:'',success:''});
    const fields=new FormData(event.currentTarget);
    const email=String(fields.get('email')??'').trim();
    const password=String(fields.get('password')??'');
    try{
      if(recovery){
        const {error}=await (await getAuth()).updateUser({password});
        if(error)throw error;
        if(active.current)navigate('/account',{replace:true});
        return;
      }
      if(forgot){
        const {error}=await (await getAuth()).resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/reset-password`});
        if(error)throw error;
        if(active.current)setSubmission({pending:false,error:'',success:'If there’s an account with that email, a reset link is on its way.'});
        return;
      }
      const {data,error}=signup
        ?await (await getAuth()).signUp({email,password,options:{emailRedirectTo:callback}})
        :await (await getAuth()).signInWithPassword({email,password});
      if(error&&!(signup&&error.code==='user_already_exists'))throw error;
      if(!active.current)return;
      if(data?.session)navigate('/account',{replace:true});
      else {
        setConfirmationEmail(email);
        setSubmission({pending:false,error:'',success:'Check your email for a confirmation link. If you already have an account, you can log in.'});
      }
    }catch(error){
      if(active.current)setSubmission({pending:false,error:authMessage(error),success:''});
    }finally{
      inFlight.current=false;
    }
  }

  async function resend(){
    if(resendPending.current)return;
    resendPending.current=true;
    setResendMessage('Sending…');
    try{
      const {error}=await (await getAuth()).resend({type:'signup',email:confirmationEmail,options:{emailRedirectTo:callback}});
      if(error)throw error;
      setResendMessage('If the account still needs confirmation, another link is on its way.');
    }catch(error){
      setResendMessage(authMessage(error));
    }finally{
      resendPending.current=false;
    }
  }

  return <AccountLayout title={title} description={description}>
    {!authConfigured&&<p className="account-message" role="status">Accounts are currently unavailable. You can use the workspace as a guest.</p>}
    {submission.success?<><p className="account-message" role="status">{submission.success}</p>
      {confirmationEmail&&<><TesselButton disabled={resendMessage==='Sending…'} onClick={resend}>Resend confirmation</TesselButton>
        {resendMessage&&<p className="account-switch" role="status">{resendMessage}</p>}</>}
    </>:
      <form className="account-form" onSubmit={submit}>
        <fieldset disabled={!authConfigured||submission.pending||account?.ready===false}>
          {!recovery&&<label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
          {!forgot&&<div className="password-control"><label htmlFor="account-password">Password</label>
            <span className="password-field">
              <input id="account-password" name="password" type={passwordVisible?'text':'password'} autoComplete={login?'current-password':'new-password'} required minLength={login?undefined:12}/>
              <button type="button" aria-label={passwordVisible?'Hide password':'Show password'} onClick={()=>setPasswordVisible(value=>!value)}>
                {passwordVisible?<EyeOff size={18} aria-hidden="true"/>:<Eye size={18} aria-hidden="true"/>}
              </button>
            </span>
            {signup&&<span className="password-hint">Use at least 12 characters.</span>}
          </div>}
          {login&&<SiteLink className="forgot-link" href="/forgot-password">Forgot password?</SiteLink>}
          {submission.error&&<p className="account-message account-error" role="alert">{submission.error}</p>}
          <TesselButton type="submit">{submission.pending?'Please wait…':action}</TesselButton>
        </fieldset>
      </form>}
    {!recovery&&<p className="account-switch">{login?'New to Shortlist? ':signup?'Already have an account? ':''}
      <SiteLink href={login?'/signup':'/login'}>{login?'Create an account':'Log in'}</SiteLink>
    </p>}
  </AccountLayout>;
}

function EmailLink({recovery}){
  const {navigate}=useSiteNavigation();
  const [state,setState]=useState('pending');
  useEffect(()=>{
    let active=true;
    if(!authConfigured){setState('invalid');return;}
    readAccountLink().then(({data,error})=>{
      if(!active)return;
      if(error||!data?.session){setState('invalid');return;}
      if(recovery)setState('ready');
      else navigate('/account',{replace:true});
    }).catch(()=>{if(active)setState('invalid');});
    return ()=>{active=false;};
  },[recovery,navigate]);

  if(state==='ready')return <AuthForm mode="reset"/>;
  if(state==='invalid')return <AccountLayout title="This link is unavailable"
    description={recovery?'Request a new password reset link and try again.':'The link may have expired or already been used. Log in or try signing up again.'}>
    <SiteLink component={TesselButton} href={recovery?'/forgot-password':'/login'}>{recovery?'Request another link':'Go to login'}</SiteLink>
  </AccountLayout>;
  return <AccountLayout title={recovery?'Checking your reset link':'Confirming your email'}>
    <p role="status">Please wait…</p>
  </AccountLayout>;
}

function Account({account}){
  const {navigate}=useSiteNavigation();
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  async function signOut(){
    setPending(true);
    try{
      const {error}=await (await getAuth()).signOut({scope:'local'});
      if(error)throw error;
      navigate('/login',{replace:true});
    }catch(error){
      setError(authMessage(error));
      setPending(false);
    }
  }

  if(!account.ready)return <AccountLayout title="Your account"><p role="status">Checking your session…</p></AccountLayout>;
  if(!account.session)return <AccountLayout title="Your account" description="Log in to see your Shortlist account.">
    <SiteLink component={TesselButton} href="/login">Log in</SiteLink>
  </AccountLayout>;
  return <AccountLayout title="Your account" description="Manage your Shortlist session.">
    <dl className="account-details"><div><dt>Email</dt><dd>{account.session.user.email}</dd></div></dl>
    <AccountBilling key={account.session.user.id}/>
    {error&&<p role="alert" className="account-message account-error">{error}</p>}
    <TesselButton disabled={pending} onClick={signOut}>{pending?'Signing out…':'Sign out'}</TesselButton>
  </AccountLayout>;
}

function AccountBilling(){
  const [status,setStatus]=useState(null);
  const [failure,setFailure]=useState('');
  const [pending,setPending]=useState(false);
  const [reload,setReload]=useState(0);
  const fromCheckout=new URLSearchParams(window.location.search).get('checkout')==='complete';

  useEffect(()=>{
    if(!billingEnabled)return;
    let active=true;
    proRequest('status').then(data=>{if(active)setStatus(data);}).catch(error=>{if(active)setFailure(error.message);});
    return ()=>{active=false;};
  },[reload]);

  async function billingAction(){
    setFailure('');
    setPending(true);
    try{
      await openBilling(status.manage?'portal':'checkout');
    }catch(error){
      setFailure(error.message);
      setPending(false);
    }
  }

  return <section className="account-billing" aria-label="Subscription">
    {!billingEnabled?<p>Plan: Free</p>:<>
      {status&&<p>Plan: <strong>{status.pro?'Pro':status.manage?'Payment needs attention':'Free'}</strong></p>}
      {fromCheckout&&!status?.pro&&<p role="status">Checking your subscription after Stripe Checkout.</p>}
      {!status&&!failure&&!fromCheckout&&<p role="status">Checking your plan…</p>}
      {failure&&<p className="account-message account-error" role="alert">{failure}</p>}
      {status&&(!fromCheckout||status.pro||status.manage)&&<TesselButton disabled={pending} onClick={billingAction}>
        {pending?'Opening Stripe…':status.manage?'Manage subscription':'Upgrade to Pro · $9/month'}
      </TesselButton>}
      {((!status&&failure)||(fromCheckout&&status&&!status.pro&&!status.manage))&&
        <button className="billing-retry" onClick={()=>{setFailure('');setStatus(null);setReload(value=>value+1);}}>Check subscription again</button>}
      <SiteLink className="secondary-link" href="/history">Review history <ArrowUpRight size={15} aria-hidden="true"/></SiteLink>
    </>}
  </section>;
}
