import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { html } from '../../scripts/build-web.mjs';

test('the public page is made from the sources as they are now: npm run web', () => {
  assert.ok(readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8') === html, 'docs/index.html is old. Run npm run web.');
});
