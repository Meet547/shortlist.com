import {addTargetHeadline,validRevision} from './resume-revision.js';

const HEADINGS=new Map([
  ['professional summary','SUMMARY'],['summary','SUMMARY'],['profile','SUMMARY'],
  ['experience','EXPERIENCE'],['professional experience','EXPERIENCE'],['work experience','EXPERIENCE'],
  ['projects','PROJECTS'],['project experience','PROJECTS'],
  ['education','EDUCATION'],['technical skills','TECHNICAL SKILLS'],['skills','TECHNICAL SKILLS'],
  ['certifications','CERTIFICATIONS'],['achievements & certifications','ACHIEVEMENTS & CERTIFICATIONS'],
  ['awards','AWARDS']
]);
const ORDER=['SUMMARY','PROJECTS','EXPERIENCE','EDUCATION','TECHNICAL SKILLS','ACHIEVEMENTS & CERTIFICATIONS','CERTIFICATIONS','AWARDS'];
const BULLET=/^[-•▪●*‣]\s+/;
const DATED_HEADER=/^(?:\w[\w /&,.()+-]*\s*\|\s*)?(?:20\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2})/i;

function mergeWrapped(lines,section){
  const result=[];
  for(const raw of lines){
    const line=raw.trim().replace(/\s+/g,' ');
    if(!line)continue;
    const previous=result.at(-1);
    const continuation=previous&&(
      (section==='SUMMARY'&&!BULLET.test(line))||
      ((section==='CERTIFICATIONS'||section==='ACHIEVEMENTS & CERTIFICATIONS')&&
        !BULLET.test(line)&&!line.includes(':')&&previous.startsWith('Certifications:'))||
      (previous.startsWith('- ')&&!BULLET.test(line)&&!DATED_HEADER.test(line)&&
        !line.includes(' | ')&&!/^\d{4}\s*[-–]\s*\d{4}/.test(line)&&
        (/^\s{2,}\S/.test(raw)||/^\p{Ll}/u.test(line)))
    );
    if(continuation){
      result[result.length-1]=previous.endsWith('-')?previous+line:previous+' '+line;
    }else result.push(BULLET.test(line)?'- '+line.replace(BULLET,''):line);
  }
  return result;
}

export function buildSourceBackedDraft(original,{target='',skills=[],projectsFirst=false}={}){
  if(typeof original!=='string'||!original.trim())return '';
  const header=[];
  const sections=new Map();
  let current=null;
  for(const raw of original.split(/\r?\n/)){
    const line=raw.trim();
    if(!line)continue;
    const heading=HEADINGS.get(line.replace(/:$/,'').toLowerCase());
    if(heading){current=heading;if(!sections.has(heading))sections.set(heading,[]);continue;}
    if(current)sections.get(current).push(raw);
    else header.push(line);
  }
  const ordering=projectsFirst?ORDER:['SUMMARY','EXPERIENCE','PROJECTS',...ORDER.slice(3)];
  const parts=[header.join('\n')];
  for(const heading of [...new Set([...ordering,...sections.keys()])]){
    const lines=sections.get(heading);
    if(lines?.length)parts.push(`${heading}\n${mergeWrapped(lines,heading).join('\n')}`);
  }
  const supportedSkills=skills.filter(skill=>typeof skill==='string'&&original.toLowerCase().includes(skill.toLowerCase()));
  const draft=addTargetHeadline(parts.filter(Boolean).join('\n\n'),target,supportedSkills);
  return validRevision(original,'',draft)?draft:original;
}
