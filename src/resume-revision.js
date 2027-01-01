export const MAX_RESUME_LENGTH=18000;
export const MAX_DETAILS_LENGTH=1200;
const CONTACT=/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|(?:https?:\/\/|www\.)[^\s<>|]+|(?<![\w@/])(?:[\w-]+\.)+(?:com|org|net|io|dev|co|ai|me|app)(?:\/[^\s<>|,;]+)?|(?<![\w\d])(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?|\d{3,5}[ .-]?)\d{3,5}[ .-]?\d{3,5}(?![\w\d])/giu;
const MASK=/\bSHORTLISTCONTACT\d+END\b/g;

export function omitDiagnosticContacts(value){
  return value.replace(CONTACT,'[contact details]');
}

export function maskRevisionContacts(resume,details){
  const contacts=new Map();
  function mask(value){
    return value.replace(CONTACT,match=>{
      const token=`SHORTLISTCONTACT${contacts.size+1}END`;
      contacts.set(token,match);
      return token;
    });
  }
  return {resume:mask(resume),details:mask(details),contacts};
}

export function restoreRevisionContacts(resume,contacts){
  return resume.replace(MASK,token=>contacts.get(token)??token);
}

export function addTargetHeadline(resume,target,skills=[]){
  const title=typeof target==='string'?target.replace(/\s+/g,' ').trim().slice(0,120):'';
  if(!title||/\d/.test(title)||typeof resume!=='string')return resume;
  const terms=[...new Set((Array.isArray(skills)?skills:[]).filter(skill=>typeof skill==='string').map(skill=>skill.replace(/\s+/g,' ').trim()).filter(skill=>skill&&skill.length<=60&&!/\d/.test(skill)))].slice(0,5);
  const lines=resume.split(/\r?\n/);
  const firstSection=lines.findIndex(line=>/^(?:professional\s+)?(?:summary|profile|experience|education|projects|technical skills|skills|certifications|awards)\s*:?\s*$/i.test(line.trim()));
  const insertion=firstSection>=0?firstSection:Math.min(4,lines.length);
  if(lines.slice(0,insertion).some(line=>line.toLowerCase().includes(title.toLowerCase())))return resume;
  lines.splice(insertion,0,`Target role: ${title}${terms.length?` | ${terms.join(' | ')}`:''}`);
  return lines.join('\n');
}

function numericTokens(value){
  return value.replace(MASK,'')
    .replace(/^\s*\d+[.)]\s+/gm,'')
    .replace(/(\d)[-–—](?=\d)/g,'$1 to ')
    .replace(/\b((?:19|20)\d{2})\s*[-–—]\s*(?=(?:19|20)\d{2}\b)/g,'$1 to ')
    .replace(/−/g,'-')
    .replace(/(\d)\s+%/g,'$1%')
    .match(/[+-]?\d+(?:[.,]\d+)*%?/g)?.map(token=>token
      .replace(/^([+-]?\d{1,3}(?:,\d{3})+)(?=\.|%|$)/,group=>group.replace(/,/g,''))
      .replace(/^([+-]?\d+)\.0+(%?)$/,'$1$2')
      .replace(/^([+-]?\d+\.\d*?[1-9])0+(%?)$/,'$1$2'))??[];
}

function protectedHeaders(value){
  let section='';
  const required=[];
  for(const raw of value.split(/\r?\n/)){
    const line=raw.trim();
    if(/^(?:professional\s+)?(?:experience|work experience|projects|project experience)\s*:?$/i.test(line)){
      section=/project/i.test(line)?'projects':'experience';continue;
    }
    if(/^(?:professional summary|summary|profile|education|(?:technical )?skills|certifications|achievements(?: & certifications)?|awards)\s*:?$/i.test(line)){
      section='';continue;
    }
    if(!section||/^[-•▪●*‣]/.test(line)||!line.includes('|'))continue;
    const [title,other]=line.split('|').map(part=>part.trim());
    if(!title||!other||/^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+\d{4}/i.test(title))continue;
    required.push(title);
    if(section==='experience'&&!/^\d{4}\b/.test(other))required.push(other);
  }
  return [...new Set(required)];
}

function normalizedWords(value){return value.replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ').trim().toLowerCase();}

function protectedStatements(value){
  return value.split(/\r?\n/).map(line=>line.trim())
    .filter(line=>/^(?:Achievements?|Certifications?|Awards?)\s*:\s*\S/i.test(line));
}

export function revisionIssues(original,details,revision,aliases=[]){
  if(typeof revision!=='string'||!revision.trim()||revision.length>MAX_RESUME_LENGTH)return {invalidDraft:true};
  const markers=value=>value.match(MASK)??[];
  const sourceMarkers=markers(original);
  const allowedMarkers=new Set([...sourceMarkers,...markers(details)]);
  const proposed=markers(revision);
  const withoutRatings=original.replace(/\b(?:SOLIDWORKS|CATIA|ANSYS|MATLAB|Python|skills?)\s*[:|]?\s+\d{1,3}\s*%/gi,'');
  const required=numericTokens(withoutRatings);
  const allowed=new Set([...numericTokens(original),...numericTokens(details),...numericTokens(aliases.join(' '))]);
  const revisedNumbers=numericTokens(revision);
  const revisedWords=normalizedWords(revision);
  const originalHeaders=new Set(protectedHeaders(original).map(normalizedWords));
  const detailWords=normalizedWords(details);
  const firstLine=original.split(/\r?\n/).find(line=>line.trim())?.trim()??'';
  const name=/^[\p{L}][\p{L}' .-]{2,60}$/u.test(firstLine)&&!/^(?:professional summary|summary|profile|skills|education|experience|projects|candidate)$/i.test(firstLine)
    ?firstLine:null;
  return {
    missingContacts:[...new Set(sourceMarkers.filter(token=>!proposed.includes(token)))],
    unexpectedContacts:[...new Set(proposed.filter(token=>!allowedMarkers.has(token)))],
    missingNumbers:[...new Set(required.filter(number=>!revisedNumbers.includes(number)))],
    unexpectedNumbers:[...new Set(revisedNumbers.filter(number=>!allowed.has(number)))],
    missingHeaders:protectedHeaders(original).filter(header=>!revisedWords.includes(normalizedWords(header))),
    unexpectedHeaders:protectedHeaders(revision).filter(header=>!originalHeaders.has(normalizedWords(header))&&!detailWords.includes(normalizedWords(header))),
    missingStatements:protectedStatements(original).filter(statement=>!revisedWords.includes(normalizedWords(statement))),
    missingName:name&&!revisedWords.includes(normalizedWords(name))?[name]:[]
  };
}

export function validRevision(original,details,revision,aliases=[]){
  const issues=revisionIssues(original,details,revision,aliases);
  return !issues.invalidDraft&&Object.values(issues).every(tokens=>tokens.length===0);
}
