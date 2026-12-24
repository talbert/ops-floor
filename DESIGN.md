# Ops Floor: design and build contract

Version 2 of the rules, called season 2: `engine_version` 2. Season 1 is version 1. This file is the only source for the three builders. If code and this file disagree, this file wins. If this file is silent, choose the smallest thing that works and list it in your report.

**Title:** Ops Floor
**Pitch:** Run a shift on a floor of twelve services: follow the runbook from memory, then clear the live queue before time runs out.

## 1. What was chosen, and what was cut

The base is the concept "Ops Floor": keep your points or risk them, and a queue where fixing the cause pays. From "Keep the Lights On" come: undoing a failed change in reverse order, the grid of services from foundation to front door, the Relaxed pace, and the "It was DNS." line.

Cut from version 1. Do not build: a live comparison with your best, input type boards, outages that spread through dependencies, change freeze windows, hold-to-press, weak squares, a game board inside UI Builder components, music, server replay of a run, links from a score to its record.

**Originality.** Every name, picture, sound, rule and number here is our own and comes from ITSM. Do not add characters, food, animals, bombs, a floor-pad picture, pixel art or music. Do not name or refer to any other game in code, text or comments.

## 2. The twelve squares

Four across, three down. `square` is always the number 0 to 11, row by row from the top left. The rows go from what people use (top) to what everything stands on (bottom). The order has no effect on the rules.

| square | code | Name on the square | Key (`event.code`) | Pictogram, 32 px grid, 1 px ink stroke | Tone (Hz) |
|---|---|---|---|---|---|
| 0 | `website` | Website | Q (`KeyQ`) | browser window with one line of text | 587.33 |
| 1 | `email` | Email | W (`KeyW`) | envelope | 659.25 |
| 2 | `payroll` | Payroll | E (`KeyE`) | sheet of paper with a column of figures | 783.99 |
| 3 | `service_desk` | Service Desk | R (`KeyR`) | headset | 880.00 |
| 4 | `server` | Web Server | A (`KeyA`) | rack unit with two slots | 329.63 |
| 5 | `dns` | DNS | S (`KeyS`) | signpost with two arms | 392.00 |
| 6 | `database` | Database | D (`KeyD`) | cylinder with two bands | 440.00 |
| 7 | `sign_in` | Sign-in | F (`KeyF`) | key | 523.25 |
| 8 | `power` | Power | Z (`KeyZ`) | plug | 196.00 |
| 9 | `network` | Network | X (`KeyX`) | three joined nodes | 220.00 |
| 10 | `storage` | Storage | C (`KeyC`) | stacked drawers | 261.63 |
| 11 | `directory` | Directory | V (`KeyV`) | open book with a tab | 293.66 |

## 3. Pace

`standard` or `relaxed`. In Relaxed, every time in sections 4 and 5 is `Math.round(value * 1.5)`, except the values marked **fixed**. Points do not change. Each pace has its own score lists.

## 4. Mode 1: Runbook (`runbook`)

Rules shown to the player:

> Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more. A wrong press fails the change. Then back out to save half: leave out the newest step and press the others, last one first. Two changes have a rule of their own.

**A run is 6 changes. It ends when all 6 are used, or at the third failed change.** A failed change uses one of the 6.

1. Changes 1 to 6 start with a new random runbook of 3, 3, 4, 4, 5 and 5 steps. The same square never comes twice in a row.
2. The steps play. Then the player repeats all of them. Each correct press restarts the press clock. After the first clean run of a change, the older steps play fast and only the newest one plays at the normal speed.
3. A clean run adds points to **At risk**. The player then chooses, with no time limit:
   - **Close the change:** At risk moves to **Kept**.
   - **Add a step:** one random step goes on the end, and the whole runbook plays again.
4. A clean run of 16 steps closes the change by itself.
5. A wrong press or a timeout fails the attempt. The right square is shown for 1000 ms.
   - If At risk is 0, the change fails.
   - If At risk is more than 0, the player **backs out** the last clean runbook. That is the current runbook without its newest step, pressed in reverse order. It is not played again. If all presses are right, half of At risk (rounded down) moves to Kept. If not, At risk is lost. The change counts as failed in both cases.

**Special changes**

Two of the changes 2 to 5 are special. The seed alone draws which two, and two different rules. So all players of a seed get the same, also on the daily board. Each change also has its own row of random steps from the seed, so it does not matter how far a player went before.

| `special` | Line for the player | Rule |
|---|---|---|
| `rollback` | Rollback drill. Press the steps in reverse. | The runbook is pressed from the last step to the first. The back out stays as it is: the older steps, last one first |
| `copy_paste` | Copy and paste. Every second step is the same. Half points. | Steps 2, 4, 6 and so on are one square. The change starts with one step more. A clean run pays half |
| `undocumented` | Not documented. Each step is shown only once. | After a clean run only the new step plays, at its normal speed. All steps must be pressed |
| `emergency` | Emergency change. Double points, but a miss loses them all. | A clean run pays double. There is no back out |

Before the first run of a special change there are 1200 more, so the player can read its line. The rule ends with its change.

**Times (ms), for a runbook of `n` steps**

| What | Value |
|---|---|
| Before the first step plays | 600, and 1800 for the first run of a special change |
| A step is lit | `max(280, 500 - 20 * (n - 3))` |
| Gap after every step, the last one too | `max(120, 160 - 5 * (n - 3))` |
| A step that the player has already repeated in this change | 240 lit, 100 gap. In `undocumented` it does not play |
| From the last gap to "Your turn" | 200 |
| Time for each press | `max(1500, 3000 - 100 * (n - 3))` |
| The right square is shown after a miss | 1000 |
| Back out card, before input opens | 1500 |
| Time for each back out press | press time for the back out length `n - 1`, plus 1000 |
| Choice ignores input at first | 400, **fixed** |
| Pause after a closed or failed change | 1000 |

