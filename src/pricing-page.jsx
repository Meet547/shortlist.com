import React from 'react';
import {ArrowUpRight,Check,FileCheck2,Layers} from 'lucide-react';
import {TesselButton} from './components/ui/tessel-button';
import {billingEnabled} from './account-auth.js';
import {SiteLink} from './site-navigation.jsx';
import './site-pages.css';

const features=['PDF and DOCX resume diagnostics','Role-specific feedback and ATS checks','Resume cleanup, job matching, and exports'];
const questions=[
  ['Do I need an account?','You can review a resume and export your findings as a guest.'],
  ['Where is my resume stored?','Your working draft stays in this browser tab. Creating an account does not sync your resume.'],
  ['Do I need a payment method?','Free requires no payment method. Pro is a monthly subscription billed through Stripe.'],
  ['Can I cancel Pro?','Yes. Manage or cancel your subscription from Account. If you cancel, you keep access until the end of the paid period.']
];

export function Pricing({account:{session}}){
  const checkoutCanceled=new URLSearchParams(window.location.search).get('checkout')==='canceled';
  return <main className="product-page pricing-page">
    <header className="pricing-intro product-enter">
      <h1 tabIndex={-1} data-route-heading>Shortlist pricing</h1>
      <p>Review your resume for free, or track how your results improve with Pro.</p>
    </header>
    {checkoutCanceled&&<p className="account-message" role="status">Checkout was canceled. You can start it again anytime.</p>}
    <section className="plan-frame" aria-label="Compare Free and Pro">
      <div className="plan-overview product-enter">
        <FileCheck2 className="plan-icon" size={21} aria-hidden="true"/>
        <h2 id="free-plan">Free</h2>
        <p className="plan-price">$0</p>
        <p className="plan-note">No credit card required</p>
        <ul className="plan-features">{features.map(feature=><li key={feature}><Check size={17} aria-hidden="true"/>{feature}</li>)}</ul>
        <SiteLink component={TesselButton} href="/">Open workspace</SiteLink>
        {!session&&<SiteLink className="secondary-link" href="/signup">Create an account <ArrowUpRight size={15} aria-hidden="true"/></SiteLink>}
      </div>
      <div className="plan-overview plan-pro product-enter">
        <Layers className="plan-icon" size={21} aria-hidden="true"/>
        <h2>Pro</h2>
        <p className="plan-price">$9 <small>USD / month</small></p>
        <p className="plan-note">Billed monthly. Cancel anytime.</p>
        <ul className="plan-features">
          <li><Check size={17} aria-hidden="true"/>Everything in Free</li>
          <li><Check size={17} aria-hidden="true"/>Saved review history</li>
          <li><Check size={17} aria-hidden="true"/>Side-by-side review comparisons</li>
        </ul>
        {!billingEnabled?<><TesselButton disabled>Upgrade to Pro</TesselButton><p className="plan-availability">Checkout is currently unavailable.</p></>:
          session?<SiteLink component={TesselButton} href="/account">View upgrade options</SiteLink>:
          <><SiteLink component={TesselButton} href="/signup">Get started with Pro</SiteLink>
            <SiteLink className="secondary-link" href="/login">Already have an account? Log in <ArrowUpRight size={15} aria-hidden="true"/></SiteLink></>}
      </div>
    </section>
    <section className="pricing-faq product-enter" aria-labelledby="pricing-faq">
      <h2 id="pricing-faq">Common questions</h2>
      {questions.map(([question,answer])=><details key={question}>
        <summary>{question}<span className="faq-toggle" aria-hidden="true"/></summary>
        <p>{answer}</p>
      </details>)}
    </section>
  </main>;
}

