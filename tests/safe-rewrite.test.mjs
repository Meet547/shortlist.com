import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSourceBackedDraft} from '../src/safe-rewrite.js';
import {validRevision} from '../src/resume-revision.js';

test('source-backed draft fixes wrapping and order without changing evidence',()=>{
  const original=`Candidate Name
candidate@example.com | +91 9876543210

PROFESSIONAL SUMMARY
Student building Python tools for document
generation.
EXPERIENCE
Research Assistant | Sample Lab
Jan 2025 - May 2025
- Tested 5 samples with a
   Python script.
Second Role | Other Lab
Jun 2025 - Aug 2025
- Documented results.
PROJECTS
Document Tool | 2026
- Built a retrieval pipeline for
   notes.
TECHNICAL SKILLS
Python, retrieval`;
  const draft=buildSourceBackedDraft(original,{target:'AI Engineer',skills:['Python','API integration'],projectsFirst:true});
  assert.notEqual(draft,original);
  assert.equal(validRevision(original,'',draft),true);
  assert.ok(draft.indexOf('PROJECTS')<draft.indexOf('EXPERIENCE'));
  assert.match(draft,/Target role: AI Engineer \| Python/);
  assert.doesNotMatch(draft,/API integration/);
  assert.match(draft,/Tested 5 samples with a Python script\./);
  assert.match(draft,/Second Role \| Other Lab\nJun 2025/);
  assert.match(draft,/candidate@example\.com \| \+91 9876543210/);
});

test('empty or unsupported source does not produce a fabricated rewrite',()=>{
  assert.equal(buildSourceBackedDraft(''),'');
  const source='Candidate\nProject completed in 2025.';
  const draft=buildSourceBackedDraft(source,{target:'AI Engineer',skills:['Python']});
  assert.doesNotMatch(draft,/Python/);
  assert.equal(validRevision(source,'',draft),true);
});
