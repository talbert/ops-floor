import test from 'node:test';
import assert from 'node:assert/strict';
import { HANDS, measureLive, measureStops, offerAll } from './bots.mjs';
import { PACES } from './helpers.mjs';

const SEEDS = 200;

test('the server refuses no bot, perfect, quickest or lazy run', () => {
  const { played, refused } = offerAll(SEEDS);
  assert.deepEqual(refused, []);
  assert.equal(Object.keys(played).length, 14);
});

// Wide limits around the table in section 5 of DESIGN.md. If one breaks, the game has become easier or harder.
const FINISH = { standard: [[98, 100], [35, 65], [0, 5], [0, 0]], relaxed: [[98, 100], [98, 100], [75, 97], [0, 15]] };

test('the difficulty is the one of DESIGN.md', (t) => {
  for (const pace of PACES) {
    let before = Infinity;
    HANDS.forEach((hand, i) => {
      const row = measureLive({ pace, hand, seeds: SEEDS });
      t.diagnostic(`${pace} ${hand.rt} ms: ${JSON.stringify(row)}`);
      const [from, to] = FINISH[pace][i];
      assert.ok(row.finish >= from && row.finish <= to, `${pace} ${hand.rt}: ${row.finish} percent finish`);
      assert.ok(row.score[1] < before, 'a slower hand has a lower score');
      before = row.score[1];
    });
  }
});

test('Runbook: the best length to stop at is the limit of the memory', () => {
  // From 8 steps on, one step more pays nearly the same, so chance would decide.
  for (const span of [4, 5, 6, 7]) {
    const means = measureStops({ span, seeds: SEEDS });
    const best = Object.keys(means).reduce((a, b) => (means[b] > means[a] ? b : a));
    assert.equal(Number(best), span, JSON.stringify(means));
  }
});
