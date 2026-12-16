import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareJobs,rankJobs,jobWorkbook} from '../src/job-matching.js';
import {unzipSync,strFromU8} from 'fflate';

const example = {title:'Developer',company_name:'Example',url:'https://www.arbeitnow.com/jobs/example',location:'Berlin',remote:true,description:'&lt;p&gt;JavaScript, SQL and C++&lt;/p&gt;'};

test('rank real links once, using distinct recognized skills and current filters',()=>{
  const jobs=prepareJobs([example,example,{...example,url:'invalid'}]);
  assert.equal(jobs.length,1);
  const [match]=rankJobs(jobs,'Worked with C++ and Java.','ber',true);
  assert.deepEqual(match.matched,['C++']);
  assert.equal(match.coverage,1/3);
  assert.deepEqual(rankJobs(jobs,'Java'),[]);
  assert.deepEqual(rankJobs(jobs,'SQL','Paris'),[]);
});

test('rank and export the same top 25 with numeric coverage and clickable URLs',async()=>{
  const rows=Array.from({length:30},(_,i)=>({...example,url:example.url+i,created_at:i}));
  const matches=rankJobs(prepareJobs(rows),'SQL and JavaScript');
  assert.equal(matches.length,25);
  assert.equal(matches[0].posted,29);
  const file=await jobWorkbook(matches);
  const files=unzipSync(file.content);
  const sheet=strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.equal((sheet.match(/<row /g)||[]).length,26);
  assert.match(sheet,/<c r="F2"><v>67<\/v>/);
  assert.match(sheet,/<hyperlink ref="I26" r:id="rId25"/);
  assert.ok(strFromU8(files['xl/worksheets/_rels/sheet1.xml.rels']).includes(matches[24].url));
});
