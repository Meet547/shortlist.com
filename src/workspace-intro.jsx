import React from 'react';
import {ArrowUpRight} from 'lucide-react';

import {ColorRibbons} from './color-ribbons.jsx';

export function WorkspaceIntro({onExample,busy,...exampleIntent}){
  return <section className="workspace-intro">
    <div className="intro-copy">
      <h1>Review your resume</h1>
      <p>See what works and what to improve.</p>
      <button className="sample-link" onClick={onExample} disabled={busy} {...exampleIntent}>See a sample review <ArrowUpRight size={16}/></button>
    </div>
    <ColorRibbons/>
  </section>;
}
