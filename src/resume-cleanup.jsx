import React,{useState} from 'react';
import {Button} from './ui.jsx';
import {cleanZeroWidthSeparators} from './security.js';

function polish(text){
  return text.split(/\r?\n/).map(line=>line.trimEnd()
    .replace(/^\s*[*▪◦●]\s+/,'• ')
    .replace(/\bin order to\b/gi,match=>match[0]==='I'?'To':'to')
    .replace(/\b(utilized|utilizing)\b/gi,match=>{
      const replacement=match.toLowerCase()==='utilized'?'used':'using';
      return match[0]==='U'?replacement[0].toUpperCase()+replacement.slice(1):replacement;
    })).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}

export function ResumeCleanup({text,onApply}){
  const [preview,setPreview]=useState(false);
  const polished=polish(cleanZeroWidthSeparators(text));
  return <section className="cleanup"><div><h2>Polish wording and spacing</h2><p>Preview wording fixes, spacing changes, and invisible separator removal.</p></div>
    <Button onClick={()=>setPreview(!preview)} disabled={polished===text}>{polished===text?'No cleanup needed':preview?'Close preview':'Preview fixes'}</Button>
    {preview&&polished!==text&&<div className="cleanup-preview"><pre>{polished}</pre><Button kind="primary" onClick={()=>{onApply(polished);setPreview(false);}}>Apply fixes to draft</Button></div>}</section>;
}
