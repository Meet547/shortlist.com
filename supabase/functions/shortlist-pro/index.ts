import {createClient} from 'npm:@supabase/supabase-js@2.120.1';

const siteOrigin=Deno.env.get('SHORTLIST_SITE_ORIGIN') ?? '';
const origins=new Set([siteOrigin,...(Deno.env.get('SHORTLIST_PREVIEW_ORIGINS') ?? '').split(',').map(origin=>origin.trim()).filter(Boolean)]);
const stripeKey=Deno.env.get('STRIPE_SECRET_KEY');
const priceId=Deno.env.get('STRIPE_PRO_PRICE_ID');
const stripeVersion='2025-09-30.clover';
const blockingStatuses=new Set(['active','trialing','past_due','unpaid','incomplete','paused']);
const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{
  auth:{persistSession:false,autoRefreshToken:false}
});

type Billing={user_id:string;customer_id:string;checkout_attempt:string;checkout_session:string|null};
type Subscription={status:string;items:{data:{price:{id:string}}[]}};
type Checkout={id:string;status:string;url:string|null;subscription:string|null};
class ExistingSubscription extends Error {}

async function stripe<T>(path:string,params?:Record<string,string>,idempotencyKey?:string):Promise<T>{
  const headers=new Headers({Authorization:`Bearer ${stripeKey}`,'Stripe-Version':stripeVersion});
  if(idempotencyKey)headers.set('Idempotency-Key',idempotencyKey);
  const response=await fetch(`https://api.stripe.com/v1/${path}`,{
    method:params?'POST':'GET',headers,
    body:params?new URLSearchParams(params):undefined,
    signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw new Error(`Stripe returned ${response.status}`);
  return response.json();
}

async function billingFor(userId:string):Promise<Billing|null>{
  const {data,error}=await admin.from('shortlist_billing').select('*').eq('user_id',userId).maybeSingle();
  if(error)throw error;
  return data;
}

async function checkout(row:Billing,returnOrigin:string){
  if(row.checkout_session){
    const session=await stripe<Checkout>(`checkout/sessions/${row.checkout_session}`);
    if(session.status==='open'&&session.url)return session.url;
    if(session.status==='complete'&&session.subscription){
      const subscription=await stripe<Subscription>(`subscriptions/${session.subscription}`);
      if(blockingStatuses.has(subscription.status))throw new ExistingSubscription();
    }
    const {data,error}=await admin.from('shortlist_billing')
      .update({checkout_attempt:crypto.randomUUID(),checkout_session:null})
      .eq('user_id',row.user_id).eq('checkout_attempt',row.checkout_attempt)
      .select().maybeSingle();
    if(error)throw error;
    if(!data)throw new Error('Checkout changed concurrently');
    row=data;
  }

  const price=await stripe<{active:boolean;currency:string;unit_amount:number;recurring:{interval:string;interval_count:number}|null}>(`prices/${priceId}`);
  if(!price.active||price.currency!=='usd'||price.unit_amount!==900||price.recurring?.interval!=='month'||price.recurring.interval_count!==1){
    throw new Error('Stripe price differs from the advertised plan');
  }
  const session=await stripe<Checkout>('checkout/sessions',{
    mode:'subscription',customer:row.customer_id,'line_items[0][price]':priceId!,
    'line_items[0][quantity]':'1','payment_method_types[0]':'card',
    success_url:`${returnOrigin}/account?checkout=complete`,
    cancel_url:`${returnOrigin}/pricing?checkout=canceled`
  },`shortlist-checkout-${row.checkout_attempt}`);
  const {error}=await admin.from('shortlist_billing').update({checkout_session:session.id})
    .eq('user_id',row.user_id).eq('checkout_attempt',row.checkout_attempt);
  if(error)throw error;
  if(!session.url)throw new Error('Stripe Checkout URL missing');
  return session.url;
}

function reviewSummary(input:Record<string,unknown>){
  const {mode,score,matched,checks}=input;
  const validCount=(value:unknown):value is number=>typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=10000;
  if(mode!=='general'&&mode!=='targeted')return null;
  if(!validCount(checks))return null;
  if(mode==='general')return {mode,score:null,matched:null,checks};
  if(typeof score!=='number'||!Number.isFinite(score)||score<0||score>100||!validCount(matched))return null;
  return {mode,score,matched,checks};
}

Deno.serve(async req=>{
  const origin=req.headers.get('origin');
  const headers=new Headers({
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Cache-Control':'no-store',Vary:'Origin'
  });
  if(origin&&origins.has(origin))headers.set('Access-Control-Allow-Origin',origin);
  const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
  if(origin&&!origins.has(origin))return reply({error:'Origin not allowed'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply({error:'Method not allowed'},405);
  const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return reply({error:'Sign in required'},401);
  const {data:{user},error:authError}=await admin.auth.getUser(token);
  if(authError||!user)return reply({error:'Sign in required'},401);
  const input=await req.json().catch(()=>null);
  if(!input||typeof input!=='object')return reply({error:'Invalid request'},400);
  const {action}=input;
  if(!['status','checkout','portal','list','save','delete'].includes(action))return reply({error:'Invalid action'},400);
  const idIsValid=typeof input.id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.id);

  try{
    // Deletion stays available to the owner after a subscription ends.
    if(action==='delete'){
      if(!idIsValid)return reply({error:'Invalid review'},400);
      const {error}=await admin.from('shortlist_reviews').delete().eq('user_id',user.id).eq('id',input.id);
      if(error)throw error;
      return reply({deleted:true});
    }
    if(!stripeKey||!priceId||!siteOrigin)return reply({error:'Billing unavailable'},503);
    let row=await billingFor(user.id);
    const subscriptions=row?(await stripe<{data:Subscription[]}>(`subscriptions?customer=${row.customer_id}&status=all&limit=100`)).data:[];
    const currentPlan=subscriptions.filter(subscription=>subscription.items.data.some(item=>item.price.id===priceId));
    const pro=currentPlan.some(subscription=>['active','trialing'].includes(subscription.status));
    const manage=currentPlan.some(subscription=>blockingStatuses.has(subscription.status));
    if(action==='status')return reply({pro,manage});
    if(action==='portal'){
      if(!row)return reply({error:'No billing account'},404);
      const {url}=await stripe<{url:string}>('billing_portal/sessions',{
        customer:row.customer_id,return_url:`${origin??siteOrigin}/account`
      });
      return reply({url});
    }
    if(action==='checkout'){
      if(manage)return reply({error:'Manage your existing subscription first'},409);
      if(!user.email_confirmed_at)return reply({error:'Confirm your email first'},403);
      if(!row){
        const customer=await stripe<{id:string}>('customers',{
          email:user.email??'','metadata[supabase_user_id]':user.id
        },`shortlist-customer-${user.id}`);
        const {error}=await admin.from('shortlist_billing').upsert({user_id:user.id,customer_id:customer.id},{
          onConflict:'user_id',ignoreDuplicates:true
        });
        if(error)throw error;
        row=await billingFor(user.id);
      }
      if(!row)throw new Error('Could not persist billing customer');
      return reply({url:await checkout(row,origin??siteOrigin)});
    }
    if(action==='list'){
      const {data,error}=await admin.from('shortlist_reviews').select('id,created_at,summary')
        .eq('user_id',user.id).order('created_at',{ascending:false}).limit(100);
      if(error)throw error;
      return reply({reviews:data,pro});
    }
    if(!pro)return reply({error:'Shortlist Pro required'},403);
    const summary=input.summary&&reviewSummary(input.summary);
    if(!idIsValid||!summary)return reply({error:'Invalid review'},400);
    const {error}=await admin.rpc('shortlist_save_review',{owner:user.id,review_id:input.id,review_summary:summary});
    if(error?.code==='P0001')return reply({error:'Review history is full'},409);
    if(error)throw error;
    return reply({saved:true});
  }catch(error){
    if(error instanceof ExistingSubscription)return reply({error:'Manage your existing subscription first'},409);
    console.error('Shortlist Pro request failed',action,error instanceof Error?error.message:'Database error');
    return reply({error:'Unable to complete the request'},502);
  }
});
