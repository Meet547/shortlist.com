import test from 'node:test';
import assert from 'node:assert/strict';
import {makeInference,onRequestGet,onRequestPost} from '../functions/api/rewrite-resume.js';
import worker from '../server/worker.js';
import {addTargetHeadline,maskRevisionContacts,restoreRevisionContacts,revisionIssues,validRevision} from '../src/resume-revision.js';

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

test('bare portfolio and social links are masked and restored',()=>{
  const original='Candidate | linkedin.com/in/candidate | github.com/candidate | portfolio.dev/projects';
  const masked=maskRevisionContacts(original,'');
  assert.equal(masked.contacts.size,3);
  assert.doesNotMatch(masked.resume,/linkedin|github|portfolio/);
  assert.equal(restoreRevisionContacts(masked.resume,masked.contacts),original);
});

test('Ollama uses structured output and falls back to Cloudflare on a billing error',async()=>{
  const calls=[];
  const env={OLLAMA_API_KEY:'test-key',AI:{async run(model,input){calls.push({model,input});return {response:'{"resume":"fallback"}'};}}};
  const inference=makeInference(env,async(url,options)=>{
    assert.equal(url,'https://ollama.com/api/chat');
    assert.equal(options.headers.Authorization,'Bearer test-key');
    const body=JSON.parse(options.body);
    assert.equal(body.model,'gpt-oss:20b');
    assert.equal(body.stream,false);
    assert.equal(body.format.type,'object');
    return Response.json({message:{content:'{"resume":"ollama"}'}});
  });
  const input={messages:[{role:'user',content:'fictional'}],guided_json:{type:'object'},temperature:0.1,max_tokens:128};
  assert.deepEqual(await inference.run('ignored',input),{response:'{"resume":"ollama"}'});
  assert.equal(calls.length,0);
  const fallback=makeInference(env,async()=>new Response('Payment required',{status:402}));
  assert.deepEqual(await fallback.run('ignored',input),{response:'{"resume":"fallback"}'});
  assert.equal(calls.length,1);
});

test('Groq uses strict structured output and falls back when unavailable',async()=>{
  const env={GROQ_API_KEY:'test-key',AI:{async run(){return {response:'{"resume":"fallback"}'};}}};
  const input={messages:[{role:'user',content:'fictional'}],guided_json:{type:'object',properties:{resume:{type:'string'}},required:['resume']},temperature:0.1,max_tokens:128};
  const inference=makeInference(env,async(url,options)=>{
    assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.headers.Authorization,'Bearer test-key');
    const body=JSON.parse(options.body);
    assert.equal(body.model,'openai/gpt-oss-20b');
    assert.equal(body.response_format.json_schema.strict,true);
    assert.equal(body.response_format.json_schema.schema.additionalProperties,false);
    return Response.json({choices:[{message:{content:'{"resume":"groq"}'}}]});
  });
  assert.deepEqual(await inference.run('ignored',input),{response:'{"resume":"groq"}'});
  const fallback=makeInference(env,async()=>new Response('Unavailable',{status:503}));
  assert.deepEqual(await fallback.run('ignored',input),{response:'{"resume":"fallback"}'});
});

test('a target headline identifies intent without claiming the role as experience',()=>{
  const text='Candidate\ncontact@example.com\nSUMMARY\nBuilt a Python pipeline.';
  const prepared=addTargetHeadline(text,'AI Engineer',['Python','Large Language Models']);
  assert.match(prepared,/contact@example\.com\nTarget role: AI Engineer \| Python \| Large Language Models\nSUMMARY/);
  assert.equal(addTargetHeadline(prepared,'AI Engineer',['Python']),prepared);
  assert.equal(validRevision(text,'',prepared),true);
});

