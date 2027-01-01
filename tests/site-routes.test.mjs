import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/worker.js';
import {workspacePages} from '../src/site-routes.js';

const assetRequests=[];
const env={ASSETS:{fetch(request){
  const path=new URL(request.url).pathname;
  assetRequests.push(path);
  const missing=path==='/missing-page'||(path!=='/'&&Object.hasOwn(workspacePages,path.replace(/\/$/,'')));
  return new Response(path==='/'?'workspace':path,{status:missing?404:200});
}}};

test('known workspace routes still serve the app shell on direct navigation',async()=>{
  for(const path of Object.keys(workspacePages)){
    const url=new URL(path,'https://www.shortlist.work.gd');
    const response=await worker.fetch(new Request(url),env);
    assert.equal(response.status,200);
    assert.equal(await response.text(),'workspace');
  }
  const response=await worker.fetch(new Request('https://www.shortlist.work.gd/pricing/'),env);
  assert.equal(await response.text(),'workspace');
});

test('ATS landing pages, assets and unknown paths retain their own asset responses',async()=>{
  for(const path of ['/ats-resume-checker/','/ats-resume-checker','/robots.txt','/sitemap.xml','/assets/example.css']){
    const response=await worker.fetch(new Request(new URL(path,'https://www.shortlist.work.gd')),env);
    assert.equal(await response.text(),path);
    assert.equal(assetRequests.at(-1),path);
  }
  const response=await worker.fetch(new Request('https://www.shortlist.work.gd/missing-page'),env);
  assert.equal(response.status,404);
});
