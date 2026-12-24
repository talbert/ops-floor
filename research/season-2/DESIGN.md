# Ops Floor, second evening: make it feel like a game

Goal: the most fun and the most playable game that stock UI Builder parts can carry. No custom component, no frame, no raw page.

Files named `plan/...` are in `/private/tmp/claude-501/s/749238442465/scratchpad/plan`. All other paths start at `/Users/talbert/Projects/itsm-floor-game`.

Contents: 1 Order of the changes. 2 Probes. 3 Step 0. 4 Rules. 5 Shared interfaces. 6 Package A. 7 Package B. 8 Package C. 9 Integration. 10 Predicted scores. 11 Left out.

Two rules for everybody. The engine stays pure: no clock, no page, no words. A sign is never only a color, only a sound or only a motion.

---

## 1. Order of the changes

| | Change | What the player feels |
|---|---|---|
| 1 | The board answers | Each press gets a color, a word and a tone on the square itself |
| 2 | One press to play | Lobby, one button, a short count, play |
| 3 | Rules of season 2 | No empty start, special hours, a double finish, and one slip costs one level and not all |
| 4 | Keep or risk | Two large cards: KEEP 380, or TRY FOR 700 |
| 5 | The short chase | Always a next grade, or your own best, with a bar. Handover counts the score up and says how near the next grade is |

This is the order of value. If time ends, stop after a whole change. Change 3 must never go out in part: engine, server and season filter go together. Change 5 needs change 3, because its grades fit only the new points. The three packages below build all five at the same time.

---

## 2. Probes on the instance, before the build is trusted

Do them on a scratch page or by setting properties on the live board, as in `plan/LIVE-FACTS.md`. Already proved there, so not repeated: keyframes, transforms, `::before` and `::after`, a picture as SVG data in `background`, one write for each time bar.

| | Question | Pass | Fallback |
|---|---|---|---|
| 1 | Does a Stylized text that lies over the board let each click through, and does it take no gap? | All 12 squares take a press at the middle and at each corner | Put the frame on `board_stage` as an outline by a node style, and the banner in the status line |
| 2 | Do `:host` rules, `clip-path` signs and `mask` pictures draw in light, dark and at 390 px? | Each sign is seen | Ground and outline on `p`; signs and pictures as SVG data in `background` |
| 3 | Does the time bar go on through a hit on a MAJOR, and stop and go on rightly over a pause? | The bar ends within 50 ms of the end of the ticket | The old four blocks, drawn by css |
| 4 | Does the page parameter `go` start exactly one run: first open, open tab, changed pace, reload? Does the first tone sound? | One run, one row in `x_906694_opsfloor_run`; a reload starts none | Keep the button "Start the shift" on the board |
| 5 | Is the page still quick with the new css? | 95 of 100 writes show within 50 ms (probe P2 of `DESIGN-NATIVE.md` again) | Take out the drawings on idle squares, then the ring |
| 6 | Do INCIDENT and "Service Desk" fit at 980 px and 390 px, also with `glide.ui.accessibility.show_truncated_text` on? | No cut word, no square that takes no press | Smaller font in the narrow rule |
| 7 | Does a second "Look Up User Preferences" resource read `glide.polaris.animation_disabled`? | The value arrives | Only the media rule for less motion |
| 8 | Does Carousel text roll to a new label when its one item changes? | Yes, within 600 ms | Stylized text with no roll |
| 9 | Does Avatar show initials and no presence dot? | Yes | Leave the Avatar out |

Then one test with a person: after one run, can a new player say what HOLD is and why the shift ended? If not, the words are wrong, not the player.

---

## 3. Step 0, by the integrator, before the packages split

So that all three start from the same ground and none waits for another:

1. Copy `plan/final/engine/config.js`, `runbook.js`, `live-queue.js` to `src/client/game/engine/`. Copy `plan/final/server/score-rules.js` and `run-facts.js` to `src/server/`. Copy `plan/final/goals.js` to `src/client/game/goals.js`. (`node plan/final/make.mjs` makes the first five again from the project and stops if a source has changed.)
2. In `src/native/includes/floor-view.js`, function `draw`, add the fields of section 5.2 that do not exist yet, with the empty values written there. Change nothing else.
3. Commit on a branch. Give each builder a separate git worktree of it. The old tests that fail now are the ones that sections 6 to 8 name.

Each builder edits only the files of the own package. Nobody commits files that a script makes: `src/fluent/native/*.now.ts` except `lists.now.ts`. The integrator makes them once, after the merge.

---

## 4. Rules of season 2

These are final. They are in the files of step 0. This section is for the words, the tests and the documents.

### 4.1 Runbook

