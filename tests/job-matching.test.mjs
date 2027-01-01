import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareJobs,rankJobs,jobWorkbook} from '../src/job-matching.js';
import {unzipSync,strFromU8} from 'fflate';

const example={title:'Developer',company:'Example',url:'https://job-boards.greenhouse.io/example/jobs/123',location:'Bengaluru, India',remote:true,description:'&lt;p&gt;JavaScript, SQL and C++&lt;/p&gt;',source:'Employer career site',country:'India'};

test('rank real links once, using distinct recognized skills and current filters',()=>{
  const jobs=prepareJobs([example,example,{...example,url:'invalid'}]);
  assert.equal(jobs.length,1);
  const [match]=rankJobs(jobs,'Worked with C++ and Java.','Bangalore',true);
  assert.deepEqual(match.matched,['C++']);
  assert.equal(match.coverage,1/3);
  assert.equal(match.miniAts.breakdown.skills,20);
  assert.ok(match.miniAts.score>=0&&match.miniAts.score<=100);
  assert.deepEqual(rankJobs(jobs,'Java'),[]);
  assert.deepEqual(rankJobs(jobs,'SQL','Paris'),[]);
});

test('rank and export the same top 25 with numeric coverage and clickable URLs',async()=>{
  const rows=Array.from({length:30},(_,i)=>({...example,url:example.url+i,posted:i}));
  const matches=rankJobs(prepareJobs(rows),'SQL and JavaScript');
  assert.equal(matches.length,25);
  assert.equal(matches[0].posted,29);
  assert.ok(matches.every((job,i)=>i===0||matches[i-1].miniAts.score>=job.miniAts.score));
  const file=await jobWorkbook(matches);
  const files=unzipSync(file.content);
  const sheet=strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.equal((sheet.match(/<row /g)||[]).length,26);
  assert.match(sheet,/<c r="F2"><v>67<\/v>/);
  assert.match(sheet,new RegExp(`<c r="L2"><v>${matches[0].miniAts.score}<\\/v>`));
  assert.match(sheet,/<hyperlink ref="I26" r:id="rId25"/);
  assert.ok(strFromU8(files['xl/worksheets/_rels/sheet1.xml.rels']).includes(matches[24].url));
});

test('mini ATS uses listing evidence and caps thin listings',()=>{
  const [strong]=rankJobs(prepareJobs([{...example,title:'Junior Developer',description:'JavaScript SQL React',url:example.url+'strong'}]),'JavaScript SQL React','',false,{targetTitle:'Junior Developer'});
  const [thin]=rankJobs(prepareJobs([{...example,title:'Junior Developer',description:'React',url:example.url+'thin'}]),'React','',false,{targetTitle:'Junior Developer'});
  assert.equal(strong.miniAts.breakdown.skills,60);
  assert.equal(strong.miniAts.breakdown.level,15);
  assert.equal(thin.miniAts.limitedEvidence,true);
  assert.ok(thin.miniAts.score<=70);
  assert.ok(strong.miniAts.score>thin.miniAts.score);
});

test('India matches reject overseas rows and prioritize relevant roles and entry level',()=>{
  const data=[
    {...example,title:'Data Analyst - Graduate',url:example.url+'a',description:'Python and SQL',location:'Gurugram, India'},
    {...example,title:'Senior Security Engineer',url:example.url+'b',description:'Python and SQL'},
    {...example,title:'Lead Data Analyst',url:example.url+'c',description:'Python and SQL',experience:'8 - 12',location:'Gurgaon, India'},
    {...example,title:'Data Analyst',url:example.url+'d',country:'Germany',location:'Berlin, Germany'}
  ];
  const jobs=prepareJobs(data);
  assert.equal(jobs.length,3);
  const results=rankJobs(jobs,'Python and SQL','Gurgaon',false,{area:'analytics'});
  assert.deepEqual(results.map(job=>job.title),['Data Analyst - Graduate','Lead Data Analyst']);
  assert.deepEqual(rankJobs(jobs,'Python and SQL','',false,{area:'analytics',entryOnly:true}).map(job=>job.title),['Data Analyst - Graduate']);
});