Presses outside the input phases do nothing and cost nothing.

**Points.** A clean run gives `10 * n * multiplier`. The multiplier goes by the length: 3 steps x1, 4 x2, 5 x3, 6 x4, 7 or more x5. So longer runbooks pay more, also when a change starts with more steps. From 3 steps on that is 30, 80, 150, 240, 350: 850 in all. In change 6 and in an emergency change all points are double, and in copy and paste they are half. The final score is Kept only.

**Why the choice is real.** From `test/engine/bots.mjs`, a simulated player with a memory of 6 steps: always closing at once gives at most 830. Adding until 6 and then closing gives about 1850 on average, and one step more or less gives less. Never closing gives about 450. In each special change, too, adding pays more than closing at once, and going on for ever pays less (`bots.test.mjs`). The bots use all changes in 48, 60 and 65 percent of the runs with a memory of 5, 6 and 7 steps. Without special changes it was 41, 53 and 63. A usual run takes 1 to 3 minutes.

## 5. Mode 2: Live Queue (`live_queue`)

Rules shown to the player:

> Press each ticket once for each dot, before its time runs out. Leave HOLD squares alone. You have 5 marks of error budget. At zero, the shift ends.

**A shift is 8 hours. An hour lasts 15000 ms, so a shift is 120 seconds** (180 in Relaxed).

| Kind | Look | Presses | Time limit in hour `h` (ms) | If it runs out | From hour |
|---|---|---|---|---|---|
| `incident` | solid ink, word INCIDENT, 1 dot | 1 | `2800 - 140 * (h - 1)` | budget -1 | 1 |
| `hold` (planned maintenance) | striped, dashed border, word HOLD, no dots | none | 1800 | it leaves, no cost | 2 |
| `major` | solid ink, double frame, word MAJOR, 3 dots | 3 | incident limit + 600 | budget -2 | 3 |
| `problem` | white, 4 px ink frame, word PROBLEM, 5 dots | 5 | 6000 | becomes a `major` on that square, no cost yet. The streak falls one level and that `major` earns 0 points | 5 |

A limit is fixed when the ticket opens, from the hour at that moment. Each press takes away one dot. The dots left stay as they are when the player goes elsewhere.

**New tickets**

- The first tries to land at 700. After each try, the next is due `800 - 55 * (h - 1)` later, with `h` the hour of the try that just happened.
- A try is skipped when `min(6, 1 + ceil(h / 3))` or more tickets are on the board (all kinds count), or when no square is free. The next is still scheduled.
- A square is free when it holds nothing and at least 600 (**fixed**) have passed since its last ticket left. All free squares are equally likely.
- Mix of incident / major / hold in percent: hour 1: 100/0/0. Hour 2: 85/0/15. Hours 3 to 5: 72/10/18. Hours 6 to 8: 63/12/25. A special hour can have its own.

**Special hours**

Hours 4, 6 and 7 each draw one special hour from the seed alone, so all players of a seed get the same. None comes twice in a run.

| `special` | Rule |
|---|---|
| `dns` | 40 of 100 new tickets try to land on DNS (square 5). A ticket closed on DNS in this hour pays three times |
| `patch_night` | Mix 45/10/45. A HOLD that is on the board at the start of this hour or opens in it, and is left alone, pays 100, times the multiplier of the meter, also when it leaves after the hour |
| `monday` | Mix 100/0/0. Each HOLD on the board goes away at the start of the hour. The time to the next ticket is x1.1 |
| `vip` | Mix 50/35/15. The time to the next ticket is x1.35 |

**Busy hours.** In a third of the seeds hour 2 is busy, in a third hour 3, and in a third neither. A busy hour has a hot service, drawn from the seed: `mail_storm` (Email), `payday` (Payroll) or `reset_day` (Sign-in). 40 of 100 new tickets try to land on it, and a ticket closed on it in this hour pays double. HOLD and MAJOR are new in these hours, so a busy hour asks nothing new: a HOLD never lands on the hot service (one from the hour before can still stand there, and a HOLD never shows that its service pays more), and the words about the new kind of ticket come first in the same line.

No new ticket lands in the first 1200 of a special or busy hour and of hour 8, so the player can read the name of the hour.

**Problems**

- One problem per hour, in hours 5 to 8. It is due 6000 into the hour. It lands on the free square where the most `incident` tickets have landed since the start or since its last fix. In a tie, the lowest square number wins. If no square is free, try again every 100 until the hour ends. It ignores the limit on tickets on the board.
- **Fixing it brings quiet:** the next new ticket comes no sooner than 2000 after the fix, and the incident count of that square goes back to 0. This is the lesson of the mode: fix the cause and the queue slows down.

**Error budget**

- It starts at 5, which is the most it can be. It never shows below 0. At 0 the shift ends at once.
- Pressing a HOLD: budget -1, and the item leaves.
- A miss, a pressed HOLD or a lost PROBLEM costs one level of the multiplier: the streak falls to the start of the level below. From x5 to 45, from x4 to 25, from x3 to 10, from x2 or x1 to 0.
- An hour with no loss gives 200 points and 1 mark back (never above 5).
- Pressing an empty square: all input is ignored for 300 (**fixed**). No budget or streak is lost. Presses during the lock do nothing and do not make it longer.
- A press within 200 (**fixed**) after a ticket left that square does nothing.

**Points.** `share` = time left / time limit at the closing press.

- Incident: `50 + floor(50 * share)`. Major: `200 + floor(100 * share)`. Problem: 250.
- Closing a ticket adds 1 to the streak first. Then the points are multiplied: x1 up to a streak of 9, x2 from 10, x3 from 25, x4 from 45, x5 from 75.
- The meter shows the multiplier of the next ticket, so it changes at a streak of 9, 24, 44 and 74.
- Tickets closed in hour 8 pay double. Hour 8 is never a special hour.
- Not multiplied: clean hour 200; shift complete 5000, plus 1000 for each mark left. The clean hour of hour 8 is settled first.

