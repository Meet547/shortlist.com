import * as he from 'he';
import {SKILLS} from './data.js';
import {jobCareer,roleMatches,roleRelevance} from './job-careers.js';

const extraSkills = [
  'JavaScript|JS', 'TypeScript', 'React|ReactJS', 'Node.js|NodeJS', 'CSS', 'HTML', 'SQL',
  'Java', 'C#', 'Golang|Go programming', 'Rust', 'Kubernetes|K8s', 'Docker', 'AWS|Amazon Web Services',
  'Azure', 'Git', 'Linux', 'Excel|Microsoft Excel', 'Power BI', 'Tableau', 'SAP', 'Salesforce',
  'Figma', 'UX design|user experience design', 'SEO', 'Google Analytics', 'Project management',
  'Financial modeling|financial modelling', 'Accounting', 'Data analysis|data analytics',
  'AutoCAD', 'CAD|computer aided design', 'PLC|SPS'
];
const concepts = new Map(SKILLS.map(skill => [skill.name.toLowerCase(), skill]));
for (const entry of extraSkills) {
  const aliases = entry.split('|');
  if (!concepts.has(aliases[0].toLowerCase())) concepts.set(aliases[0].toLowerCase(), {name:aliases[0], aliases});
}
const ambiguousAliases = new Set(['fluent','alias','modal']);
const patterns = [...concepts.values()].map(({name,aliases}) => {
  const terms = aliases.filter(term => !ambiguousAliases.has(term.toLowerCase())).map(term => term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
  return {name, pattern:new RegExp('(?:^|[^\\p{L}\\d])(?:'+terms+')(?![\\p{L}\\d])','iu')};
});
const skillsIn = text => patterns.filter(({pattern}) => pattern.test(text)).map(({name}) => name);
const plain = value => he.decode(he.decode(String(value || '')).replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();

export function prepareJobs(rows) {
  const seen=new Set();
  return rows.flatMap(row=>{
    if(!row?.title||!row.company||row.country!=='India'||!row.location||!['Employer career site','Youth4work','Himalayas'].includes(row.source))return [];
    let url;
    try{url=new URL(row.url);if(url.protocol!=='https:'||url.username||url.password)return [];}catch{return [];}
    if(seen.has(url.href))return [];
    seen.add(url.href);
    const title=plain(row.title),description=plain(row.description);
    const categories=(Array.isArray(row.categories)?row.categories:[]).map(plain);
    return [{
      title,company:plain(row.company),location:plain(row.location),remote:row.remote===true,url:url.href,
      posted:Number(row.posted)||0,updated:Number(row.updated)||0,source:row.source,categories,
      experience:plain(row.experience)||description.match(/\b\d{1,2}(?:\s*[-–]\s*\d{1,2}|\+)?\s+years?\s+(?:of\s+)?(?:relevant\s+|professional\s+|work\s+)?experience\b/i)?.[0]||'',type:plain(row.type),salary:plain(row.salary),skills:skillsIn([title,description,...categories].join(' '))
    }];
  });
}

const locationKey=value=>value.trim().toLowerCase().replace(/bengaluru/g,'bangalore').replace(/gurugram/g,'gurgaon').replace(/bombay/g,'mumbai');
const seniorRole=/\b(?:senior|sr\.?|lead|manager|principal|staff|director|head|vp)\b/i;
const entryRole=/\b(?:intern(?:ship)?|fresher|graduate|junior|trainee|entry.level|associate)\b/i;
function experienceLevel(job){
  if(seniorRole.test(job.title)||/\b(?:senior|executive|director)\b/i.test(job.experience||''))return 'senior';
  const minimum=job.experience?.match(/^\s*(\d+)\s*(?:[-–]|\+|to|year)/i);
  if(minimum&&Number(minimum[1])>=3)return 'experienced';
  if(entryRole.test(job.title)||entryRole.test(job.experience||'')||entryRole.test(job.type||'')||(minimum&&Number(minimum[1])<=1))return 'entry';
  return 'unspecified';
}

export function rankJobs(jobs,resume,location='',remoteOnly=false,{area='general',targetTitle='',entryOnly=false}={}) {
  const cv=new Set(skillsIn(resume));
  const career=jobCareer(area);
  const target=String(targetTitle).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const preferEntry=entryRole.test(target)||!seniorRole.test(target);
  const targetTerms=target.split(/\s+/).filter(word=>word.length>=3&&!['and','with','for','the','role','job','position','india','intern','internship','junior','senior','graduate'].includes(word));
  return jobs.filter(job=>(!remoteOnly||job.remote)&&(locationKey(job.location).includes(locationKey(location))||(job.remote&&job.source==='Himalayas'))&&
      roleMatches([job.title,...(job.categories??[])].join(' '),career)&&(!entryOnly||experienceLevel(job)==='entry'))
    .map(job=>{
      const matched=job.skills.filter(skill=>cv.has(skill));
      const missing=job.skills.filter(skill=>!cv.has(skill));
      const coverage=matched.length/(job.skills.length||1);
      const title=job.title.toLowerCase().replace(/[^a-z0-9]+/g,' ');
      const overlap=targetTerms.length?targetTerms.filter(word=>title.includes(word)).length/targetTerms.length:1;
      const roleFit=roleRelevance(job.title,career)*(0.7+0.3*overlap);
      const level=experienceLevel(job);
      const experienceFit=preferEntry?(level==='entry'?1:level==='senior'||level==='experienced'?0.25:0.65):1;
      const score=roleFit*experienceFit*coverage*matched.length/(matched.length+2);
      const miniAtsBreakdown={skills:Math.round(60*coverage),role:Math.round(25*roleFit),level:Math.round(15*experienceFit)};
      const limitedEvidence=job.skills.length<2;
      const miniAtsScore=Math.min(limitedEvidence?70:100,Object.values(miniAtsBreakdown).reduce((sum,points)=>sum+points,0));
      return {...job,matched,missing,coverage,score,level,miniAts:{score:miniAtsScore,breakdown:miniAtsBreakdown,limitedEvidence}};
    }).filter(job=>job.matched.length)
    .sort((a,b)=>b.miniAts.score-a.miniAts.score||b.score-a.score||Math.max(b.posted,b.updated)-Math.max(a.posted,a.updated)||a.title.localeCompare(b.title))
    .slice(0,25);
}

export async function jobWorkbook(jobs) {
  const workbook=await import('./job-workbook.js');
  return workbook.jobWorkbook(jobs);
}