| | Now | New |
|---|---|---|
| First length of changes 1 to 6 | 3 to 8 | 3, 3, 4, 4, 5, 5 |
| Multiplier of a clean run | by the number of clean runs in the change | by the length: 3 steps x1, 4 x2, 5 x3, 6 x4, 7 or more x5 |
| Points | 10 x length x multiplier | the same, and double in change 6 |
| Lead, ready, between changes | 800, 300, 1200 ms | 600, 200, 1000 ms |
| A lit step | 600 - 25 for each step | 500 - 20 for each step, at least 280 |
| The gap | 200 - 5 for each step | 160 - 5 for each step, at least 120 |
| Steps that the player has already repeated | the same speed | 240 ms lit, 100 ms gap. The newest step keeps the normal speed |

Why by length: with short starts, a multiplier by count would pay the player for starting low. "Longer runbooks pay more" is one short rule. The fast replay has one flash each 340 ms, below three a second.

### 4.2 Live Queue

| | Now | New |
|---|---|---|
| First ticket | 1000 ms | 700 ms |
| Next ticket | 1100 - 90 for each hour | 800 - 55 for each hour |
| Limit of an INCIDENT | 2200 - 160 for each hour | 2800 - 140 for each hour |
| Tickets on the board | 2, one more each 2 hours, at most 6 | 1, one more each 3 hours, at most 6 |
| INCIDENT and MAJOR of 100, hours 3 to 5 / 6 to 8 | 75, 10 / 65, 12 | 72, 10 / 63, 12 |
| New kinds | INCIDENT 1, HOLD 2, MAJOR 3, PROBLEM 4 | INCIDENT 1, HOLD 2, MAJOR 3, PROBLEM 5 |
| Quiet after a fixed PROBLEM | 3000 ms | 2000 ms |
| Multiplier | x2 at 10, x3 at 25 | also x4 at 45, x5 at 75 |
| A miss, a pressed HOLD, a lost PROBLEM | streak 0 | the streak falls to the start of the level below: x5 to 45, x4 to 25, x3 to 10, x2 to 0 |
| Hour 8 | x1 | tickets pay double |
| A complete shift | 1,000 and 200 for each mark | 5,000 and 1,000 for each mark |

Hours 4, 6 and 7 each draw one special hour from the seed. None comes twice in a run. No new ticket opens in the first 1,200 ms of a special hour and of hour 8, so the player can read the name.

| `special` | Rule |
|---|---|
| `dns` | 40 of 100 new tickets try to land on DNS (square 5). DNS pays x3 |
| `patch_night` | 45 INCIDENT, 10 MAJOR, 45 HOLD. A HOLD of this hour that the player leaves alone pays 100 x the multiplier of the meter |
| `monday` | Only INCIDENT, and each HOLD on the board goes away first. Next ticket x1.1 |
| `vip` | 50 INCIDENT, 35 MAJOR. Next ticket x1.35 |

Monday clears the HOLD squares because the line says "Press everything". One old HOLD would make that line a trap.

**Later on the same evening** two rules came to this section: special changes in Runbook, and a busy hour 2 or 3 in Live Queue. They are in sections 4 and 5 of the project DESIGN.md, and their numbers are in `bots.txt`. The numbers in 4.3 are from before.

### 4.3 What the bots say

From `plan/final/measure.txt`, 600 runs for each row, on the new engine. Bots are not people.

| Reaction, Standard | Finish the shift | Middle score | Length | Reach hour 4 | Lose with the last mark in play |
|---|---|---|---|---|---|
| 450 ms | 100 % | 87,400 | 120 s | 100 % | 2 % |
| 600 ms | 49 % | 57,100 | 120 s | 100 % | 50 % |
| 800 ms | 0 % | 23,900 | 95 s | 100 % | 82 % |
| 1100 ms | 0 % | 6,750 | 59 s | 96 % | 87 % |

- The 600 ms bot has x2 at 9 s, x3 at 22 s, x4 at 42 s. 78 % of its runs reach x5, at 69 s.
- Nearly every run sees at least one special hour.
- To fix the PROBLEM pays: 57,100 against 45,600 (600 ms).
- In Relaxed the 800 ms bot finishes 88 % and the 1100 ms bot 4 %.
- Runbook: always closing gives at most 670. For a memory of 6 steps, the best plan is to add until 6 and then close: 1,819 on average. One step more or less pays less. So the big choice is a true one.

### 4.4 Server

`plan/final/verify.mjs` offered 36,672 bot, perfect and quickest runs to the two checks. None was refused. The numbers are in `score-rules.js` and `run-facts.js`. Do not take the shorter list of Runbook seconds from the review (2, 5, 8, 12, 16, 20 ...): it counts the fixed 400 ms guard of the choice as paced time, so a quick honest Relaxed run would be refused.

---

## 5. Interfaces between the packages

### 5.1 Engine to view and control (A gives, B uses)

Events, only what is new:

| Event | Fields |
|---|---|
| `change_started` | `change, length, last` (`last` true in change 6) |
| `hour_started` | `hour, special, last, newKind`. `special` is `'dns' \| 'patch_night' \| 'monday' \| 'vip' \| null` |
| `hold_cleared` | `id, square, points` (0 outside patch night). On Monday it comes before `hour_started` |
| `ticket_closed` | as before. `points` already holds the multiplier, the x3 of DNS and the x2 of the last hour |

