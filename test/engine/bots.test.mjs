import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNBOOK } from '../../src/client/game/engine/config.js';
import { HANDS, measureBook, measureChange, measureLive, measureStops, offerAll } from './bots.mjs';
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
      // A busy hour 2 or 3 must not throw out a beginner, who meets HOLD and MAJOR there.
      assert.ok(row.reachHour4 >= 92, `${pace} ${hand.rt}: ${row.reachHour4} percent reach hour 4`);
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

test('Runbook: about as many runs use all changes as before the special changes', () => {
  // Before: 41, 53 and 63 percent.
  for (const [span, from, to] of [[5, 35, 60], [6, 45, 70], [7, 50, 75]]) {
    const [finish] = measureBook({ span, seeds: 400 });
    assert.ok(finish >= from && finish <= to, `memory of ${span}: ${finish} percent`);
  }
});

test('Runbook: in every special change it pays to add a step, and it pays to stop in time', (t) => {
  for (const special of Object.keys(RUNBOOK.special)) {
    const means = Object.values(measureChange({ span: 6, special, seeds: SEEDS })).map(([points]) => points);
    const best = Math.max(...means);
    t.diagnostic(`${special}, stop at 3 to 14: ${means}`);
    assert.ok(best > 1.4 * means[0], `${special}: to close at once is worse`);
    assert.ok(best > 1.2 * means.at(-1), `${special}: to go on for ever is worse`);
  }
});
