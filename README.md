# Ops Floor

A browser game about IT service management, built from native ServiceNow UI Builder pages. For fun only.

![The lesson: the DNS square is lit and says THIS ONE](docs/lesson.png)

[![Watch the attract video: 27 seconds, with sound](media/ops-floor-attract.png)](media/ops-floor-attract.mp4)

The picture above opens the attract video (27 seconds, with sound). It uses the squares, rules and tones of the game on ServiceNow; the captions, the hand and PRESS START are made for the video. The [back of the box](media/BOX-TEXT.md) is here too.

Twelve squares, two games:

- **Runbook** tests your memory. Watch the squares light up, press them in the same order, then keep your points or add a step to win more.
- **Live Queue** tests your speed. Tickets land on the squares. Press each one before its bar of time runs out, and never press HOLD.

**Play it now, with no instance:** <https://talbert.github.io/ops-floor/>. That is the first version of the game page, with the same rules, in one file. Your scores stay in your browser.

**Put it on an instance:** see [Install](#install). The scope holds the company code of the author's developer instance, so on another instance you must first change the scope to your own.

Free under the [MIT License](LICENSE). The fonts keep [their own license](src/native/assets/fonts/LICENSE.md). The Theme check page follows the layout of a ServiceNow stock page. Read [Use at your own risk](DISCLAIMER.md) before you install anything. This is a personal project, and it is not affiliated with ServiceNow.

`DESIGN.md` is the contract: rules, numbers, screens, data and checks.

## Parts

| Part | Where |
|---|---|
| Game rules, with no screen and no network | `src/client/game/engine` |
| First version of the game page: screen, keys, sound, calls to the server | `src/client/game` |
| Score API and its checks | `src/server` |
| Tables, role, access rules, API, UI Page, experience | `src/fluent` |
| Native pages, the game that players open: sources, ids and small builders | `src/native`, `src/fluent/native` |

The game is a set of native UI Builder pages. The first version, one UI Page in a frame, is still installed. `npm run switch -- framed`, a build and an install bring it back.

| Address | Page |
|---|---|
| `/x/906694/ops-floor/play` | Play: the native Lobby, also at `floor` |
| `/x/906694/ops-floor/scores` | High scores |
| `/x/906694/ops-floor/how-to-play` | How to play |
| `/x_906694_opsfloor_game.do` | The first version of the game, on its own. Closed: it needs the role `x_906694_opsfloor.player` |
| `/x_906694_opsfloor_public.do` | The same game with scores in the browser only. Open on purpose: it reads and writes nothing on the instance |

The All menu of the header has an Ops Floor menu with eight links (`src/fluent/menu.now.ts`). Shift desk shows only for leads.

The scope `x_906694_opsfloor` holds the company code 906694. The SDK refuses to install it on an instance with another company code.

## Run it locally

You need Node.js and a browser. You need no instance and no `npm install`.

```sh
npm run local
```

This writes `test/client/harness/play.html`. Open that file from disk. A list above the game sets how the stand-in server answers: save, fail once, always fail, refuse the score, too old, signed out, no run id, or no answer. Scores stay in the tab.

`play.html` is a copy of the game. Run `npm run local` again after a change in `src/client/game`. The local page does not load the platform style sheet, so also look at the game on the instance.

## Test and build

These steps run offline after `npm install`. They need no instance.

```sh
npm install
npm test
npx now-sdk build 2>&1 | tee build.log
grep -n ERROR build.log
npm run check-build
ls dist/app/author_elective_update/
```

- `grep` must print nothing. The exit code of the build is not enough.
- `npm run check-build` must end with "Build is good". It takes the game script out of the built package, checks that the UI Page loads it, and plays whole runs with it.
- The last folder holds the five choice lists of the tables. A file with a `DELETE` action there means that the install will delete a row.
- `npm test` needs a Node.js version that runs TypeScript files and has `registerHooks` in `node:module`. Node 26 works.
- Keep `scopeId` in `now.config.json` and the file `src/fluent/generated/keys.ts`. They hold the ids of this app. A new `scopeId` makes a second app.

**Escaping.** The UI Page goes through Jelly, which reads it as XML. The game code is not in that page. The build puts the script and the CSS in one `sys_ux_lib_asset` record, and the page only links to it. So `<` and `&` are safe in the game code. Keep `src/client/game/index.html` free of inline scripts and styles.

The page JSON in `src/fluent/page-*.now.ts` is text. After an edit, check the built pages with the tools of the UI Builder transpiler prompt, version 1.9:

```sh
python3 -I prompt/tools/xml_to_records.py dist/app/update/ -o built.json
python3 -I prompt/tools/check_page.py built.json
```

One warning is expected: CP10 for the frame component `f0df29af8cbd7a633f5989a7d00bf192`. It is not in the tool's catalogue. Check that it is on the target.

## Native pages

The game opens on these pages since 2026-12-24. `DESIGN-NATIVE.md` is the contract, and its section 18 says who owns which file. A page is written in `src/native/pages/<name>.mjs`. A script makes the Fluent file from it:

```sh
npm run native -- pages page-lobby
npm run native -- build --to ../ops-floor-build --modules node_modules
```

`build` works in a copy outside the project and talks to no instance. It must end with "No fault found." It checks the page JSON, that each row has the id and the table of `src/native/ids.json`, that every file of the metadata folder is in the package, and that the install would delete no row. `npm run native -- check --in <folder>` runs the same checks on a copy that is built already. It needs Python 3 and the tools of the UI Builder transpiler prompt. Set `UIB_TOOLS` to their folder when the script does not find them.

| Address under `/x/906694/ops-floor/` | Page |
|---|---|
| `floor`, `play` | The Lobby |
| `shift/runbook`, `shift/live_queue` | The two boards |
| `scores`, `scores-next` | High scores |
| `list`, `debrief` | Logbook, Debrief |
| `record/<table>/<sys_id>` | Score sheet, shift plan |
| `home` | Ops review, the dashboard |
| `how-to-play`, `guide-next` | How to play |
| `shift-desk`, `theme-check` | For leads |
| `search/<search view>/params/search-term/<word>` | Search results. Players open it from "Find a shift or a plan" on High scores |

The Wallboard has its own address, `/x/906694/ops-floor-wallboard/wall`.

**XML files.** The SDK cannot write some rows: files of a theme, form actions with no UI action, options of a ribbon card. They stand as XML in `src/native/assets/metadata`, and `metadataDir` in `now.config.json` names that folder. Without that line the build leaves them out and says nothing. Two scripts write them: `node src/native/assets/make-theme-files.mjs` and `node src/native/scripts/actions/make-files.mjs`.

**Warnings.** The page check gives 71 warnings and no error. They come from parts copied from stock pages (older node form, stock windows, controller calls), from the frame of the old Play page, and from the two scripted properties of High scores. The tool does not know that kind of script (4 warnings). 28 of them say that a node lacks `isHidden`. That is on purpose: a node with any `isHidden`, also an empty one, turns off the hide rule of its preset.

**Playbook.** After an install that changes it, open Workflow Studio, find the playbook "Ops Floor: prepare a shift" and activate it. Until then the Prepare tab has nothing to show.

**The feature table.** `DESIGN-NATIVE.md` ends with a table of all UI Builder features and what the game does with each. After a change of a row, run `node scripts/features.mjs`. It writes the totals into the table and into `LEFT-OUT.md`. The test `test/native/features.test.mjs` then looks for the features on the pages.

### What brings a player back

- **The shift of the day.** Everybody gets the same board, with a name of its own, and one ranked try. After that the board is open for practice. A new one starts at midnight in Denver. Days in a row make a streak, and a weekend does not break it. It stands on the Lobby, on a tab of High scores, on the Wallboard, and on Handover after the save. The rules are in `src/server/daily-rules.js`, and each try is a row of `x_906694_opsfloor_daily`.
- **Celebrations.** After a save, one small picture moves once: for a new grade, a best score, the shift of the day or a complete shift. `src/server/animations.js` draws them. After a change of a drawing, raise `ANIMATION_VERSION` in that file, because browsers keep a picture for a day.
- **Seasons.** A change of the points makes old scores unfair. So each score keeps the version of the engine, and every list of best scores reads one version. To start a new season, raise `ENGINE_VERSION` in `src/client/game/engine/config.js` and in `src/server/score-rules.js`, and `SEASON` in `src/fluent/native/lists.now.ts`. The tests fail when they do not agree. Old scores stay in Latest shifts and My shifts.

### The short check

Do these ten after each install, as a user with only the player role. The last one needs a lead. They take about 15 minutes. The long list below is for a release.

1. Every page of the side icons opens, and none stays white. Open How to play once more in a window of 600 px: the map of the services is not there, and the page still draws.
2. Lobby: open the part "Shift of the day" and press "Play the shift of the day".
3. Finish or lose the run. Handover says that the score is saved, and gives your place of the day. One small picture may move, once.
4. Go back to the Lobby. The card shows your result, and the button now says that it is practice.
5. High scores, tab "Shift of the day": your try stands there with today's date.
6. High scores, first tab: the line says how far the first place is. "Play this board" starts that board.
7. Play one Live Queue run with the letters and one Runbook run with the mouse. Alt+P pauses. You hear the tones.
8. Turn on "reduce motion" in the system settings and finish a run: no picture moves, and nothing shakes.
9. How to play, tab Runbook: answer No to "Was this rule clear?". An example opens under it. Yes closes it.
10. As a lead: Theme check and Ops review show their texts, and Shift desk opens from the Lobby.

### The long check

Use a user with only the player role, then a lead. Each line says what to press and what must happen.

1. **Lobby.** A new player sees "Start here", which opens the lesson, and "Skip the lesson". All others choose a card, and one Play button starts that game in the same tab. Turn sound off and choose another look for a lit square. Press "Play Runbook". The run starts by itself after a short count. It has no sound and shows the new look, and the button says "Sound: off". Wait until 15 seconds after the press and reload the page: the board waits, and nothing starts. "Shifts this week" shows a number, and not a message about permission. It also stands on Stats.
2. **Start.** On the waiting board, press "Start the shift". A wait sign with "Stop waiting" stands in the place of the board until the run starts.
3. **Pause.** The window says Paused and shows the rules of this mode. Resume counts down. Leave run asks first, in the same window.
4. **End of a run.** Handover shows the score, one to five stars with a grade and the points to the next one, and if the score is saved. A new best has the stamp NEW BEST. Then come Change mode, a lesson and a caller. The main button, Play again, stands under the board at all widths: it has the focus after a second, and it starts with no count. The message "Score saved" has a link that opens the score sheet. Open "More about this shift": the Timeline has one bar for each hour or change. The arrow beside Change mode holds Play again.
5. **Back to the Lobby** with the side icon Play. It is the same tab. The latest shifts and the best three have the new score, with no reload.
6. **High scores.** Mode, Pace and Show as stand in one row, with no cut names. On Stats, scores show no decimals, and each mode has its own score charts. Press a bar. The list opens with the filters of that bar.
7. **Debrief.** Open a shift from the Logbook, go back, and open another. Debrief shows the second one. Tick two and press Compare. New ticks do not change the shown pair before the next press.
8. **Logbook.** Latest shifts stand in groups by end reason. The best-score lists have no check boxes. Sort a list of plans by Mode: it sorts, and no message says that a part of the query was ignored. My shifts loads more rows as you scroll.
9. **Score sheet.** The header shows four facts with words, such as Live Queue and not live_queue. None of them is a link. The card under them names the player. No warning stands on the page. The tab Rules shows the rules of the mode of that shift.
10. **New plan.** The tab Templates holds Monday morning and Patch night. A press fills the form. After a save, the tab Prepare shows five cards.
11. **Search.** As a player, open High scores. Type the number of a shift in "Find a shift or a plan" and press Enter, then do it with the name of a plan. Each result has a title and opens its record page. The address is `search/97a574ea53c0130084acddeeff7b12a6/params/search-term/<word>`. Do not test with the search in the header: the platform shows its results on a page of its own and refuses players. If a word finds nothing but a number does, the text index is not built yet. Also check that `sys_ui_list.view` of both `text_search` lists is the stock view `0c029fc00a0a0b2c001aa3d4ed9f69e8`.
12. **Shift desk** (lead). It has no side icon. Open it with "Open the Shift desk" in the Lobby. A player does not see that button. The buttons on the cards say the name of the plan to a screen reader. Retire asks first.
13. **Wallboard.** Light for everybody. Its links open the scores and the guide of the game.

### The switch to the native game

This is done: since 2026-12-24 the native Lobby is the first page. One command puts the framed game back, and one makes the native game the first page again:

```sh
npm run switch -- framed
npm run switch -- native
```

It changes four installed rows and no other row: the side icons, and the page behind the addresses `play`, `scores` and `how-to-play`. Old links keep working. It adds and deletes nothing. Build and install after it. The framed page and its UI Page stay in the package for one more release, so that the way back stays open.

## Play without an instance

`npm run web` writes `docs/index.html`, the whole game in one file for GitHub Pages or any web server. Scores stay in the player's browser.

The app also has the page `x_906694_opsfloor_public.do`, the same game with scores in the browser and no call to the instance. It is open on purpose: every signed-in user can play it, with no role of the game. An admin can also open it to people with no login, with a `sys_public` row for `x_906694_opsfloor_public`. The other address, `x_906694_opsfloor_game.do`, is closed to everybody without the player role, because it saves scores.

ServiceNow loads the Prototype library on UI Pages. It replaces `Array.from` with a version that ignores the mapping function, so the client code does not use `Array.from`. The test page breaks it in the same way.

## Install

`now-sdk` uses your default alias when a command has no `-a`. First run `npx now-sdk auth --list`. If the default is not the instance you want, add `-a` and the name of your alias to every `query` and `install` command below.

1. Check that the names are free. Each query must return no row on a first install.

   ```sh
   npx now-sdk query sys_scope -q "scope=x_906694_opsfloor" -f sys_id,name,scope
   npx now-sdk query sys_app -q "scope=x_906694_opsfloor^ORname=Ops Floor" -f sys_id,name,scope
   npx now-sdk query sys_ux_page_registry -q "path=ops-floor" -f sys_id,title,path
   npx now-sdk query sys_security_acl -q "nameSTARTSWITHx.906694.ops-floor" -f sys_id,name
   ```

2. Install.

   ```sh
   npx now-sdk install 2>&1 | tee install.log
   ```

3. Look for dropped rows. "Installation completed" is not proof.

   ```sh
   npx now-sdk query syslog -q "messageLIKEDuplicate entry^sys_created_onRELATIVEGT@minute@ago@15" -f sys_created_on,source,message
   ```

4. Give players the role `x_906694_opsfloor.player`.

## Check after the install

1. **One row for each run.** Send the same score request twice at the same moment. `x_906694_opsfloor_score` must hold one row for that `run_id`, and the second answer must say `"duplicate": true`. Also check that the database has a unique index on `run_id`.
2. **Side icons.** Play, High scores, Logbook, Debrief, Ops review and How to play, for everybody. Shift desk has no icon, also not for leads. Their Lobby has a button for it. After `npm run switch -- framed`, Play (new) stands under Play.
3. **The first page.** `/x/906694/ops-floor` opens the Lobby. One press on Play starts a run, the board takes keys, and it plays sound.
4. **Access.** A user with only the player role can open all three pages, save a score and see player names. A user without it cannot open the experience, `x_906694_opsfloor_game.do` or the API. `x_906694_opsfloor_public.do` opens for that user, and that is right.
5. **The role.** `sys_user_role_contains` links the player role to two roles of the platform: `canvas_user`, `8536f54bc713330072b211d4d8c26080`, and `template_read_global`, `1bc156f3771000101ecaff046910619e`.
6. **Errors.** An error answer has the form `{ "result": { "error": { "code": "...", "message": "..." } } }`.
7. **Scores page.** With no rows, each list says "No scores yet. Be the first." After a save, Refresh shows the new score.
8. **Workspaces menu.** Ops Floor is in the menu. Reload the page, or sign in again, if it is missing.

## Play test by hand

Do this first in `play.html`, then on the instance in the Play page. Tests in Node cannot see, hear or feel any of it.

**Look**

1. Start screen: two modes, two paces, the rules, Start. The chosen boxes are black.
2. Play screen in a window 720 px wide or more: it fits in 660 px with no scrolling. In the Play page, the frame may add its own header. Check that the bottom bar still shows.
3. At 390 px wide: four columns, no cut names, no sideways scrolling.
4. Dark mode: all words, pictures and marks are easy to read.
5. The focus outline looks different from a lit square.

**Runbook**

6. Watch 3 steps and repeat them. The screen offers Close the change and Add a step.
7. Press 1. At risk moves to Kept.
8. In the next change, repeat the steps, press 2, then press a wrong square. WRONG and THIS ONE show.
9. Back out: leave out the newest step and press the others, last one first. Half of At risk moves to Kept, and Failed goes up by 1. An emergency change has no back out: try this in another change.
10. Wait and press nothing. The time runs out and the change fails.
11. Fail three changes. The End screen shows a score, three facts and one lesson.

**Live Queue**

12. Press an INCIDENT once, a MAJOR three times and a PROBLEM five times. Each one leaves.
13. After a PROBLEM is fixed, QUIET shows and new tickets stop for 2 seconds.
14. Press a HOLD. WRONG shows and one budget mark goes out.
15. Let a ticket run out. The word LATE comes first, then MISSED.
16. Press an empty square. Input stops for a moment, and no budget is lost.
17. Finish one shift, and lose one. Each has its own heading.

**Input and sound**

18. Play one run with the letter keys, one with the arrow keys and Space, one with the mouse, and one by touch. One press never counts twice.
19. Esc pauses and hides the board. Resume counts 3, 2, 1. A click outside the window or frame also pauses.
20. M turns the sound off and on. The setting is still there after a reload.
21. With reduced motion on in the system settings, a closed ticket does not flash.
22. With a screen reader, play Runbook in Relaxed pace. It says each step.

**Saving**

23. After a run, "Score saved." shows with your best and your rank. On the instance, the High scores page shows it after Refresh.
24. In `play.html`, choose "Save fails once, then works". The reason shows, and Save again works.
25. In `play.html`, choose "No run id: practice run". The game still plays and says that it will not save.

**Balance**

26. Two people who did not build the game play both modes. Then tune `src/client/game/engine/config.js`. If a number changes, also work out the limits in `src/server/score-rules.js` again.

## Limits

The browser works out the score. The server refuses many impossible scores and all double saves. It cannot stop a careful cheat.

Each player has one open run in each mode. Starting the same mode in a second tab ends the first run for saving.

The High scores lists are not real tables for a screen reader: it reads each row as four values with no column names.
