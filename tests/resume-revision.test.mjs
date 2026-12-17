import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost} from '../functions/api/rewrite-resume.js';
import {maskRevisionContacts,restoreRevisionContacts,validRevision} from '../src/resume-revision.js';

const origin='https://shortlist.example';
const source='Résumé Candidate\nemail@example.com | +91 9876543210\nhttps://example.org/work\n\nExperience\n- Tested a motor across 5 load conditions.';
const evidence='Used MATLAB to process the measurements.';
const mask=maskRevisionContacts(source,evidence);
const revision=mask.resume.replace('Tested a motor across 5 load conditions.','Tested a motor across 5 load conditions and processed measurements using MATLAB.');

function request(resume=mask.resume,requestOrigin=origin){
  return new Request(`${origin}/api/rewrite-resume`,{
    method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},
    body:JSON.stringify({resume,details:mask.details,brief:{confirmedAliases:[]}})
  });
}

test('contact values are masked before AI and restored in the full revised text',()=>{
  assert.equal(mask.contacts.size,3);
  assert.doesNotMatch(mask.resume,/email@example|9876543210|https:\/\//);
  assert.equal(restoreRevisionContacts(revision,mask.contacts),source.replace('conditions.','conditions and processed measurements using MATLAB.'));
});

test('a complete revision must retain existing factual numbers and contact fields',()=>{
  assert.equal(validRevision(mask.resume,mask.details,revision),true);
  assert.equal(validRevision(mask.resume,mask.details,revision.replace('5 load','50 load')),false);
  assert.equal(validRevision(mask.resume,mask.details,revision.replace('5 load','several load')),false);
  assert.equal(validRevision(mask.resume,mask.details,revision.replace('SHORTLISTCONTACT2END','')),false);
  assert.equal(validRevision('Skills\nSOLIDWORKS 85%\nUsed it for 2 projects.', '', 'Skills\nSOLIDWORKS\nUsed it for 2 projects.'),true);
});

test('the revision endpoint returns a complete validated draft and rejects ungrounded model changes',async()=>{
  let requests=0;
  const env={AI:{async run(_model,input){
    requests++;
    const payload=JSON.parse(input.messages[1].content);
    assert.equal(payload.resume,mask.resume);
    assert.equal(payload.details,evidence);
    return {response:JSON.stringify({resume:requests===1?revision:revision.replace('5 load','50 load')})};
  }}};
  assert.equal((await onRequestPost({request:request(mask.resume,'https://elsewhere.example'),env})).status,403);
  assert.equal(requests,0);
  const response=await onRequestPost({request:request(),env});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await response.json(),{resume:revision});
  assert.equal((await onRequestPost({request:request(),env})).status,422);
});

