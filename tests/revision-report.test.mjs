import test from 'node:test';
import assert from 'node:assert/strict';
import {revisionReport} from '../src/revision-report.js';

test('revision report lists measured point and evidence changes',()=>{
  const original={total:42.7,skills:[{TaxonomyID:'python',CanonicalName:'Python',IsOrphanSkill:true}],
    document:{lines:[]},pillars:[{short:'Searchability',items:[{name:'Headline',earned:0,max:2.5}]}],bullets:[{complete:false}]};
  const revised={total:45.2,skills:[{TaxonomyID:'python',CanonicalName:'Python',IsOrphanSkill:false},{TaxonomyID:'cad',CanonicalName:'CAD',IsOrphanSkill:true}],
    document:{lines:[{isHeading:true,section:'TechnicalSkills'}]},pillars:[{short:'Searchability',items:[{name:'Headline',earned:2.5,max:2.5}]}],bullets:[{complete:true}]};
  const report=revisionReport(original,revised);
  assert.equal(report.scoreChanges[0].delta,2.5);
  assert.equal(report.issueChecks[0].status,'fixed');
  assert.deepEqual(report.addedSkills,['CAD']);
  assert.deepEqual(report.newlyDated,['Python']);
  assert.deepEqual(report.headingsAdded,['Technical skills']);
  assert.deepEqual(report.bulletEvidence,{before:0,after:1,beforeTotal:1,afterTotal:1});
});
