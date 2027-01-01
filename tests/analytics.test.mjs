import test from 'node:test';
import assert from 'node:assert/strict';
import {analyticsPage, publicAnalyticsPages} from '../src/analytics.js';
test('analytics only identifies public pages', () => {
  for (const path of Object.keys(publicAnalyticsPages)) {
    assert.equal(analyticsPage(path).page_location, 'https://www.shortlist.work.gd' + path);
  }
  assert.equal(analyticsPage('/reset-password'), null);
  assert.equal(analyticsPage('/auth/confirm'), null);
  assert.equal(analyticsPage('/history'), null);
  assert.equal(analyticsPage('/resume-parser').page_location, 'https://www.shortlist.work.gd/resume-parser/');
});
