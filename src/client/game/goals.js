// Grades and the next goal of a run. Pure: no page, no clock and no words of the board.

export const GRADES = ['Trainee', 'Analyst', 'Senior analyst', 'Shift lead', 'Major incident manager'];
/** Points for grades 2 to 5. The numbers come from bots, so look at them again when real scores are there. */
export const GRADE_AT = {
  runbook: { standard: [150, 700, 1500, 3000], relaxed: [150, 700, 1500, 3000] },
  live_queue: { standard: [3000, 10000, 30000, 70000], relaxed: [12000, 30000, 60000, 90000] },
};

/** 1 to 5. @param {string} mode @param {string} pace @param {number} score */
export const gradeOf = (mode, pace, score) => 1 + GRADE_AT[mode][pace].filter((points) => score >= points).length;

/**
 * The goals of a run, lowest first: the four grades, and the own best when it is at least grade 2.
 * @param {string} mode @param {string} pace @param {number | null} best
 * @returns {{ kind: 'grade' | 'best', name: string, at: number }[]}
 */
export function goalsOf(mode, pace, best) {
  const at = GRADE_AT[mode][pace];
  const goals = at.map((points, i) => ({ kind: 'grade', name: GRADES[i + 1], at: points }));
  if (best !== null && best >= at[0]) goals.push({ kind: 'best', name: 'Your best', at: best + 1 });
  return goals.sort((a, b) => a.at - b.at);
}

/**
 * `next` is the lowest goal above `score`, or null at the top. `from` is where its bar begins.
 * `passed` is the highest goal that the step from `before` to `score` has passed, or null.
 */
export function goalAt(goals, score, before = score) {
  const behind = goals.filter((goal) => goal.at <= score);
  return {
    next: goals.find((goal) => goal.at > score) || null,
    from: behind.length ? behind[behind.length - 1].at : 0,
    passed: behind.filter((goal) => goal.at > before).pop() || null,
  };
}
