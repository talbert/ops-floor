import test from 'node:test';
import assert from 'node:assert/strict';
import { GRADES, GRADE_AT, goalAt, goalsOf, gradeOf } from '../../src/client/game/goals.js';
import { MODES, PACES } from './helpers.mjs';

test('each grade starts at its limit, in every mode and pace', () => {
  for (const mode of MODES) {
    for (const pace of PACES) {
      const limits = GRADE_AT[mode][pace];
      assert.equal(limits.length, GRADES.length - 1);
      assert.equal(gradeOf(mode, pace, 0), 1);
      limits.forEach((points, i) => {
        assert.equal(gradeOf(mode, pace, points - 1), i + 1);
        assert.equal(gradeOf(mode, pace, points), i + 2);
      });
    }
  }
});

test('the own best is a goal between the grades, one point above it', () => {
  const goals = goalsOf('live_queue', 'standard', 12000);
  assert.deepEqual(goals.map((goal) => goal.at), [3000, 10000, 12001, 30000, 70000]);
  assert.deepEqual(goals[2], { kind: 'best', name: 'Your best', at: 12001 });
  assert.equal(goals[0].name, 'Analyst');
});

test('no best, or one below the second grade, is no goal', () => {
  for (const best of [null, 0, 149]) assert.equal(goalsOf('runbook', 'standard', best).length, 4);
  assert.equal(goalsOf('runbook', 'standard', 150).length, 5);
});

test('the next goal, where its bar begins, and the goal just passed', () => {
  const goals = goalsOf('live_queue', 'standard', 12000);
  const at = (score, before) => {
    const { next, from, passed } = goalAt(goals, score, before);
    return [next && next.at, from, passed && passed.name];
  };
  assert.deepEqual(at(0), [3000, 0, null]);
  assert.deepEqual(at(2999, 0), [3000, 0, null]);
  assert.deepEqual(at(3000, 2999), [10000, 3000, 'Analyst']);
  assert.deepEqual(at(3500, 3000), [10000, 3000, null]);
  assert.deepEqual(at(12001, 9000), [30000, 12001, 'Your best'], 'the highest of two');
  assert.deepEqual(at(80000), [null, 70000, null]);
  assert.deepEqual(at(80000, 60000), [null, 70000, 'Major incident manager']);
});