**At the end of hour 8** everything still on the board leaves with no cost.

**Expected results, from bots and not from people.** `node test/engine/bots.mjs 3000` prints these again. 600 runs for each row, Standard pace:

| Reaction | Complete the shift | Middle score | Middle length | Reach hour 4 |
|---|---|---|---|---|
| 450 ms | 100 % | 88,800 | 120 s | 100 % |
| 600 ms | 55 % | 57,500 | 120 s | 100 % |
| 800 ms | 0 % | 24,600 | 96 s | 100 % |
| 1100 ms | 0 % | 7,000 | 60 s | 97 % |

In Relaxed the 800 ms bot completes 89 % and the 1100 ms bot 3 %. A perfect player gets about 115,000. All numbers must sit in `config.js`, so they can be tuned after real play.

**Grades, in both modes.** `src/client/game/goals.js` has the points for each grade. They are for the player only and are not stored.

| Grade | Runbook, both paces | Live Queue, Standard | Live Queue, Relaxed |
|---|---|---|---|
| Trainee | 0 | 0 | 0 |
| Analyst | 150 | 3,000 | 12,000 |
| Senior analyst | 700 | 10,000 | 30,000 |
| Shift lead | 1,500 | 30,000 | 60,000 |
| Major incident manager | 3,000 | 70,000 | 90,000 |

## 6. Screens and text

One frame, five screens. Text is exact. All of it lives in `text.js`.

1. **Start.** Title "Ops Floor". Two boxed choices: **Runbook** ("Memory. 6 changes.") and **Live Queue** ("Speed. 8 hours in 2 minutes."). Two boxed choices: **Standard**, **Relaxed** ("All times are half as long again."). The rules of the chosen mode. Button **Start**.
2. **Play.** Top bar, status line, board, and the bottom bar with **Pause** and **Sound: on** / **Sound: off**.
   - Runbook top bar: Change 2 of 6, Failed 1 of 3, Steps 4 of 6, At risk 150, Kept 850, Next x4.
   - Live Queue top bar: Hour 3 of 8, Error budget (5 square marks and the text "4 of 5"), Streak 12, x2, Score 4,310. The word QUIET shows during quiet time.
   - Choice in Runbook: **Close the change (1)** "Keep 150." and **Add a step (2)** "Next clean run: 240."
   - Live Queue, at the start of an hour with a new kind: hour 2 "New: HOLD is planned maintenance. Do not press." Hour 3 "New: a MAJOR needs 3 presses." Hour 5 "New: fix a PROBLEM to quiet the queue." A busy hour 2 or 3 adds a sentence, such as "Payday: Payroll pays double." Hours 4, 6 and 7 name their special hour, and hour 8 says "Last hour. Double points." It shows in the status line. It never stops play. After a pause the line says all of it again.
   - Live Queue, now and then: a joke when a ticket closes, such as "DNS closed. It was DNS." It comes only when the line has said the same for 5 seconds, that line is not a rule, and no MAJOR or PROBLEM is open. It is not read out, and no other message waits for it.
3. **Paused.** The board is hidden. "Paused." Buttons **Resume** and **Leave run** ("The score is not saved."). Resume counts 3, 2, 1 and then the clock runs.
4. **End.**
   - Heading by `endReason`: `all_changes_used` "All changes used. Shift handed over." `three_failed` "Three failed changes. The change board wants a word." `shift_complete` "Shift complete. Handover signed." `budget_spent` "Error budget spent. The next team takes over."
   - Score, your best, rank, and three facts. Runbook: changes closed, longest clean runbook, points lost by adding a step. Live Queue: hours finished, problems fixed, longest streak.
   - One lesson. The first line that fits:
     - Runbook: `lostByAdding > score` "You lost {n} points by adding a step. Close sooner." Then `backoutsSaved > 0` "A good back out saved {n} points." Then `changesFailed == 0` "No failed changes. Try one more step next time." Otherwise "Say the names in your head. It helps."
     - Live Queue: `problemsEscalated > 0` "{n} problems became major incidents. Fix the cause first." Then `holdsPressed >= 2` "You pressed planned maintenance {n} times. Leave HOLD alone." Then `worstSquare == 5` "It was DNS." Then `worstSquare` is set "{name} cost you the most budget." Otherwise "Clean shift. Nobody will notice. That is the job."
   - Save line: "Saving the score." then "Score saved." or "Score saved. Your best so far." If it fails: "The score was not saved." with the reason and **Save again**.
   - Buttons **Play again** (same mode and pace) and **Change mode**.
5. **Practice notice.** If no run id can be issued, the game still starts with a local seed. The status line says "Practice run. The score will not be saved." The End screen says it again. Nothing is sent.

Use "1 problem became a major incident" and similar for the number 1. Numbers use `toLocaleString('en-US')`.

## 7. Controls

| Input | Does |
|---|---|
| Q W E R / A S D F / Z X C V | Press that square, by key position (`event.code`) |
| Arrow keys, then Space or Enter | Move the focus on the board, press the focused square |
| Mouse, pen, touch | Press on `pointerdown`. Several fingers work. |
| 1 / 2 (number row or keypad) | Close the change / Add a step |
| Esc or P | Pause, resume |
| M | Sound on or off |

- Listen on `document` in the frame. Ignore `event.repeat` and any key with Ctrl, Alt or Cmd. Call `preventDefault` only for keys the game uses.
- The squares are real `<button>` elements with one tab stop (roving `tabindex`). A `click` that follows a handled `pointerdown` or key must not press twice. A `click` with no earlier pointer or key event, as a screen reader sends, must press once.
- Keys reach the game only when the frame has focus. **Start** is inside the frame and moves focus to the board. Loss of window focus or a hidden tab pauses the game.
- `touch-action: manipulation` on the board. No text selection. Smallest square: 64 by 64 px.