`engine.view(run, t)`:
- `.runbook` gets `saves` (what a good back out keeps now) and `last`. `multiplier` is that of the next clean run. `atRisk`, `nextPoints`, `length`, `done` stay.
- `.live` gets `step: { from, next }` (the streaks at which the meter changes, `next` null at x5), `special`, `hotSquare` (5 or null), `last`.
- `squares[i].blocks` stays, because the framed game and the web game draw it.

Config keys that a page or a text may read: `RUNBOOK.changes`, `RUNBOOK.lastChangeFactor`, `LIVE.hours`, `LIVE.special.dns.hotFactor`, `LIVE.special.patch_night.holdPoints`, `LIVE.lastHourFactor`, `ENGINE_VERSION` (2).

`goals.js` (A), exported again by `floor_text` (B): `GRADES`, `GRADE_AT`, `gradeOf(mode, pace, score)` 1 to 5, `goalsOf(mode, pace, best)` as `[{ kind: 'grade' | 'best', name, at }]`, `goalAt(goals, score, before)` as `{ next, from, passed }`.

| Grade | Runbook, both paces | Live Queue, Standard | Live Queue, Relaxed |
|---|---|---|---|
| Trainee | 0 | 0 | 0 |
| Analyst | 150 | 3,000 | 12,000 |
| Senior analyst | 700 | 10,000 | 30,000 |
| Shift lead | 1,500 | 30,000 | 60,000 |
| Major incident manager | 3,000 | 70,000 | 90,000 |

### 5.2 `game.view` (B gives, C binds)

Old fields that stay: `screen, squares[{ square, css, text, name }], progress, line, step, count, tone`.

| Field | Shape | Empty value for step 0 | Meaning |
|---|---|---|---|
| `head` | `[{ label, value }]` | as now | Runbook: Failed, Steps, At risk, Kept, Next. Live Queue: Error budget, Score, and Queue while it is quiet. The streak moves to `combo` |
| `time` | css text | `'p { visibility: hidden; height: 14px; margin: 0; }'` | Runbook: the bar for this press |
| `frame` | `{ text, css }` | `{ text: '', css: 'p { display: none; }' }` | Banner, frame and "LAST MARK" over the board |
| `combo` | `{ text, css }` | the same | Live Queue: `x2` and `Streak 14` |
| `choice` | `{ open, keep: { text, css }, next: { text, css }, keepName, nextName }` | `open` false, all texts `''`, css `'p { margin: 0; }'` | The two cards |
| `chase` | `{ text, value, max, name }` | `{ text: '', value: 0, max: 1, name: '' }` | "1,240 to Shift lead". `value` and `max` are numbers, `max` at least 1. `name` is the spoken name of the bar |
| `caller` | `[{ label }]`, always one item | `[{ label: '' }]` | One line from a caller |
| `alarm` | like `tone`: a list with one address, or `[]` | `[]` | Tones of a loss |

Every field keeps the same object while nothing in it changed (`keep()`), or the part draws again and the sound plays again.

`game` itself gets: `calm` (boolean), `best` (number or null), `goals` (list), `again` (boolean), `frame`, `lossAt`. `game.screen` keeps its six values.

`floor_control`, what C may call:

| Call | New |
|---|---|
| `ready({ mode, pace, plan, seed, lit, calm })` | `calm`, default false |
| `look(lit)` | values `column, plain, blue, green` |
| `calmed(calm)` | new: sets `game.calm`. A run goes on |
| `start({ pace, plan, again })` | `again` true: no count |
| `issued(round, { seed, best })` | `best`: own best of this mode and pace, or null. C already passes the whole answer |

### 5.3 Settings (B reads `lit`; C owns the record)

The user preference `x_906694_opsfloor.settings` holds: `{ muted, say_steps, skip_notice, lit, knows_runbook, knows_live_queue }`. The first four stay. The last two are true after the first finished run of that mode. `lit`: `column` (default), `plain`, `blue`, `green`. A saved `ink` is read as `column`, because old records hold it also for players who never chose. The dark look is offered again as `plain`.

### 5.4 Ids of parts (C builds, B styles, both test)

`board_stage`, `board`, `board_frame`, `time_line`, `combo`, `close_button`, `extend_button`, `chase`, `chase_goal`, `chase_bar`, `caller`, `alert_player`; Lobby: `play_runbook`, `play_live_queue`, `pace_choice`.

---

## 6. Package A: engine, numbers, server, simulation

**Files:** `src/client/game/engine/*`, `src/client/game/goals.js`, `src/server/score-rules.js`, `run-facts.js`, `score-core.ts`, `DESIGN.md` of the project (sections 3 to 5 and 15), `test/engine/*`, `test/server/*`, `test/integration/*`, `test/web/*`, and a new `test/engine/bots.mjs`.

