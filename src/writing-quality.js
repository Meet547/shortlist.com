const BULLET=/^\s*[-•▪●*‣]\s+(.+)/;
const WEAK_OPENING=/^(?:responsible for|worked on|helped with|involved in|tasked with|duties included|participated in)\b/i;
const FILLER=/\b(?:hardworking|team player|go.getter|results.driven|excellent communication skills|passionate about)\b/i;
const HEADING=/^(?:summary|experience|work experience|projects|education|technical skills|skills|certifications|achievements|awards|internships|profile)\s*:?$/i;

export function writingIssues(text=''){
  const issues=[];
  text.split(/\r?\n/).forEach((raw,index)=>{
    const line=raw.trim();
    if(!line||HEADING.test(line))return;
    const bullet=line.match(BULLET)?.[1];
    const content=bullet??line;
    if(bullet&&WEAK_OPENING.test(content))issues.push({line:index+1,type:'Weak bullet opening',excerpt:line});
    if(bullet&&content.split(/\s+/).length>35)issues.push({line:index+1,type:'Long bullet',excerpt:line});
    if(FILLER.test(content))issues.push({line:index+1,type:'Unsupported filler phrase',excerpt:line});
    if(/\b([a-z]{3,})\s+\1\b/i.test(content))issues.push({line:index+1,type:'Repeated word',excerpt:line});
  });
  return issues;
}

export function compareWriting(before,after){
  const original=writingIssues(before),revised=writingIssues(after);
  const count=(items,type)=>items.filter(item=>item.type===type).length;
  const types=['Weak bullet opening','Long bullet','Unsupported filler phrase','Repeated word'];
  return {original,revised,checks:types.map(type=>({type,before:count(original,type),after:count(revised,type)}))};
}