## 8. Sound

Web Audio only, no files. The `AudioContext` is made inside the click on **Start**, never earlier. Master gain 0.15. Every tone has a 5 ms rise and a 60 ms fall. The Sound setting is kept.

| Moment | Sound |
|---|---|
| Step lit, correct press | the tone of the square, triangle wave, step length up to 250 ms |
| Runbook clean, change closed | 440 then 660 Hz, sine, 90 ms each |
| Wrong press, budget loss | 110 Hz, square wave at half gain, 220 ms |
| Incident closed | tone of the square, 80 ms |
| Major closed | tone of the square twice, 70 ms each |
| Problem fixed, quiet starts | 523, 392, 262 Hz, sine, 120 ms each |
| Problem opens | 262 Hz, triangle, two 100 ms pulses |
| Run ends | 392 then 262 Hz, sine, 200 ms each |

Sound is never the only sign of anything.

## 9. Look

Follow the personal design system. Copy the token values into `game.css` as custom properties, light and dark. Rules that matter here:

- Paper, ink, 1 px rules, radius 0, no shadow, no gradient look. The HOLD stripes are hard-edged lines in `--rule-faint`, with the word on a plain paper patch.
- Font: `"Source Sans 3", "Segoe UI", sans-serif`. No font files ship. Sizes 12, 14, 16, 20, 28 only. Tabular figures for all counts.
- A lit step is inverted: ink ground, paper picture and name. This is the selection look of the system.
- Ultramarine `--accent` has one job: the last block of a time bar, with the word LATE. Red `--alarm` has one job: a miss, with the word WRONG or MISSED on the square, and a lost budget mark, which is also drawn as an empty box. The right square after a miss has a 4 px ink frame and the words THIS ONE. No other color.
- In Live Queue the engine sends no `right` or `wrong` state. The view shows WRONG (a HOLD was pressed) or MISSED (a ticket ran out) on that square for 400 ms, from the events. If a new ticket opens there first, the ticket wins.
- Time is a bar of 4 blocks that go out one by one. No smooth bar.
- Focus is a 2 px ink outline with a 2 px offset. It must differ from a lit square.
- **Motion exception.** The system says no motion that the reader did not cause. The game needs squares to change by themselves. That is the only exception: squares change state in one step. Nothing slides, shakes, zooms or pulses. A closed ticket may show an inverted flash of 120 ms. With `prefers-reduced-motion: reduce` that flash is off. No rule or time changes.
- **Size.** The frame is 660 px high. From 720 px wide, the whole Play screen must fit in 660 px with no scrolling: squares 128 px high, 8 px gaps. Below 720 px, squares are 96 px high. It must work at 390 px wide.
- Commands are plain verbs. No emoji. No icon without a word.

## 10. Accessibility

- One status line: `role="status"`, `aria-live="polite"`, always visible. At most one message per 1000 ms. The newest important one wins: run end, then budget loss, problem or major, new hour, the rest.
- In Runbook, a second hidden live region (`aria-live="assertive"`) says each step as it lights: "1, DNS". Relaxed pace gives more time to hear it.
- Each square's accessible name is its name, its state and the presses left: "DNS, major, 2 presses left".
- Every state has a word and a shape as well as ink or color.
- WCAG AA contrast in light and dark. All functions work by keyboard.
- Honest limit, stated on the How to play page: Live Queue needs quick sight and hands, and a screen reader cannot keep up with it. Runbook in Relaxed pace is the mode for screen reader players.

## 11. Data

Scope `x_906694_opsfloor`. Two tables. Neither extends another table. Both have `number` with `autoNumber`.

**`x_906694_opsfloor_run`** ("Ops Floor Run", prefix `OFR`): one row for each run id the server issues. `accessibleFrom: 'package_private'`, `allowWebServiceAccess: false`.

| Field | Type | Notes |
|---|---|---|
| `number` | string 40 | automatic |
| `run_id` | string 32 | mandatory, **`unique: true`**, from `gs.generateGUID()` |
| `player` | reference `sys_user` | mandatory, from the session |
| `mode` | choice | `runbook`, `live_queue` |
| `pace` | choice | `standard`, `relaxed` |
| `seed` | integer | 1 to 2147483646 |
| `started_at` | date/time | server time |

**`x_906694_opsfloor_score`** ("Ops Floor Score", prefix `OFS`): one row for each finished run. Display field `number`. `accessibleFrom: 'public'`, `actions: { read: true, create: false, update: false, delete: false }`, `allowWebServiceAccess: true`, so the UI Builder look-up can read it.

| Field | Type | Notes |
|---|---|---|
| `number` | string 40 | automatic |
| `run_id` | string 32 | mandatory, **`unique: true`**. A plain string, not a reference, so old run rows can go. |
| `player` | reference `sys_user` | copied from the run row |
| `mode`, `pace` | choice | copied from the run row |
| `score` | integer | |
| `best_length` | integer | Runbook: longest clean runbook. Live Queue: 0. |
| `hours_finished` | integer | Live Queue: 0 to 8. Runbook: 0. |
| `budget_left` | integer | Live Queue: 0 to 5. Runbook: 0. |
| `end_reason` | choice | the four values of section 6 |
| `duration_ms` | integer | play time without pauses |
| `engine_version` | integer | The season: 1 for the first rules, 2 for these. Old rows stay as they are |

**Why a repeated submit cannot make a second row.** A submit is one insert into `x_906694_opsfloor_score`. The unique index on `run_id` lets the first through and refuses every other, also when two arrive at the same moment. The server never relies on "look, then insert". It looks first only to give a quick answer. A trial build with SDK 4.14.2 wrote `unique="true"` for a column with `unique: true`. That the installed database has the index must be checked after the install.

**Role.** One role: `x_906694_opsfloor.player`, which contains `canvas_user`. It may open the experience, play, save its own scores and read all scores. An admin passes every rule below.