1. **Engine, `score-rules.js`, `run-facts.js`:** done in step 0. Read them once with a fresh eye.
2. **Season filter in `score-core.ts`.** `x_906694_opsfloor_score.engine_version` ("Engine version") is already 1 on each old row. No row is changed or deleted. Season 1 is version 1, season 2 is version 2.
   - `bestScore`, `firstScore`, `countHigher`: add the version. `scoreAnswer` uses the version of its own row. `startRunCore` uses `ENGINE_VERSION`.
   - `myNumbersCore`: `groupBy('engine_version')` too. `shifts` counts both seasons. `best` and `latest` come from version 2 only. The shape of the answer stays.
3. **Simulation.** Move `plan/final/sim.mjs`, `measure.mjs` and `verify.mjs` into `test/engine/bots.mjs` with imports from the project. As a test it plays 200 seeds for each mode and pace. With `node test/engine/bots.mjs 3000` it does the long check.
4. **Old tests.** 18 engine tests fail on purpose: times, first lengths, hours of the new kinds, the mix, quiet time, the end of hour 8, the streak, highest score, shortest time, and the exact shapes of the view and the result. Change them one by one, from section 4. A test that fails for another reason is a bug.
5. **New tests.**
   - Special hours: only in hours 4, 6 and 7, never one twice, the same seed gives the same hours.
   - DNS pays x3 only on square 5 and only in its hour. Hour 8 pays x2. They never meet.
   - Streak after a loss from 0, 8, 9, 23, 24, 44, 74, 75, 200. A loss lowers the shown multiplier by exactly one, never below 1.
   - A patch night HOLD pays when left alone, also when its hour is over. A pressed one pays nothing.
   - Monday: no HOLD on the board after `hour_started`, and each cleared one has its event first.
   - No ticket opens in the first 1,200 ms of hours 4, 6, 7 and 8 (1,800 ms in Relaxed).
   - Runbook: older steps are fast only after the first clean run of a change; the newest one never is; change 6 pays double.
   - Server: a body with version 1 is refused. Best and rank do not see version 1 rows. `shifts` counts both.
   - `goals.js`: the cases of `plan/final/check-goals.mjs`.

**Done when** `npm test` has no failure under `test/engine`, `test/server`, `test/integration`, `test/web`, and the long check refuses nothing.

---

## 7. Package B: board view, looks, motion, sound

**Files:** `src/native/includes/*`, `src/client/game/text.js`, `sound.js`, `view.js`, `main.js`, `game.css`, `index.html`, `test/client/*`, `test/native/floor.test.mjs`, `test/native/includes.test.mjs`, `test/native/page.mjs`.

Start from `plan/floor-view.draft.js` and `plan/floor-control.draft.js`. They run. Then make the changes below. The drafts were written before the reviews, so where they differ, this text wins.

### 7.1 Squares

- Each kind has a ground, a sign and an outline: INCIDENT blue with a triangle, MAJOR orange with a star, PROBLEM violet with a target, HOLD gray, dashed, with a barrier and no bar. Dark red only for WRONG. Light red for MISSED.
- `white-space: pre-line`, not `pre`. No `container-type` and no `cqw`: use the present `vw` font sizes. If the text part got no width from its card, a size container would become 0 px wide.
- All properties of `p` that matter, and `min-height`, stand in the **first** rule. The part puts its prefix only before the first selector, so that rule wins, and `shift-page.js` reads `min-height` from it.
- Move `pictureOf(shapes)` to `src/native/includes/floor-text.js` and export `PICTURES = SQUARES.map((s) => pictureOf(s.shapes))`. An idle square shows its drawing small, a lit one large. So a player can remember a picture, a place, a color or a name.
- `const LIT = { column, plain, blue, green }`, in this form, because a Lobby test reads it. `column`: one ground for each of the four columns, INFO1, GREEN1, HIGH1, VIOLET1. `plain`: ink on paper turned round, the old look. Blue `0, 63, 106` and green `24, 62, 5` stay.
- No word LATE on a ticket (rule 8 of the draft goes). The bar and one pulse at **half** of the time do that job.
- The name of the bar animation holds the ticket and the play time since the last pause. So it changes only for a new ticket or after a pause, never at a hit.
- What rises from a square: ticket closed `+184` (no multiplier, it is in the meter); right step in Runbook `2 of 3`; HOLD left alone in patch night `+300`; empty press `No ticket`.
- While `hotSquare` is this square: the name line says `DNS x3`, the outline is 3 px, and the spoken name ends with ", pays triple".
- Font limit for a narrow screen as in rule 11 of the draft.

### 7.2 The layer over the board: `view.frame`

One Stylized text, three things that do not share a style: `div::before` is the frame, `p` is the banner, `div::after` is the label "LAST MARK". First rule: `p { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; font-size: 56px; font-weight: 700; ... }`. At 760 px or less: 32 px.

