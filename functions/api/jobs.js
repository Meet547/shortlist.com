import {JOB_CAREERS,jobCareer,roleMatches} from '../../src/job-careers.js';

const employerBoards=[
  ['greenhouse','cognite','Cognite'],
  ['greenhouse','rubrik','Rubrik'],
  ['greenhouse','databricks','Databricks'],
  ['greenhouse','zscaler','Zscaler'],
  ['greenhouse','okta','Okta'],
  ['greenhouse','twilio','Twilio'],
  ['lever','meesho','Meesho'],
  ['lever','cred','CRED']
];
const indianLocation=/\b(?:India|IND|Bengaluru|Bangalore|Hyderabad|Pune|Mumbai|Gurugram|Gurgaon|Noida|Chennai|Delhi|Kolkata|Ahmedabad|Kochi|Coimbatore|Jaipur|Chandigarh|Indore|Nagpur|Thiruvananthapuram|Vadodara|Surat|Lucknow|Bhubaneswar|Visakhapatnam|Gandhinagar|Nashik|Mysuru|Mysore)\b/i;
const remoteLocation=/\b(?:remote|work from home)\b/i;

async function getJson(url,options={}){
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(15000),headers:{Accept:'application/json',...options.headers}});
  if(!response.ok)throw new Error(`Job source returned ${response.status}`);
  return response.json();
}

function jobDate(value){
  if(!value)return 0;
  if(typeof value==='number')return value>1e12?Math.floor(value/1000):value;
  return Math.floor(Date.parse(value)/1000)||0;
}

async function employerJobs([platform,board,company]){
  if(platform==='greenhouse'){
    const data=await getJson(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`);
    if(!Array.isArray(data.jobs))throw new Error('Unexpected employer feed');
    return data.jobs.filter(row=>row.internal_job_id!==null&&indianLocation.test(row.location?.name??'')).map(row=>({
      title:row.title,company,location:row.location.name,remote:remoteLocation.test(row.location.name),
      url:row.absolute_url,description:row.content||'',categories:row.departments?.map(dept=>dept.name)??[],
      posted:0,updated:jobDate(row.updated_at),source:'Employer career site',country:'India'
    }));
  }
  const rows=await getJson(`https://api.lever.co/v0/postings/${board}?mode=json`);
  if(!Array.isArray(rows))throw new Error('Unexpected employer feed');
  return rows.filter(row=>indianLocation.test(row.categories?.location??'')).map(row=>({
    title:row.text,company,location:row.categories.location,remote:row.workplaceType==='remote'||remoteLocation.test(row.categories.location),
    url:row.hostedUrl,description:row.descriptionPlain||row.description||'',categories:[row.categories.team,row.categories.department].filter(Boolean),
    posted:jobDate(row.createdAt),source:'Employer career site',country:'India',type:row.categories.commitment
  }));
}

async function youthJobs(keyword){
  const data=await getJson('https://mcp.youth4work.com/api/v1/public/tools/search_jobs',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:keyword,page:1})
  });
  if(!Array.isArray(data.results))throw new Error('Unexpected Youth4work feed');
  return data.results.filter(row=>row.city).map(row=>({
    title:row.title,company:row.company,location:row.city,remote:row.type==='work-from-home'||remoteLocation.test(row.city),
    url:row.url,description:row.skills||'',posted:jobDate(row.posted),source:'Youth4work',country:'India',
    type:row.type,experience:row.experienceYears,salary:row.salaryLakhsPerYear?`₹${row.salaryLakhsPerYear} LPA`:undefined
  }));
}

async function remoteJobs(keyword,entry=false){
  const url=new URL('https://himalayas.app/jobs/api/search');
  url.searchParams.set('country','IN');url.searchParams.set('sort','recent');
  if(keyword)url.searchParams.set('q',keyword);
  if(entry)url.searchParams.set('seniority','Entry-level');
  const data=await getJson(url.href);
  if(!Array.isArray(data.jobs))throw new Error('Unexpected remote feed');
  return data.jobs.filter(row=>{
    const locations=row.locationRestrictions;
    const timezones=row.timezoneRestrictions;
    return Array.isArray(locations)&&(!locations.length||locations.some(value=>/^(?:India|IN)$/i.test(value)))&&
      Array.isArray(timezones)&&(!timezones.length||timezones.includes(5.5))&&(!row.expiryDate||jobDate(row.expiryDate)>Date.now()/1000);
  }).map(row=>({
    title:row.title,company:row.companyName,location:'Remote · India eligible',remote:true,url:row.applicationLink,
    description:row.description||row.excerpt||'',categories:row.categories??[],posted:jobDate(row.pubDate),
    source:'Himalayas',country:'India',type:row.employmentType,experience:(row.seniority??[]).join(', ')
  }));
}

export async function onRequestGet({request}){
  const area=jobCareer(new URL(request.url).searchParams.get('area'));
  const keyword=JOB_CAREERS[area][0];
  const secondary=JOB_CAREERS[area][1];
  const tasks=[...employerBoards.map(board=>employerJobs(board)),youthJobs(keyword),...(secondary?[youthJobs(secondary)]:[]),remoteJobs(keyword),remoteJobs(keyword,true)];
  const results=await Promise.allSettled(tasks);
  const rows=results.flatMap(result=>result.status==='fulfilled'?result.value:[])
    .filter(row=>roleMatches([row.title,...(row.categories??[])].join(' '),area))
    .map(row=>({...row,description:String(row.description??'').slice(0,30000)}));
  const failures=results.filter(result=>result.status==='rejected').length;
  const response={rows,partial:failures>0,updatedAt:Date.now()};
  return Response.json(response,{status:failures===results.length?502:200,headers:{'Cache-Control':failures?'no-store':'public, max-age=300'}});
}