| ACL | Name or table | Operation | Role |
|---|---|---|---|
| `ux_route` | `x.906694.ops-floor.*` | read | player |
| `ui_page` | `x_906694_opsfloor_game` | read | player |
| `rest_endpoint` | `x_906694_opsfloor_api` | execute | player |
| `record` | `x_906694_opsfloor_score` and `x_906694_opsfloor_score.*` | read | player |
| `record` | `x_906694_opsfloor_score` | create, write, delete | admin |
| `record` | `x_906694_opsfloor_run` | read, create, write, delete | admin |

Players never write to a table directly. Only the REST scripts do.

Limit: the score is worked out in the browser. The checks stop impossible scores and double saves, not a careful cheat. The How to play page says "for fun only".

## 12. CONTRACT: files and owners

Each file has one owner. Do not edit another owner's file. If you need one that is not there yet, make a stand-in in a temporary copy outside the project.

```
DESIGN.md                                  (fixed)
package.json, now.config.json, .gitignore  C
src/tsconfig*.json, src/server/tsconfig.json, src/client/tsconfig.json  C
src/client/game/engine/index.js            A   the only file others import
src/client/game/engine/config.js           A   all numbers of sections 3 to 5
src/client/game/engine/rng.js              A
src/client/game/engine/runbook.js          A
src/client/game/engine/live-queue.js       A
src/client/game/goals.js                   A   grades and the next goal
test/engine/*.test.mjs                     A
src/client/game/index.html                 B
src/client/game/main.js                    B   puts the parts together, holds the screen state
src/client/game/clock.js                   B
src/client/game/view.js                    B
src/client/game/input.js                   B
src/client/game/sound.js                   B
src/client/game/api.js                     B
src/client/game/text.js                    B
src/client/game/squares.js                 B   section 2 as data, with the SVG pictograms
src/client/game/game.css                   B   imported by main.js
test/client/*.test.mjs                     B
src/server/score-api.ts                    C   REST handlers
src/server/score-rules.js                  C   pure checks of section 15, no Glide
src/fluent/tables.now.ts                   C
src/fluent/security.now.ts                 C   role and ACLs
src/fluent/api.now.ts                      C
src/fluent/game-page.now.ts                C   UiPage()
src/fluent/experience.now.ts               C   app config, registry, page properties
src/fluent/page-play.now.ts                C
src/fluent/page-scores.now.ts              C
src/fluent/page-how-to-play.now.ts         C
test/server/*.test.mjs                     C
README.md                                  C   build, install and check steps, no alias name
```

All client files are plain ES modules in JavaScript with JSDoc types. No library. No network asset. Tests use only `node:test` and `node:assert`: `node --test "test/**/*.test.mjs"`.

## 13. CONTRACT: the engine (owner A)

Pure and deterministic. No DOM, no timer, no `Date`, no `performance`, no `Math.random`, no global state. Time and seed come in as arguments. State is plain JSON data. **No function changes its input.** `advance` may return the same state object when nothing happened.

```js
// src/client/game/engine/index.js
export const ENGINE_VERSION = 2;
export function createRun({ mode, pace, seed })   // -> state, at time 0
export function advance(state, t)                 // -> { state, events }
export function press(state, square, t)           // -> { state, events }
export function choose(state, choice, t)          // -> { state, events }   choice: 'close' | 'extend'
export function view(state, t)                    // -> View (read only, no events)
export function result(state)                     // -> Result, or null while the run is on
```

- `t` is whole milliseconds of play time since the run began, without pauses. A `t` lower than the last one counts as the last one.
- `createRun` throws a `TypeError` for an unknown mode or pace, or a seed that is not a whole number from 1 to 2147483646. `press` ignores a square that is not 0 to 11. After the end, all calls return no events.
- `press` and `choose` first do everything due **at or before** `t`, then act. So a press exactly at the limit is too late. Those earlier events come first in the returned list.
- **The step size must not matter.** One `advance(state, 120000)` gives the same state and the same events as 16 ms steps. Handle due things in time order, each at its own due time. At the same time, the order is: quiet ends, tickets that run out (lowest ticket id first), end of hour or shift, problem, new ticket.
- Random numbers: `mulberry32`, with its state kept in the run state. For seed 1 the first three values are `0.6270739405881613`, `0.002735721180215478`, `0.5274470399599522`. Pick from a list with `floor(value * length)`. The number and order of draws are A's choice, and must not depend on the step size.

**Events.** `{ type, at, ...fields }`, in time order. `at` is play time in ms.

| type | Fields |
|---|---|
| `change_started` | `change, length, last, special` (`last` is true in change 6; `special` is a name of section 4 or null) |
| `playback_started` | `length, shown, special` (`shown` = how many of the steps light up) |
| `step_lit` | `square, index, length, ms` (`index` from 0, `ms` = how long it is lit) |
| `step_unlit` | `square, index` |
| `your_turn` | `length, kind, special` (`kind` is `forward` or `backout`) |
| `press_ok` | `square, index, length` |
| `run_clean` | `length, points, atRisk, multiplier` |
| `choice_open` | `atRisk, nextLength, nextPoints` |
| `change_closed` | `change, gained, kept, auto` |
| `press_wrong` | `square` (null for a timeout), `correct, cause` (`wrong`, `timeout`) |
| `backout_started` | `length, atRisk` |
| `change_failed` | `change, saved, lost, failed` |
| `hour_started` | `hour, special, last, newKind` (`special` is a name of section 5 or null; `last` is true in hour 8; `newKind` is `incident` at hour 1, `hold` at 2, `major` at 3, `problem` at 5, else null) |
| `hour_clean` | `hour, points, budget` |
| `ticket_opened` | `id, square, kind, presses, limitMs` |
| `ticket_hit` | `id, square, kind, left` (not sent for the closing press) |
| `ticket_closed` | `id, square, kind, points, streak, multiplier` (`points` already holds the multiplier, the three times of DNS, the double of a busy hour and the double of the last hour) |
| `ticket_lapsed` | `id, square, kind, cost, budget` |
| `hold_cleared` | `id, square, points` (0 outside patch night; on Monday it comes before `hour_started`) |
| `hold_pressed` | `id, square, cost, budget` |
| `problem_escalated` | `id, square` (a `ticket_opened` for the new major follows) |
| `quiet_started` | `untilMs` |
| `quiet_ended` | none |
| `empty_pressed` | `square, lockUntilMs` |
| `run_ended` | `endReason, score` (always the last event) |