test('a complete revision must retain existing factual numbers and contact fields',()=>{
  assert.equal(validRevision(mask.resume,mask.details,revision),true);
  assert.equal(validRevision(mask.resume,mask.details,revision.replace('5 load','50 load')),false);
  assert.equal(validRevision(mask.resume,mask.details,revision.replace('5 load','several load')),false);
  assert.equal(validRevision(mask.resume,mask.details,revision.replace('SHORTLISTCONTACT2END','')),false);
  assert.equal(validRevision('Worked from 2022 to 2024.', '', 'Worked in 2022-2024.'),true);
  assert.equal(validRevision('Measured -5 V.', '', 'Measured 5 V.'),false);
  assert.equal(validRevision('CGPA: 8.60 / 10.0; improved 18 %. Tested 1,000 samples.', '', 'CGPA: 8.6/10; improved 18%; tested 1000 samples.'),true);
  assert.equal(validRevision('Measured -5.0 V.', '', 'Measured −5 V.'),true);
  assert.equal(validRevision('Tested a range of 3-5 V.', '', 'Tested from 3 to 5 V.'),true);
  assert.equal(validRevision('Measured 1,000 samples.', '', 'Measured 10,000 samples.'),false);
  assert.deepEqual(revisionIssues(mask.resume,mask.details,revision.replace('5 load','50 load')).missingNumbers,['5']);
  assert.equal(validRevision('Skills\nSOLIDWORKS 85%\nUsed it for 2 projects.', '', 'Skills\nSOLIDWORKS\nUsed it for 2 projects.'),true);
  const named='Avery Chen\nEXPERIENCE\nResearch Engineer | Example Lab\nJan 2025 - May 2025\n- Built a Python tool.\nPROJECTS\nReport Tool | 2026\n- Generated reports.';
  assert.equal(validRevision(named,'',named.replace('Research Engineer | Example Lab\n','')),false);
  assert.equal(validRevision(named,'',named.replace('Report Tool | 2026\n','')),false);
  assert.equal(validRevision(named,'',named.replace('Avery Chen','Someone Else')),false);
  const falsePromotion=named.replace('Research Engineer | Example Lab\n','Research Engineer | Example Lab\nResearch Lead | Example Lab\n');
  assert.equal(validRevision(named,'',falsePromotion),false);
  assert.deepEqual(revisionIssues(named,'',falsePromotion).unexpectedHeaders,['Research Lead']);
  const awards='Avery Chen\nACHIEVEMENTS & CERTIFICATIONS\nAchievements: CanSat - AIR 1, Asia Rank 4, World Rank 7; Brand Issue Challenge - Runner Up, 2026\nCertifications: Python Fundamentals - Example School (2025)';
  const inventedAwardDate=awards.replace('Achievements: CanSat - AIR 1, Asia Rank 4, World Rank 7; Brand Issue Challenge - Runner Up, 2026','ACHIEVEMENTS\nCanSat - AIR 1, Asia Rank 4, World Rank 7 | 2026\nBrand Issue Challenge - Runner Up | 2026');
  assert.equal(validRevision(awards,'',inventedAwardDate),false);
  assert.deepEqual(revisionIssues(awards,'',inventedAwardDate).missingStatements,['Achievements: CanSat - AIR 1, Asia Rank 4, World Rank 7; Brand Issue Challenge - Runner Up, 2026']);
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

test('rebuild mode receives the JD as role context and forbids unsupported claims',async()=>{
  const payload={resume:mask.resume,details:mask.details,brief:{revisionMode:'rebuild',jobDescription:'AI Engineer: integrate APIs and deploy tools.',missingRoleTerms:['API Integration']}};
  const requestWithRole=new Request(`${origin}/api/rewrite-resume`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const env={AI:{async run(_model,input){
    assert.match(input.messages[0].content,/job description defines the target role, not the candidate/);
    assert.match(input.messages[0].content,/do not claim API integration/i);
    assert.deepEqual(JSON.parse(input.messages[1].content).brief,payload.brief);
    return {response:{resume:revision}};
  }}};
  assert.equal((await onRequestPost({request:requestWithRole,env})).status,200);
});


test('revision availability checks the AI binding without making an inference request',async()=>{
  assert.deepEqual(await onRequestGet({env:{}}).json(),{available:false});
  const response=onRequestGet({env:{AI:{run(){throw new Error('Unexpected inference');}}}});
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await response.json(),{available:true});
});

test('the endpoint accepts structured chat completion responses',async()=>{
  const env={AI:{async run(){return {choices:[{message:{content:JSON.stringify({resume:revision})}}]};}}};
  const response=await onRequestPost({request:request(),env});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{resume:revision});
});

test('the Worker serves the same revision handler and delegates site routes to assets',async()=>{
  const env={
    AI:{async run(){return {response:{resume:revision}};}},
    ASSETS:{fetch(request){return new Response(new URL(request.url).pathname);}}
  };
  assert.deepEqual(await (await worker.fetch(new Request(origin+'/api/rewrite-resume'),env)).json(),{available:true});
  assert.deepEqual(await (await worker.fetch(request(),env)).json(),{resume:revision});
  const unsupported=await worker.fetch(new Request(origin+'/api/rewrite-resume',{method:'PUT'}),env);
  assert.equal(unsupported.status,405);
  assert.equal(await (await worker.fetch(new Request(origin+'/pricing'),env)).text(),'/pricing');
});

test('the endpoint retries an invalid full draft using precise validation feedback',async()=>{
  const calls=[];
  const env={AI:{async run(_model,input){
    calls.push(JSON.parse(input.messages[1].content));
    return {response:{resume:calls.length===1?revision.replace('5 load','50 load'):revision}};
  }}};
  const response=await onRequestPost({request:request(),env});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{resume:revision});
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1].validationFeedback.missingNumbers,['5']);
  assert.deepEqual(calls[1].validationFeedback.unexpectedNumbers,['50']);
});

test('the endpoint can safely improve valid bullets when full rewrites fail twice',async()=>{
  const lines=mask.resume.split('\n');
  const bullet=lines.findIndex(line=>line.startsWith('- '));
  let calls=0;
  const env={AI:{async run(_model,input){
    calls++;
    if(calls<=2)return {response:{resume:revision.replace('5 load','50 load')}};
    assert.equal(input.guided_json.properties.edits.type,'array');
    return {response:{edits:[
      {line:0,text:'Changed name'},
      {line:bullet,text:'- Tested a motor across 5 load conditions and processed measurements using MATLAB.'}
    ]}};
  }}};
  const response=await onRequestPost({request:request(),env});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{resume:revision});
  assert.equal(calls,3);
});

test('unsafe AI drafts fall back to a clearly labeled source-backed revision',async()=>{
  const payload={resume:mask.resume,details:'',brief:{target:'Research Engineer',revisionMode:'rebuild'}};
  const requestWithTarget=new Request(`${origin}/api/rewrite-resume`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const env={AI:{async run(_model,input){return {response:input.guided_json.properties.edits?{edits:[]}:{resume:'Incomplete draft'}};}}};
  const response=await onRequestPost({request:requestWithTarget,env});
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.sourceBacked,true);
  assert.equal(validRevision(mask.resume,'',data.resume),true);
  assert.match(data.resume,/Target role: Research Engineer/);
});
