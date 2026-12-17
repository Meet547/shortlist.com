import * as he from 'he';
import {SKILLS} from './data.js';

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
  const seen = new Set();
  return rows.flatMap(row => {
    if (!row?.title || !row.company_name || !/^https:\/\/www\.arbeitnow\.com\//i.test(row.url) || seen.has(row.url)) return [];
    seen.add(row.url);
    const title = plain(row.title);
    const description = plain(row.description);
    return [{title,company:plain(row.company_name),location:plain(row.location),remote:row.remote === true,url:row.url,
      posted:Number(row.created_at) || 0,skills:skillsIn([title,description,...(row.tags || [])].join(' '))}];
  });
}

export function rankJobs(jobs, resume, location = '', remoteOnly = false) {
  const cv = new Set(skillsIn(resume));
  return jobs.filter(job => (!remoteOnly || job.remote) && job.location.toLowerCase().includes(location.trim().toLowerCase()))
    .map(job => {
      const matched = job.skills.filter(skill => cv.has(skill));
      const missing = job.skills.filter(skill => !cv.has(skill));
      return {...job,matched,missing,coverage:matched.length / (job.skills.length || 1)};
    }).filter(job => job.matched.length)
    .sort((a,b) => (b.coverage * b.matched.length/(b.matched.length+2)) - (a.coverage * a.matched.length/(a.matched.length+2)) || b.posted-a.posted || a.title.localeCompare(b.title))
    .slice(0,25);
}

export async function jobWorkbook(jobs) {
  const workbook=await import('./job-workbook.js');
  return workbook.jobWorkbook(jobs);
}