After a miss, `press_wrong` comes at once. `backout_started` or `change_failed` comes when the 1000 ms are over. A back out with all presses right sends `change_failed` with `saved` above 0. `run_ended` has the same `at` as the event that caused it.

**View.**

```js
{
  mode, pace, t, score,          // score: kept points in Runbook
  phase,                         // runbook: 'lead' | 'playback' | 'ready' | 'input' | 'choice' | 'reveal'
                                 //          | 'backout_lead' | 'backout_input' | 'gap' | 'ended'
                                 // live_queue: 'running' | 'ended'
  acceptsPress,                  // boolean, false during the 300 ms lock too
  squares: [ /* 12 of */ {
    state,                       // 'idle' | 'lit' | 'right' | 'wrong' | 'incident' | 'major' | 'hold' | 'problem'
    pressesLeft, pressesTotal,   // 0 when not a ticket, and for hold
    blocks                       // time blocks left: 1 to 4, or null. ceil(4 * left / limit). null for hold.
  } ],
  runbook: null | { change, changes: 6, failed, maxFailed: 3, length, done, kept, atRisk,
                    multiplier,  // what the next clean run pays, in times: by its length and by the rule of its change, so 0.5 to 10
                    nextPoints,  // points for that run if a step is added; null outside 'choice'
                    saves,       // what a good back out keeps now; 0 in an emergency change
                    special,     // the rule of this change, or null; null between two changes
                    last,        // true in change 6
                    blocks },    // press clock, or null
  live: null | { hour, hours: 8, budget, maxBudget: 5, streak, multiplier,
                 step: { from, next },  // the streaks at which the meter changes; next is null at x5
                 special, hotSquare,    // the special or busy hour or null; the square that pays more, or null
                 hotFactor,             // how many times it pays: 3 on DNS, 2 in a busy hour, else 1
                 last, newKind,         // as in `hour_started`: the words after a pause need it
                 quiet }
}
```

`multiplier` in `live` is the one the next close will get. `done` counts correct presses in this attempt.

**Result.**

```js
{
  engineVersion: 2, mode, pace, seed, score, endReason, durationMs,
  bestLength, hoursFinished, budgetLeft,      // 0 where the mode has none
  runbook: null | { changesClosed, changesFailed, lostByAdding, backoutsSaved },  // the last two are points
  live: null | { closed, lapsed, holdsPressed, problemsFixed, problemsEscalated, bestStreak,
                 worstSquare }                // the square with the most budget lost, lowest number in a tie, or null
}
```

`hoursFinished` counts whole hours that ended before the run ended. It is 8 for a complete shift.

**Tests A must write:** step size makes no difference (both modes, both paces, 50 seeds, with a scripted player); inputs are not changed (deep freeze); same seed and inputs give the same result; every number in the tables; a press exactly at the limit; back out success, failure and no back out at At risk 0; the auto close at 16; the three guards (300, 200, 600); problem placement, the change to a major, and quiet; budget cap and end; scores stay inside the limits of section 15 for a perfect player over 1000 seeds.

## 14. CONTRACT: the game page (owner B)

**`index.html`** is read as strict XML and then by Jelly. Keep it to this. Put no other script, style or text in it, and close every tag.

```html
<html class="-polaris" lang="en">
  <head>
    <title>Ops Floor</title>
    <sdk:now-ux-globals></sdk:now-ux-globals>
    <script src="main.js?uxpcb=$[UxFrameworkScriptables.getFlushTimestamp()]" type="module"></script>
  </head>
  <body><div id="opsfloor"></div></body>
</html>
```

`main.js` starts with `import "./game.css";`. A trial build with SDK 4.14.2 bundled the module, its imports and the CSS into one asset. The platform style sheet also loads, so set font, color and margins yourself.

**Exports**

```js
// clock.js   play time without pauses. now() is passed in, for tests.
export function createClock(now)          // -> { start(), pause(), resume(), time(), toPlayTime(stamp), running() }
// input.js
export function attachInput(root, { onPress, onChoice, onPause, onMute })   // -> detach()
//   onPress(square, timeStamp)   onChoice('close' | 'extend', timeStamp)   onPause()   onMute()
// view.js
export function createView(root, handlers)   // -> { showStart(m), showPlay(view), showPaused(m), showEnd(m), say(text), sayStep(text) }
// sound.js
export function createSound()             // -> { unlock(), handle(event), setMuted(bool), muted() }
// api.js
export function createApi({ fetch, token })  // -> { startRun({ mode, pace }), saveScore(runId, result) }
```

- `main.js` runs one `requestAnimationFrame` loop: `advance`, then pass the events to sound and status, then `showPlay(view(state, t))`. Change the DOM only where the view changed.
- Judge a press by its `event.timeStamp`, changed to play time with `toPlayTime`, not by the time of the next frame.
- `api.js` is the only file that uses the network. `token` is a function that returns `window.g_ck`. Send `X-UserToken`, `Content-Type: application/json` and `Accept: application/json`, with `credentials: 'same-origin'`. Give up after 10 seconds.
- `startRun` and `saveScore` never throw. They return `{ ok: true, data }` or `{ ok: false, code, message }`. The code is `result.error.code` from the answer, `network` for no answer, or `http_<status>`.
- `saveScore` turns the engine's Result into the request of section 15. Do not send the player, mode, pace or seed.
- One submit at a time. **Save again** sends the same run id and body. That is safe.
- `localStorage` key `opsfloor.settings`: `{ "muted": false, "mode": "runbook", "pace": "standard" }`. The game must work when storage is blocked.
- Write text with `textContent`, never `innerHTML`.

