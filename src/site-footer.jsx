import React from 'react';
import {ArrowRight,ArrowUp,ArrowUpRight,Mail,Phone} from 'lucide-react';
import {TesselButton} from './components/ui/tessel-button';
import {ColorRibbons} from './color-ribbons.jsx';
import {SiteLink} from './site-navigation.jsx';
import './site-footer.css';

function backToTop(){
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector('.site-header .wordmark')?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:reducedMotion?'instant':'smooth'});
}

export function SiteFooter({onOpenWorkspace,onOpenGuide,signedIn}){
  const accountHref=signedIn?'/account':'/login';
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-main">
        <section className="footer-invitation" aria-labelledby="footer-invitation-title">
          <h2 id="footer-invitation-title">Ready to review<br className="footer-heading-break"/> your resume?</h2>
          <p>Get feedback based on the job description.</p>
          <SiteLink href="/" component={TesselButton} className="footer-cta" onClick={onOpenWorkspace}>Open workspace</SiteLink>
        </section>
        <div className="footer-resources">
          <nav className="footer-navigation" aria-label="Footer navigation">
            <div className="footer-link-group">
              <h3>Explore</h3>
              <ul>
                <li><button type="button" className="footer-link" onClick={onOpenGuide}>How Shortlist works <ArrowRight size={14} aria-hidden="true"/></button></li>
                <li><SiteLink className="footer-link" href="/pricing">Pricing <ArrowRight size={14} aria-hidden="true"/></SiteLink></li>
                <li><SiteLink className="footer-link" href={accountHref}>{signedIn?'Account':'Log in'} <ArrowRight size={14} aria-hidden="true"/></SiteLink></li>
              </ul>
            </div>
            <div className="footer-link-group">
              <h3>Contact</h3>
              <ul>
                <li><a className="footer-link" href="mailto:meetpardeshi4@gmail.com"><Mail size={14} aria-hidden="true"/> Email <ArrowUpRight size={13} className="footer-external" aria-hidden="true"/></a></li>
                <li><a className="footer-link" href="tel:+919324340861"><Phone size={14} aria-hidden="true"/> Phone <ArrowUpRight size={13} className="footer-external" aria-hidden="true"/></a></li>
              </ul>
            </div>
          </nav>
        </div>
      </div>

      <div className="footer-baseline">
        <span className="footer-copyright">© {new Date().getFullYear()} Shortlist</span>
        <button type="button" className="footer-back-to-top" onClick={backToTop}>Back to top <ArrowUp size={15} aria-hidden="true"/></button>
        <div className="footer-accent"><ColorRibbons/></div>
      </div>
    </div>
  </footer>;
}
