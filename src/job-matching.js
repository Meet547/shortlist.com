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

const xmlText = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export async function jobWorkbook(jobs) {
  const {zipSync,strToU8} = await import('fflate');
  const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageNs='http://schemas.openxmlformats.org/package/2006/relationships';
  const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const headers=['Rank','Job title','Company','Location','Remote','Skill coverage (%)','Matched skills','Skills to check','Listing'];
  const rows=[headers,...jobs.map((job,i)=>[i+1,job.title,job.company,job.location,job.remote?'Yes':'No',
    Math.round(job.coverage*100),job.matched.join(', '),job.missing.join(', '),'Open job listing'])];
  const data=rows.map((row,i)=>{
    const cells=row.map((value,j)=>{
      const address=String.fromCharCode(65+j)+(i+1);
      return typeof value==='number' ? `<c r="${address}"><v>${value}</v></c>` :
        `<c r="${address}" t="inlineStr"><is><t>${xmlText(value)}</t></is></c>`;
    });
    return `<row r="${i+1}">${cells.join('')}</row>`;
  }).join('');
  const links=jobs.map((job,i)=>`<hyperlink ref="I${i+2}" r:id="rId${i+1}"/>`).join('');
  const targets=jobs.map((job,i)=>`<Relationship Id="rId${i+1}" Type="${office}/hyperlink" Target="${xmlText(job.url)}" TargetMode="External"/>`).join('');
  const columns=[9,48,30,24,12,20,50,50,22].map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join('');
  const files={
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':`<Relationships xmlns="${packageNs}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':`<workbook xmlns="${sheetNs}" xmlns:r="${office}"><sheets><sheet name="Shortlist" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${packageNs}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml':`<worksheet xmlns="${sheetNs}" xmlns:r="${office}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:I${rows.length}"/>${links?`<hyperlinks>${links}</hyperlinks>`:''}</worksheet>`,
    'xl/worksheets/_rels/sheet1.xml.rels':`<Relationships xmlns="${packageNs}">${targets}</Relationships>`
  };
  const content=zipSync(Object.fromEntries(Object.entries(files).map(([path,xml])=>[path,strToU8(xml)])));
  return {name:'shortlist-jobs.xlsx',type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',content};
}