**Tests B must write:** the clock with pauses; `api.js` with a fake `fetch` (good answer, each error, timeout, retry with the same body); the lesson rules and number words in `text.js`; key map; no double press.

## 15. CONTRACT: the score API (owner C)

Scripted REST, name "Ops Floor API", `serviceId: 'game'`, no version, JSON in and out. Both routes need a login and the ACL `x_906694_opsfloor_api`. The platform wraps each body in `result`.

**Start a run.** `POST /api/x_906694_opsfloor/game/runs`

```json
{ "mode": "runbook", "pace": "standard" }
```

`201`:

```json
{ "result": { "run_id": "32 hex characters", "mode": "runbook", "pace": "standard", "seed": 123456789, "best": 850 } }
```

`best` is the player's best saved score of this season for that mode and pace, or `null`. This call also deletes the player's other run rows of the same mode, so each player has one open run in each mode. A run of the same mode in a second tab can then no longer be saved.

**Save a score.** `POST /api/x_906694_opsfloor/game/runs/{run_id}/score`

```json
{ "score": 850, "duration_ms": 94000, "end_reason": "three_failed", "best_length": 7,
  "hours_finished": 0, "budget_left": 0, "engine_version": 2 }
```

`201` for a new row, `200` for a repeat:

```json
{ "result": { "duplicate": false, "number": "OFS0001001", "score": 850, "best": 850, "is_best": true, "rank": 3 } }
```

`rank` is 1 plus the count of rows with a higher score, same mode, pace and `engine_version`. `is_best` is true when this score equals the player's best of the same `engine_version`. A repeat returns the row that is stored, not the new numbers.

**Numbers of a player.** `shifts` counts the rows of every season. `best` and `latest` are of this season only.

**The plan of a run.** The score row gets the reference to the plan only when the plan is `ready` or `played` at the save. Every player can read a score, and the row shows the name of its plan, so the score of a draft names no plan.

**Errors** have one shape: `{ "result": { "error": { "code": "...", "message": "..." } } }`

| Status | code | When | message |
|---|---|---|---|
| 400 | `invalid_body` | A field is missing, unknown, not a whole number, or not an allowed value | The request is not valid. |
| 404 | `run_not_found` | No such run, or it belongs to someone else | This run was not found. |
| 409 | `run_expired` | The run began more than 2 hours ago | This run is too old to save. |
| 422 | `implausible` | A check below fails | This score does not fit the rules. |
| 500 | `save_failed` | Anything else. Log it with `gs.error`. | The score could not be saved. |

**Order of work for a save**

1. Check the shape of the body. Reject unknown fields, so a sent `player` is refused.
2. Look for a score row with this `run_id`. If it is this player's, return `200` with `duplicate: true`. If it is someone else's, return `run_not_found`.
3. Read the run row by `run_id` **and** `player = gs.getUserID()`. Take player, mode and pace from that row.
4. Check the age, then the rules below.
5. Insert. If the insert returns no sys_id, read the score row again by `run_id`. If it is there now, answer as in step 2. If not, `save_failed`.

**Checks (`score-rules.js`)**

```js
export function checkResult({ mode, pace, elapsedMs, body })   // -> { ok: true } or { ok: false, rule: '<name>' }
```

`elapsedMs` = server time now minus `started_at`. `p` = 1, or 1.5 for Relaxed. All values are 0 or more.

- `duration_ms <= elapsedMs + 2000`. `engine_version` is 2, so a page that was open before the change of season cannot save.
- **Runbook:** `end_reason` is `all_changes_used` or `three_failed`. `hours_finished` and `budget_left` are 0. `best_length` is 0 or 3 to 16. `score` is at most the highest possible for that length. `duration_ms` is at least the shortest playback time for that length, times `p`.

| best_length | 0 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| highest score | 0 | 90 | 490 | 1690 | 3610 | 6410 | 9610 | 13210 | 17210 | 21610 | 26410 | 31610 | 37210 | 43210 | 49610 |
| shortest time (s) | 0 | 2 | 5 | 8 | 11 | 13 | 14 | 15 | 17 | 18 | 19 | 21 | 22 | 23 | 24 |

- **Live Queue:** `best_length` is 0. `score` is at most the value for the hours finished.
  - `shift_complete`: `hours_finished` 8, `budget_left` 1 to 5, `duration_ms` exactly `120000 * p`.
  - `budget_spent`: `hours_finished` 0 to 7, `budget_left` 0, and `duration_ms` from `hours_finished * 15000 * p` to `(hours_finished + 1) * 15000 * p`, both included.

| hours_finished | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| highest score | 3500 | 14500 | 30000 | 56000 | 75000 | 96000 | 120000 | 160000 | 175000 |

The Runbook row is exact, with the two special changes that are best for it: an emergency in change 2 for the score, and `undocumented` for the time. Its times leave out the fixed 400 ms of the choice, because Relaxed does not make them longer. The Live Queue row is the best of 3000 perfect simulated shifts, both paces, plus 17 to 30 percent. If a number in sections 4 or 5 changes, work these out again: `node test/engine/bots.mjs 3000` prints them, and offers bot, perfect, quickest and lazy runs to the checks. None may be refused.

`duration_ms` also has a floor, times `p`: 28 s for `all_changes_used`, 13.5 s for `three_failed`, and 9 s for `budget_spent`. The fastest simulated runs took 28.9, 13.9 and 9.9 s, with the times of Relaxed divided by 1.5.

**Tests C must write:** each rule at its limit and one past it, for both paces; unknown field; wrong end reason for the mode.