- **Frame.** Two colors only: dark red after a loss (420 ms), green for a clean hour, a closed change, a new level or a fixed PROBLEM (700 ms). At most one red flash in 400 ms: keep `lossAt` (play time) and skip a second one.
- **Last mark.** While the error budget is 1: a steady red frame and a small "LAST MARK" at the top edge. It does not move.
- **Banner.** Half transparent ink, no ground, 900 ms: appears, stays, goes. Words: `IT IS DNS`, `PATCH NIGHT`, `MONDAY 9:00`, `VIP VISIT`, `LAST HOUR x2`, `LAST CHANGE x2`; the name of a passed grade in capitals; `NEW BEST`; `x2` to `x5`. Rank: special or last, then grade or best, then level. A banner stays its 900 ms unless one of a higher or the same rank comes. The banner is extra: the status line says the same in a sentence.

### 7.3 Meter, choice, chase, caller

- `combo`: `x2` large, `Streak 14` small, and a bar from `step.from` to `step.next`, full at x5. Delete `STEPS` and `LEVELS` from the drafts: `view.live.step` has the numbers. "Streak" and not "in a row", because after a miss it is no true row. A drop shakes when the number of losses went up, not when the streak is 0. x3, x4 and x5 share one ground, and the number tells them apart.
- `choice`, while the phase is `choice`:

| | Line 1, 18 px bold | Line 2, 14 px | Spoken name |
|---|---|---|---|
| `keep`, green, tick | `1  KEEP 380` | `Close. The points are yours.` | `Close the change and keep 380 points. Key 1.` |
| `next`, orange, star | `2  TRY FOR 700` | `Miss? Backwards saves 190.` | `Add a step and try for 700 points. After a miss, press the older steps backwards to save 190. Key 2.` |

  380 is `atRisk`, 700 is `atRisk + nextPoints`, 190 is `saves`. In change 6 the numbers already hold the double points. A card is about 213 px wide inside when the page is 980 px wide, so each line must fit in that. `margin: 0` stands in the first rule. How to back out in full is said by the status line when it is time: `Leave out the newest step. Press the other 4, last one first.`
- `chase`: text `1,240 to Shift lead`, `1,240 to a new best`, or `Top grade reached` with 1 of 1. `value` is score - `from`, `max` is `next.at` - `from`.
- `caller`: Runbook gets a new line at each `change_started`: `CALLERS[(seed + change) % 16]`. In Live Queue it stays empty, because nobody can read it.

### 7.4 Control

- `press_ok`, `ticket_closed` and `empty_pressed` make a quiet mark. It ends by its own css, so it needs no timer and no write. Remove the second `turnAt` in `blank()`.
- `hold_cleared` with points must be added to `tally.points`, or the log no longer adds up to the score.
- **The end of Live Queue.** At `budget_spent` the last WRONG or MISSED square stays on the board until the next round, and the line says `DNS ran out. That was your last mark.` or `DNS was on HOLD. That was your last mark.` The save starts at once, as now. So `squares()` shows marks also on the screen `over`.
- **The count.** `begin()` no longer plays at once. It makes the run, sets `base` and `pausedAt` to now, and calls `counted()`. Live Queue counts 3, 2, 1. Runbook shows the word `Watch` for one second. With `again` there is no count. The line in the count is `Watch the squares, then repeat them.` or `Press each ticket. Never press HOLD.`; for a practice run it is the practice notice. The line is spoken once, at the first second. A player who has left the page (`away`) gets the pause. `plan/crit/begin/t.mjs` shows that `counted()` works before the first step of the engine. The clock starts after the count, so it costs no play time.
- `issued(round, { seed, best })` sets `best` and `goals = goalsOf(mode, pace, best)`. Practice has `best` null. After each step: `goalAt(goals, score, scoreBefore).passed` gives the banner and the status line `Promoted: Shift lead.` or `New best.` (rank 5).
- `fresh()` carries `alarm`, `calm` and `lit` over. `empty()` and `blank()` know all new fields.

### 7.5 Words

All in `text.js`, so the framed and the web game say the same. New exports: `SPECIAL` (`{ dns: { title, banner, text }, ... }`), `CALLERS` (16 lines, at most 38 letters each, invented; the list is in `plan/goals.mjs`, shorten the four long ones), `goalText(chase, score)`, `choiceText(...)`.

| Moment | Status line, rank 5 |
|---|---|
| `dns` | It is DNS. Tickets on DNS pay triple this hour. |
| `patch_night` | Patch night. Many HOLD squares. Each one you leave alone pays 100 times your multiplier. |
| `monday` | Monday, 9:00. No HOLD today. Press everything. |
| `vip` | VIP visit. Many MAJOR tickets, 3 presses each. |
| Hour 8 | Last hour. Double points. |
| Change 6 | Last change. Double points. |

`choice_open` (rank 1): `Clean run. Keep 380, or try for 700.` A miss: `Missed INCIDENT on DNS. Error budget: 3 of 5. Down to x3.` The last part only when the level fell. `progress.label`: `Hour 4 of 8: It is DNS`.

### 7.6 Less motion

