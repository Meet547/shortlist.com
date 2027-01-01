import React from 'react';
import {ArrowUpRight} from 'lucide-react';


export function WorkspaceIntro({onExample,busy,...exampleIntent}){
  return <section className="workspace-intro">
    <div className="intro-copy">
      <h1>Review your resume for free</h1>
      <p>Compare your resume with a job description, see which skills have evidence, and find out what to improve. Core review runs in your browser.</p>
      <button className="sample-link" onClick={onExample} disabled={busy} {...exampleIntent}>See a sample review <ArrowUpRight size={16}/></button>
      <a className="sample-link ats-guide-link" href="/ats-resume-checker/">Explore the ATS resume checker <ArrowUpRight size={16} aria-hidden="true"/></a>
    </div>
  </section>;
}