## 16. CONTRACT: UI Page and experience (owner C)

Write path C (Fluent) of the UI Builder prompt, version 1.9. Start from its `fluent_template`: SDK 4.14.3, package name `ops-floor`, app name `Ops Floor`. Make one new `scopeId` and keep it. Every `Record()` gets its own new random 32-hex `Now.ID` key. Never copy a `keys.ts` file from another project.

**UI Page:** `UiPage()` with `endpoint: 'x_906694_opsfloor_game.do'`, `direct: true`, `category: 'general'`, `html` imported from `../client/game/index.html`.

**Experience:** title `Ops Floor`, `sys_ux_page_registry.path` = `ops-floor`, `landing_path` = `play`. Workspace App Shell `c276387cc331101080d6d3658940ddd2` with `parent_app` `c86a62e2c7022010099a308dc7c26022`. Build it as sets A, B and C of the prompt with `Record()`. Do not use `Workspace()`: it adds list and record pages that this app does not need. Add the `sys_ux_registry_m2m_category` row for the Workspaces menu.

| Route type | Address | Page |
|---|---|---|
| `play` | `/x/906694/ops-floor/play` | The game in a frame |
| `scores` | `/x/906694/ops-floor/scores` | High scores |
| `how-to-play` | `/x/906694/ops-floor/how-to-play` | How to play |

**Page properties:** `chrome_header`, `chrome_footer`, `chrome_toolbar`, `chrome_tab`, all of `type` `json`, all with `unique_name`. The toolbar has three items in the group `top`: Play (`home-outline`, 100), High scores (`list-outline`, 200), How to play (`document-outline`, 300), each with the ten keys of the tested item. `chrome_tab` = `{"contextual":[],"newTabMenu":[],"maxMainTabLimit":10,"maxTotalSubTabLimit":30}`.

**Play:** one node, `sn-canvas-iframe` `f0df29af8cbd7a633f5989a7d00bf192`, with `src` `/x_906694_opsfloor_game.do`, `headerLabel` "Ops Floor", `disableSandbox` true. Layout item style `{"height":"660px","width":"100%"}`.

**High scores:** native components only.

- Heading level 1 "High scores", then a Button "Refresh" that sends `REFRESH` to all four look-ups.
- Four blocks in this order: "Runbook", "Live Queue", "Runbook, relaxed pace", "Live Queue, relaxed pace". Each has a level 2 Heading, a header row and a Repeater.
- Each block has one "Look up multiple records" `b997a84053021010cbc2ddeeff7b1228`, `EAGER`: table `x_906694_opsfloor_score`, `encodedQuery` `mode=<mode>^pace=<pace>^engine_version=2`, `orderBy` `score`, `sortType` `desc`, `limit` 10, `returnFields` `player,score,best_length,hours_finished,sys_created_on`.
- Columns: Player, Score, then "Longest runbook" or "Hours finished", then Date. Use Stylized text with `tag` set, and `displayValue` bindings.
- With no rows, show "No scores yet. Be the first." by `isHidden` on the look-up's `results` length.
- `repeatWith` is a key of the Repeater node. Every `overrides.layout` has a `version`.

**How to play:** Heading and Stylized text only. Use this text:

> **Ops Floor.** Twelve services, one shift. For fun only: scores are worked out in your browser.
>
> **Runbook.** Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more. A wrong press fails the change. Then back out to save half: leave out the newest step and press the others, last one first. You have 6 changes. Two of them have a rule of their own, and the board says how. Three failed changes end the run.
>
> **Live Queue.** Press each ticket once for each dot, before its time runs out. INCIDENT: 1 press. MAJOR: 3 presses. PROBLEM: 5 presses, and then the queue goes quiet for 2 seconds. A PROBLEM you leave becomes a MAJOR that earns no points. HOLD is planned maintenance: do not press. You have 5 marks of error budget. An hour with no loss gives one back.
>
> **Keys.** Q W E R, A S D F and Z X C V match the squares. Or use the arrow keys and Space. In Runbook, 1 closes the change and 2 adds a step. Esc pauses. You may pause at any time, also to think. M turns the sound on or off. Click Start first, so that the game gets your keys.
>
> **Pace.** Relaxed makes all times half as long again. It has its own score lists.
>
> **Access.** Live Queue needs quick sight and hands. With a screen reader, play Runbook in Relaxed pace.
>
> **What is true, and what is not.** True: a change is safer when it is small. A back out runs in reverse. A problem is the cause behind incidents, and fixing it brings fewer of them. Planned maintenance is not an incident. Not true: real problems need analysis, not five presses. Real priority comes from impact and urgency. Error budgets come from site reliability engineering, not from classic ITSM.

## 17. Build and finish

- Build offline with `now-sdk build`. Search the log for `ERROR`; the exit code is not enough. If SDK 4.14.3 is not on the computer, a build with an installed 4.14.2 is a fair check. Say which one ran.
- No builder installs, runs a script on, or writes to an instance. No personal name, real company data, computer path with a user name, or alias name in any file.
- Search for em dashes and emoji before you finish. There must be none.
- A read of the developer instance on the day of this design found the scope, the path `ops-floor` and the route ACL name free, company code 906694, and the frame, shell and page template ids present. Check again before the install.

**To check after the install. Offline work cannot prove these:**

1. The database refuses a second score row with the same `run_id`, also for two requests at the same moment.
2. The hand-made experience with the Workspace App Shell shows the three side icons. Tests proved the toolbar in full workspaces only.
3. The game runs in the frame on the **landing** page, takes keys after Start, and plays sound. Tests proved a framed UI Page on a later page only.
4. A user with only the player role can open all three pages, save a score and see player names. A user without it cannot open the experience, the `.do` address or the API.
5. The role contains the platform's own `canvas_user`, not a new role of that name.
6. The platform wraps error bodies in `result` as section 15 says.
7. Two people who did not build it play both modes. Then tune `config.js`.