`calm` and `@media (prefers-reduced-motion: reduce)` do the same: no pop, no shake, no rise. Words appear and go. The time bar moves in four steps. The frame is steady for its time. Nothing loops in either look.

### 7.7 Sound (`sound.js`, `floor-sound.js`)

- A closed ticket: the tone of its square, and with it a sine of 440 x 2^(k/12) Hz, 70 ms, half as loud, with k = `[0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, Math.floor(event.streak / 5))]`.
- `run_clean`: both tones go up 2 half steps for each step above 3 (`event.length - 3`), at most 8 times.
- New export `isAlarm(event)`: true for `press_wrong`, `hold_pressed`, `ticket_lapsed`, `run_ended`. Control sends those events to `alarm` and the others to `tone`, both with `sourcesFor(events, last)`. So a loss no longer cuts off another tone.
- Put new functions before `createSound`. That function stays last and unchanged, because `scripts/build-includes.mjs` cuts it out by its text.

### 7.8 The framed game and the web game

They use the same engine and words. Change only what the new rules need: the last hour and special hour in the status line, `x4` and `x5`, the two choice words, version 2 in the saved body. No new look for them.

### 7.9 Tests

Change on purpose: `floor.test.mjs` lines 89 to 100 and 163 to 176 (fixed css and blocks), the test that expects an idle board outside play, `engine_version` in `test/client/api.test.mjs`. New:
- An unchanged square, frame, combo, chase, choice, caller and both sound lists are the same object after a step.
- The bar name stays through a hit and changes after a pause.
- Two losses in 300 ms give one flash. A level never replaces a special banner in 900 ms.
- The count: 3 seconds, 1 second, none; a pause in the count; a practice run; leaving in the count.
- The last square stays at the end, and the next round starts clean.
- The log adds up to the score in 300 whole bot runs, patch night and Monday among them.
- Each css text has balanced braces, no `cqw`, and its `min-height` in the first rule.
- Then `node plan/bench.mjs` and `node plan/writes.mjs` with the new includes: one draw below 1 ms, and not more writes than now.

**Done when** all tests under `test/client`, `floor.test.mjs` and `includes.test.mjs` pass.

---

## 8. Package C: pages and native parts

**Files:** `src/native/shift-page.js`, `player-parts.js`, `rules-text.js`, `src/native/pages/*`, `src/native/scripts/**`, `src/fluent/native/lists.now.ts`, `src/fluent/api.now.ts` (only the example), `DESIGN-NATIVE.md`, `LEFT-OUT.md`, `README.md`, `test/native/shift-page.test.mjs`, `player-pages.test.mjs`, `features.test.mjs`, `records.test.mjs`, `shell.test.mjs`, `leads.test.mjs`, `kit.test.mjs`, `switch.test.mjs`.

No new spare id is needed: no script and no relay is added.

### 8.1 The board page (`shift-page.js`)

```
services (column, gap 8px, hidden while covered)
  time_line     Runbook only. Stylized text, text one no-break space, css = game.view.time. 14 px high, full width
  board_stage   Container, node style { position: 'relative' }
    board       the repeater, as now
    board_frame Stylized text, text and css = game.view.frame.text and .css
                node style { position: 'absolute', inset: '0', 'z-index': '1', 'pointer-events': 'none' }
```

- `time_line` leaves the status line. The word "Time" goes away.
- `stage` (the height of the cover): Live Queue `+ 40px` as now, Runbook `+ 62px`, so nothing jumps in a pause.
- `numbers` gets `combo` as its last child in Live Queue: Stylized text, 44 px high, at least 132 px wide.
- `choices` stays in the row `actions` under the board. It does **not** cover the board, so a quick press on a square can never be a choice. Two Card Base Container parts side by side, `size` sm, `interaction` click, `hideShadow` true, each `flex: 3 1 220px`, ids `close_button` and `extend_button`. In each a Stylized text bound to `game.view.choice.keep` and `.next`. `configAria: map({ button: map({ 'aria-label': ... }) })` with `keepName` and `nextName`. The event `sn_card.NOW_CARD#CLICKED` runs `shift_choice`, which already knows both ids. Keys 1, 2, Alt+1, Alt+2 stay. The key pad changes from `flex: 1 1 300px` to `1 1 160px`, so that all three stand in one row on the 640 px wide board of a 980 px page. The row keeps `min-height: 66px`. The engine ignores a choice in its first 400 ms, so a double press does no harm.
- `sound_box` gets `alert_player`: a second Audio player, `sources` = `game.view.alarm`, the rest as `tone_player`.
- `side_area` = `chase`, then the viewport `side`. `chase` shows on the screens `starting`, `counting`, `playing` and `paused`:

| Id | Part | Set |
|---|---|---|
| `chase_goal` | Stylized text | `game.view.chase.text`, 28 px, bold |
| `chase_bar` | Progress bar | `value`, `max`; `configAria: map({ progressbar: map({ 'aria-label': chase.name }) })`; `size` sm |
| `caller` (Runbook only) | Carousel text `6f170e1a5ac77b4a9b77d0c304d7e178` | `items` = `game.view.caller`, `announceLabel` "none", css `* { font-size: 16px; line-height: 1.4; }` |

