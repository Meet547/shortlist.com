import test from 'node:test';
import assert from 'node:assert/strict';
import {compareWriting} from '../src/writing-quality.js';

test('writing checks report actual changes without claiming ATS gains',()=>{
  const before='EXPERIENCE\n- Responsible for testing testing a bracket\n- Hardworking team player';
  const after='EXPERIENCE\n- Tested a bracket\n- Coordinated the test team';
  const comparison=compareWriting(before,after);
  assert.deepEqual(comparison.checks.map(check=>[check.type,check.before,check.after]),[
    ['Weak bullet opening',1,0],['Long bullet',0,0],['Unsupported filler phrase',1,0],['Repeated word',1,0]
  ]);
});
