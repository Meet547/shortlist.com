import React,{useState} from 'react';
import {Button} from './ui.jsx';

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
  const polished=polish(text);
  return <section className="cleanup"><div><h2>Polish the wording</h2><p>Preview clearer wording and cleaner spacing.</p></div>
    <Button onClick={()=>setPreview(!preview)} disabled={polished===text}>{polished===text?'Wording and spacing checked':preview?'Close preview':'Preview fixes'}</Button>
    {preview&&polished!==text&&<div className="cleanup-preview"><pre>{polished}</pre><Button kind="primary" onClick={()=>{onApply(polished);setPreview(false);}}>Apply fixes to draft</Button></div>}</section>;
}