- A second resource like `preferences`, id `motion`, reads `glide.polaris.animation_disabled`. `shift_loaded` handles both: it looks at the name of the preference. `true` calls `control.calmed(true)`.
- The first settings hold `lit: 'column', knows_runbook: false, knows_live_queue: false`.

### 8.2 One press to play

- `page-shift.mjs`: the route `shift` gets the optional parameter `go`. Both boards and the page "not found" get `input('go')`.
- `lobby_go.js`: `play_runbook` and `play_live_queue` send `fields: { mode }`, `params: { pace, go: String(Date.now()) }`. `play_plan` sends no `go`: a plan opens as before, because its practice notice has a button of its own.
- `shift_ready.js`: with no property name, `open()`. With `go`, `pace` or `plan`, `moved()`.
- `floor_shift.js`, new function `freshGo()`: true when `go` is a number, 0 to 15 seconds old, and not equal to the page state `go_used`. It then sets `go_used` with the function form. `open()` calls `control.ready()` and then `start()` when `freshGo()`. In `moved()`: a fresh `go` starts a run when none is on and no score waits for its save; else the present notice comes. A new pace or plan with an unused fresh `go` does nothing by itself, because `start()` reads the address. So one press gives one run, in whatever order the properties arrive, and a reload gives none.
- `again_button` and Play again in Handover call `start({ again: true })`. After a leave or a new address there is a count.
- `DESIGN-NATIVE.md` section 5 says that nothing may start by itself, because the side menu moves the page by 46 px a moment after it opens. New text: a run starts only after a press on a Play button, here or in the Lobby, and the count covers the move.

**Lobby** (`page-lobby.mjs`):
- `lobby_modes`: two columns, each the Template card with a primary button of size `lg` under it: "Play Runbook", "Play Live Queue".
- `mode_choice`, the pill `chosen` and `go_button` go away. Selecting a card stays. It still drives the plans, "Save as a plan" and Top three. The words of the plan form keep the text `chosen`.
- `pace_choice` becomes the Radio buttons part, event `sn_radio_buttons.NOW_RADIO_BUTTONS#VALUE_SET`.
- The tagline of a card is `map({ label: state('taglines', key), icon })`. `lobby_numbers.js` keeps `modes` from the answer in the state `bests`. `lobby_numbers.js` and `lobby_pick.js` write `taglines`: "Your best 2,391. Shift lead." for the chosen pace, or the present short text. Both scripts need the include `floor_text`.
- `LOOKS`: `column` "One color for each column" `#5EABDF`, `plain` "Plain dark" `#000000`, `blue`, `green`. The same four names in `floor_shift.js`, `lobby_loaded.js`, `lobby_settings.js`.
- The two scripts that write settings must keep `knows_runbook` and `knows_live_queue`.

### 8.3 Beside the board (`sub-shift.mjs`)

- **Briefing.** `running` is `no`, `first` or `yes`. `no`: rules and Start button. `first`: rules, no button. `yes`: `briefing_root` is hidden, because the chase has the place. `floor_shift.js` sends `first` until the setting `knows_<mode>` is true. The page Shift sets it at the first finished run, with one save.
- **Handover**, from the top: heading; `handover_score`, Carousel text of 40 px that rolls from 0 to the score 300 ms after it opens (with less motion it shows the score at once); `handover_stamp`, Stylized text `NEW BEST` with one pop, only when the save answered `is_best`; stars; grade line; save; Play again; lesson; caller line; facts; more.
- The stars show the grade from `gradeOf`, not the number of closed changes. The line: "Senior analyst. 140 more for Shift lead." At the top: "Major incident manager. The top grade."
- The label LOST goes away. A shift that ended early says `Reached hour 6` or `2 of 6 changes closed`, color `low`. A complete one says `Complete`.
- `facts` for Handover gets `pace`, `calm` and `caller`. For Live Queue `floor_shift.js` picks `CALLERS[seed % 16]`.
- `rules-text.js` and the steps of the Briefing: bar and not blocks; first lengths; "Longer runbooks pay more"; quiet for 2 seconds; the five levels; "A miss costs one level"; the four special hours, one line each; the double finish.

### 8.4 Season 2 on the other pages

