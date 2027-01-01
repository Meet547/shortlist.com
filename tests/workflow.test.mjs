import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorkspace,restoreWorkspace,isReviewStale,validateReview,reviewTasks,changeDomain,STEPS,REVIEW_TABS,advanceReview,SCORING_VERSION} from '../src/workflow.js';
import {comparePlatforms,revisionComparison,platformGuide,recruiterOutcome,PLATFORM_GUIDES} from '../src/recruiter.js';
import {analyze} from '../src/engine.js';
import {analyzeGeneral} from '../src/general-review.js';
import {PRESETS,sampleResume} from '../src/data.js';

const day='2026-10-27';
const draft=(strong=true)=>({...newWorkspace(day).draft,text:sampleResume('aero',strong),domain:'aero',jd:PRESETS.aero.jd});
const result=(strong=true,extra={})=>analyze({...draft(strong),...extra});

test('new workspace begins empty, with no invented review or confirmed answers',()=>{
  const w=newWorkspace(day);assert.equal(w.draft.text,'');assert.equal(w.draft.jd,'');assert.equal(w.draft.domain,'general');assert.equal(w.analysisInputs,null);assert.equal(w.applicationReviewed,false);assert.ok(validateReview(w.draft).startsWith('Add your resume'));
});
test('resume and JD edits invalidate the analyzed snapshot independently',()=>{
  const original=draft();assert.equal(isReviewStale(original,original),false);
  assert.equal(isReviewStale({...original,text:original.text+'\nNew bullet'},original),true);
  assert.equal(isReviewStale({...original,jd:'Different job description'},original),true);
  assert.equal(original.text,sampleResume('aero',true));
});
test('application, criteria and analysis date changes invalidate exports',()=>{
  const original=draft();
  for(const change of [{asOf:'2026-09-01'},{criteria:['One','Two','Three']},{application:{...original.application,notice:'90'}}])assert.ok(isReviewStale({...original,...change},original));
});
test('coordinate display data alone does not make otherwise identical findings stale',()=>{
  const original=draft();const copy={...original,extraction:{...original.extraction,segments:[{number:1,segments:[]}]}};
  assert.equal(isReviewStale(original,copy),false);
  assert.equal(isReviewStale({...original,extraction:{...original.extraction,collision:true}},copy),true);
});
test('session restore preserves unsaved draft and analyzed version separately',()=>{
  const w=newWorkspace(day),analyzed=draft();w.analysisInputs=analyzed;w.draft={...analyzed,text:analyzed.text+'\nUnreviewed change'};
  const restored=restoreWorkspace(JSON.parse(JSON.stringify(w)),day);
  assert.equal(restored.draft.text,w.draft.text);assert.equal(restored.analysisInputs.text,analyzed.text);assert.ok(isReviewStale(restored.draft,restored.analysisInputs));
});
test('older reviews without a job description return to setup with the resume intact',()=>{
  const input={...draft(),jd:'  \n'};
  const saved={...newWorkspace(day),draft:input,analysisInputs:input,reviewedSections:['summary','skills'],resumeApproved:true,atsChecked:true};
  const restored=restoreWorkspace(saved,day);
  assert.equal(restored.draft.text,input.text);
  assert.equal(restored.analysisInputs,null);
  assert.deepEqual(restored.reviewedSections,[]);
  assert.equal(restored.resumeApproved,false);
  assert.equal(restored.atsChecked,false);
  assert.equal(restoreWorkspace({...saved,draft:draft()},day).analysisInputs,null);
  assert.equal(restoreWorkspace({...saved,analysisInputs:draft()},day).analysisInputs,null);
});
test('review progress survives a session restore and requires every available section',()=>{
  const inputs=draft();
  const state={...newWorkspace(day),draft:inputs,analysisInputs:inputs,reviewedSections:['summary','summary','platforms','security']};
  const restored=restoreWorkspace(JSON.parse(JSON.stringify(state)),day);
  assert.deepEqual(restored.reviewedSections,['summary']);
  assert.deepEqual(REVIEW_TABS.map(tab=>tab.id),['summary','skills']);
  assert.equal(advanceReview([],'summary').next,'skills');
  assert.equal(advanceReview(restored.reviewedSections,'skills').next,null);
});
test('only ATS results for the approved reviewed draft survive a session restore',()=>{
  const inputs=draft();
  const approved={...newWorkspace(day),draft:inputs,analysisInputs:inputs,reviewedSections:['summary','skills'],resumeApproved:true,atsChecked:true,atsBaselineText:draft(false).text,atsBaselineScore:42.7,atsBaselineScoreVersion:SCORING_VERSION};
  const restored=restoreWorkspace(approved,day);
  assert.equal(restored.atsChecked,true);
  assert.equal(restored.atsBaselineText,draft(false).text);
  assert.equal(restored.atsBaselineScore,42.7);
  assert.equal(restoreWorkspace({...approved,atsBaselineScoreVersion:1},day).atsBaselineScore,null);
  assert.equal(restoreWorkspace({...approved,atsBaselineText:undefined},day).atsBaselineText,null);
  assert.deepEqual(STEPS.slice(2).map(step=>step.id),['improve','ats','jobs']);
  const updated={...approved,draft:{...inputs,text:inputs.text+'\nA newer draft.'}};
  assert.equal(restoreWorkspace(updated,day).resumeApproved,false);
  assert.equal(restoreWorkspace(updated,day).atsChecked,false);
  const applicationEdit={...approved,draft:{...inputs,application:{...inputs.application,notice:'90'}}};
  assert.equal(restoreWorkspace(applicationEdit,day).resumeApproved,true);
  assert.equal(restoreWorkspace(applicationEdit,day).atsChecked,false);
});
test('provider comparison exposes grades and evidence counts without implying confirmed application answers',()=>{
  const assessed=result();
  const rows=comparePlatforms(assessed,false);
  assert.equal(rows.length,8);
  assert.equal(rows.find(row=>row.id==='workday').rating,`Grade ${assessed.grade}`);
  assert.match(rows.find(row=>row.id==='ashby').rating,/criteria$/);
  assert.ok(rows.every(row=>row.outcome===null));
  assert.ok(comparePlatforms(assessed,true).every(row=>row.outcome));
});
test('ATS deltas use each check’s original score and show lost evidence when scores fall',()=>{
  const original=result(false),revised=result(true);
  const comparisons=comparePlatforms(revised,false,original);
  const zoho=comparisons.find(row=>row.id==='zoho');
  assert.equal(zoho.beforeScore,original.zia);
  assert.equal(zoho.score,revised.zia);
  assert.equal(zoho.delta,Math.round(10*(revised.zia-original.zia))/10);
  assert.ok(zoho.delta>0);
  assert.ok(zoho.factors.some(factor=>factor.value>factor.before));
  const workday=comparisons.find(row=>row.id==='workday');
  assert.ok(workday.changedEvidence.length>0);
  const reversed=comparePlatforms(original,false,revised).find(row=>row.id==='workday');
  assert.equal(reversed.delta,-workday.delta);
  assert.deepEqual(reversed.removedEvidence,workday.changedEvidence);
  assert.ok(comparePlatforms(revised,false,revised).every(row=>row.delta===0));
  assert.ok(comparePlatforms(revised,false).every(row=>row.delta===null));
});
test('missing role skills or search conditions produce unavailable metrics rather than zero scores',()=>{
  const assessed=result(true,{domain:'analytics',jd:'Position\nMinimum qualifications\n- Sound judgement.'});
  const rows=comparePlatforms(assessed,false,assessed);
  for(const id of ['workday','darwinbox','lever','workable']){
    const row=rows.find(item=>item.id===id);
    assert.equal(row.score,null);
    assert.equal(row.delta,null);
  }
});
test('older sessions retain resume input without pretending it has just been reviewed',()=>{
  const legacy={...draft(),company:'Hardware Team'};const restored=restoreWorkspace(legacy,day);
  assert.equal(restored.draft.text,legacy.text);assert.equal(restored.analysisInputs,null);assert.equal(restored.company,'Hardware Team');
});
test('damaged session values are safely normalized',()=>{
  for(const raw of [null,{},'bad',false,{version:2,draft:{text:null}}])assert.doesNotThrow(()=>restoreWorkspace(raw,day));
  const restored=restoreWorkspace({version:2,draft:{...draft(),asOf:null,application:{allowedYears:3},extraction:{issues:[],pages:'bad'}}},day);
  assert.equal(restored.draft.asOf,day);assert.equal(typeof restored.draft.application.allowedYears,'string');assert.deepEqual(restored.draft.extraction.pages,[]);assert.doesNotThrow(()=>analyze(restored.draft));
});
test('changing a career area never fills or replaces a job description',()=>{
  const a=changeDomain(newWorkspace(day).draft,'ev');assert.equal(a.jd,'');assert.equal(a.domain,'ev');
  const custom={...draft(),jd:'My specific robotics vacancy'};assert.equal(changeDomain(custom,'robotics').jd,custom.jd);
});
test('every review requires a job description and validates custom career areas',()=>{
  for(const domain of ['aero','general','custom']){
    for(const jd of ['', ' \n\t'])assert.match(validateReview({...draft(),domain,customDomain:'Data science',jd}),/job description/i);
  }
  assert.match(validateReview({...draft(),domain:'custom',customDomain:''}),/career area/);
  assert.equal(validateReview({...draft(),domain:'custom',customDomain:'Data science',jd:'Build Python dashboards.'}),null);
  assert.equal(validateReview({...draft(),domain:'general',jd:'Build Python dashboards.'}),null);
  assert.match(validateReview({...draft(),criteria:['One']}),/3–5/);
  assert.equal(validateReview(draft()),null);
});
test('general review reports observable document details without a score',()=>{
  const review=analyzeGeneral({...newWorkspace(day).draft,text:'A Person\nExperience\n- Built a dashboard\nSkills\nSQL',domain:'custom',customDomain:'Data science'});
  assert.equal(review.mode,'general');assert.equal(review.bulletCount,1);assert.deepEqual(review.headings,['Experience','Skills']);assert.equal('total' in review,false);
});
test('custom career review compares JD words literally without scoring',()=>{
  const review=analyzeGeneral({...newWorkspace(day).draft,text:'Built a dashboard using Python',jd:'Python and Tableau dashboards',domain:'custom',customDomain:'Analytics'});
  assert.ok(review.sharedTerms.includes('python'));assert.ok(review.jdOnlyTerms.includes('tableau'));assert.equal('total' in review,false);
});
test('recommended actions link weak-resume findings to specific tools',()=>{
  const actions=reviewTasks(result(false));assert.ok(actions.some(a=>a.destination==='pipeline'));assert.ok(actions.some(a=>a.id==='anchoring'&&a.check===2));assert.ok(actions.every(a=>a.title&&a.detail&&a.action));
});
test('unconfirmed example answers never masquerade as a passed gate',()=>{
  const r=result();for(const guide of PLATFORM_GUIDES){const outcome=recruiterOutcome(r,guide.id);assert.equal(outcome.kind,'pending');assert.match(outcome.title,/Confirm/);}
});
test('changing inputs after confirmation marks every platform outcome out of date',()=>{
  const r=result();for(const guide of PLATFORM_GUIDES){const outcome=recruiterOutcome(r,guide.id,{reviewed:true,stale:true});assert.equal(outcome.kind,'pending');assert.match(outcome.title,/Update/);}
});
test('all eight ATS models explain a failed form gate before resume matching',()=>{
  const input=draft();const r=result(true,{application:{...input.application,relocate:false}});
  for(const guide of PLATFORM_GUIDES){const outcome=recruiterOutcome(r,guide.id,{reviewed:true});assert.equal(outcome.kind,'blocked',guide.id);assert.match(outcome.reason,/relocation/i);assert.ok(outcome.next);}
});
test('Zoho distinguishes failed assessment from passing eligibility answers',()=>{
  const input=draft();const r=result(true,{application:{...input.application,assessment:'50'}});
  assert.equal(r.gate.passed,true);assert.match(recruiterOutcome(r,'zoho',{reviewed:true}).title,/assessment below threshold/);
});
test('a confirmed Ashby review references the actual evaluated criteria count',()=>{
  const r=result();assert.equal(recruiterOutcome(r,'ashby',{reviewed:true}).title,`${r.criteria.filter(c=>c.status==='Met').length} of ${r.criteria.length} criteria supported`);
});
test('unknown platform selection falls back to general review with an explanation',()=>{
  assert.equal(platformGuide('unknown').id,'general');assert.ok(platformGuide('unknown').description);assert.equal(PLATFORM_GUIDES.length,9);
});
test('platform-specific outcomes explain different workflow stages',()=>{
  const r=result();
  assert.match(recruiterOutcome(r,'greenhouse',{reviewed:true}).title,/Match · application review/);
  assert.match(recruiterOutcome(r,'workable',{reviewed:true}).title,/disqualifying answer/);
  assert.match(recruiterOutcome(r,'zoho',{reviewed:true}).title,/alignment · pre-screen passed/);
  assert.match(recruiterOutcome(r,'freshteam',{reviewed:true}).title,/rubric/);
});
test('graduate-requisition exception controls the main outcome as well as the details',()=>{
  const r=result();assert.match(recruiterOutcome(r,'workday',{reviewed:true,campus:true}).title,/Not graded/);
  assert.match(recruiterOutcome(r,'workday',{reviewed:true,campus:false}).title,/Simulated grade/);
});

test('provider comparisons use distinct evidence models and independently re-run original and revised text',()=>{
  const revised=draft();
  const original={...revised,text:revised.text.replace('INTERNSHIPS','MY ENGINEERING JOURNEY').replace('ENGINEERING PROJECTS','WHERE I’VE BUILT THINGS')};
  const before=analyze(original),after=analyze(revised);
  const comparison=revisionComparison(before,after);
  assert.notEqual(before.scoringText,after.scoringText);
  assert.ok(comparison.gained>=5);
  assert.ok(comparison.diagnosticGain>0);
  assert.equal(comparison.lost,0);
  const row=id=>comparison.rows.find(item=>item.id===id);
  assert.notEqual(row('greenhouse').beforeScore,row('zoho').beforeScore);
  assert.notEqual(row('freshteam').beforeScore,row('zoho').beforeScore);
  assert.equal(row('workday').beforeScore,0);
  assert.ok(row('workday').score>0);
  assert.equal(row('lever').delta,0);
  assert.equal(row('workable').delta,0);
});
