import React from 'react';
import {SiteLink} from './site-navigation.jsx';
import './site-footer.css';

export function SiteFooter({onOpenWorkspace,onOpenGuide,signedIn}){
  const accountHref=signedIn?'/account':'/login';

  return <footer className="site-footer">
    <div className="footer-garden-panel">
      <div className="footer-garden-wordmark" aria-hidden="true">shortlist</div>
      <img className="footer-garden-art" src="/images/shortlist-footer-garden.png" alt="" loading="lazy" decoding="async"/>
      <div className="footer-garden-bottom">
        <div className="footer-garden-links">
          <div className="footer-garden-left">
            <span>© Shortlist {new Date().getFullYear()}</span>
            <a href="https://github.com/Meet547/shortlist.com#privacy" target="_blank" rel="noopener noreferrer">Privacy</a>
            <a href="https://github.com/Meet547/shortlist.com" target="_blank" rel="noopener noreferrer">Source code</a>
          </div>
          <nav className="footer-garden-right" aria-label="Footer navigation">
            <button type="button" onClick={onOpenGuide}>How it works</button>
            <SiteLink href="/" onClick={onOpenWorkspace}>Review</SiteLink>
            <a href="/ats-resume-checker/">ATS resume checker</a>
            <a href="/resume-job-description-match/">Resume job match</a>
            <a href="/resume-parser/">Resume parser</a>
            <a href="/resume-parser-vs-ats/">Parser vs ATS</a>
            <a href="/resume-parsing-guide/">Parsing guide</a>
            <SiteLink href="/pricing">Pricing</SiteLink>
            <SiteLink href={accountHref}>{signedIn?'Account':'Log in'}</SiteLink>
          </nav>
        </div>
        <p className="footer-garden-note">Shortlist offers educational resume diagnostics and application guidance. Results are estimates, not decisions from employers or applicant tracking systems.</p>
      </div>
    </div>
  </footer>;
}