Add `^engine_version=2`, from one constant `SEASON` in `player-parts.js`, not typed again in each file:
- `top_ready.js` and `first.list_query` of Top three in `collections.mjs`. The two texts must be equal.
- `floor_scores.js` (`query`, `mineQuery`, `statsQuery`), `FIRST_QUERY` and the queries of `page-scores.mjs`, `scores_stats.js`, `scores_mine.js`.
- `wallboard.mjs`, the two top lists. `dashboard.mjs`, the score charts; the full arc of the Live Queue gauge is 175000.
- `lists.now.ts`, the four `fixedQuery` texts of the best lists.
- `top_score_beaten.js` is a server script: compare rows with the same `engine_version` as `current`.
- `my_best` in `page-debrief.mjs` and `page-record.mjs` takes the version of the row that is open. So an old shift is compared with old shifts.
- Lists of all shifts, the calendar, the counts and My shifts keep both seasons.
- The example in `src/fluent/api.now.ts` gets `engine_version: 2`.
- Top three: an Avatar `211969ddfcc5e7050fcfa6cc019e9c8f` at each row: `userName` = the player, `presence: lit(null)`, `interaction` none, `hideTooltip` true. Empty list: "New season. Be the first."

### 8.5 The catalog of features

- Carousel text (F-EDT-464e) and Avatar (F-EDT-207) go from rejected to used: **722 used, 614 rejected**. The old reason against Carousel text holds only for two items or more: one item does not turn by itself.
- Select (F-EDT-222): the place is now High scores. Radio buttons (F-EDT-226): the use is now the pace.
- `LEFT-OUT.md` still says 714 used and six waiting. Write 722 and 614, none waiting.
- Section 12 of `DESIGN-NATIVE.md`: "No motion" becomes "Motion only on the board and the score, only as an answer to a press or a ticket, never in a loop, and off for a player who wants less".

### 8.6 Tests

- `shift-page.test.mjs` from line 824: ids of `services`, the sum with 14 + 8 px for `time_line`, the Runbook cover with 62 px. By my sum Runbook is 646 px, Live Queue 618 px. The limit stays 650.
- Line 593: the lit color. Choice tests press the card event.
- `player-pages.test.mjs` lines 224 to 243 and the settings tests.
- New: `go` fresh, 16 seconds old, in the future, missing, used twice, together with a new pace in both orders, with a run on, with a save that failed; `first` and `yes` of the Briefing; each grade limit on Handover, on it and one point below; Play again has no count; `is_best` shows the stamp and a practice run does not; the two texts of Top three are equal; no page asks for a best score without `SEASON`.

**Done when** all tests under `test/native` pass after the merge with A and B. Before it, only tests that need the new texts of B may fail.

---

## 9. Integration

1. Merge A, then B, then C. The files do not overlap.
2. `node scripts/build-includes.mjs`, the native build (`node scripts/native.mjs`), `npm test`, `npm run build`, `npm run check-build`.
3. Install when nobody plays. An open page with the old engine cannot save after the install, because the server takes only version 2.
4. The probes of section 2 that need the real pages, then one run of each mode and pace as a user with only the player role: play, save, Handover, Play again, High scores, a plan, a pause.
5. Look at light, dark, 390 px, less motion, sound on and off.
6. Two reviewers score the game again on screenshots and one real run each. A step that did not move its score is reported so.

**Tell the owner:** his style asks for no motion and few colors. This design keeps square corners, flat color, no shadow, no loop and red only for a loss. It bends the first two on the board only, because he asked for the most fun.

---

## 10. Predicted scores

Guesses from bots, rules and drawings. Nothing here was seen in a browser or played by a person.

| Dimension | Now | Then | Why |
|---|---|---|---|
| Feedback on a press | 3 | 7 | Color, word, tone and points at the place of the press. Not 8: a stock card tells us only when the button goes up |
| Looks | 3 | 6 | Grounds, signs and drawings in place of white boxes. The shell around the board stays plain |
| First 30 seconds | 5 | 7 | One press and a short count. A new player still has to read four rules |
| Pacing | 5 | 7 | Nothing to press in hour 1 falls from 27 to 8 % (600 ms bot), special hours, a double finish. An average player still does not finish Standard |
| Mastery | 6 | 7 | Five levels, and a slip costs one of them. x5 is in reach for good players only |
| Risk and reward | 6.5 | 7.5 | The best stop is exactly the limit of one's memory, and the cards show both numbers |
| Variety | 3 | 5.5 | 24 orders of special hours. Runbook gets only new speeds and lengths |
| Progression | 3 | 5 | Grades, own best, a near miss in words. No rivals, no daily shift, nothing to unlock |
| Theme and humor | 4.5 | 6 | DNS, patch night, Monday, callers, grades |
| Fair and accessible | 8 | 8 | Every sign has a word, less motion works, one server check for all. More colors and motion cost what the longer bar gives |

---

## 11. Left out, and why

- **Names of rivals in a run.** It needs one more read and a list of people, and it says "behind" to most players. Own best and grades do the job.
- **Animation part with a badge.** Left out at first. It came back as a small extra: four pictures, one route behind the player role, one part on Handover. See fact 6 in `LIVE-FACTS.md`.
- **Season button on High scores.** Old scores stay in the lists of all shifts.
- **Shift of the day.** The best reason to come back tomorrow, and first in line next time. It needs a unique key for player, day and mode on the server, so that two starts at one moment cannot give two tries.
- **Unlocks, more modes, music in a loop.** Later, when real players have played this.
