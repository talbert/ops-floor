# Ops Floor, the native game

This is the design of Ops Floor as pages made only of UI Builder parts. `DESIGN.md` still holds the rules, the times, the scoring, the words and the lessons. This file does not repeat them. When the two disagree, `DESIGN.md` wins on rules, and this file wins on pages, records and access.

Status: built, and the first game that a player meets since 2026-12-24. Three play rounds in a real browser are done. What passed and what nobody has tested yet stands in `research/probe-results.md`. Section 17 lists the experiments and their state.

## 1. What we build

- Both modes, **Runbook** and **Live Queue**, on native pages: no frame, no UI Page, no component of our own, no raw HTML. The look of the squares is css of our own in a stock text part (section 4).
- The rules run in the browser, in a client script include made from the tested engine files. The framed game and the native game use the same source files, so there is one set of rules.
- Scores go to the tables we have, through the same server checks. One row for each run id. The player comes from the session.
- The board page stays light. The rich features sit on the lobby, the end of a shift, the score pages, the records, the help and the pages for leads.
- The native Lobby is the landing page since 2026-12-24 (section 19). The framed page and two UI Pages stay installed for one more release, as the way back. No native page uses them.

### What changes for the player

| Today, in the frame | Native | Why |
|---|---|---|
| A square reacts when the mouse goes down | It reacts when the mouse button goes up | The card sends only a click |
| Keys work anywhere in the frame | Keys work while the **key pad** field has focus. Start, Resume and a mouse click on a square put focus there. | A page cannot listen to plain keys |
| Esc pauses | P pauses, or the Pause button, or Alt+P. | A field does not pass Esc on |
| Arrow keys move over the board | Tab moves over the board. Enter or Space presses. | A card has no arrow key support |
| A closed ticket flashes for 120 ms | No flash. The square goes empty at once. | `DESIGN.md` says "may". The flash costs one extra write for each press: 3.9 writes a second instead of 2.9. |
| Leaving the window pauses the game | Leaving the page for another page of the game pauses it. A hidden browser tab does not. | A page script cannot see the window |

Both games use the same rules, times, points and checks. A change of the points starts a new season: `engine_version` is 2 now (section 6).

### What is new

| New | Why |
|---|---|
| The **shift of the day** (section 6) | One board for everybody and one ranked try, so there is a reason to come back tomorrow. |
| **Celebration pictures** (section 6) | A new grade or a best score is a moment. It gets one short picture. |
| Table **Shift of the day** (`x_906694_opsfloor_daily`) | One row for each ranked try. |
| Table **Shift plan** (`x_906694_opsfloor_plan`) | A saved mode and pace that a player can name, share and play again. It gives the record page, lists, form buttons and activity stream a real job. |
| Role **lead** (`x_906694_opsfloor.lead`), which contains `player` | Opens Shift desk and may retire plans. |
| Fact columns on the score table | Charts of problems, streaks and costly services need them. |
| A second experience, the **Wallboard** | Only an experience with its own shell setting takes its own theme. |

## 2. Pages and routes

All pages belong to the installed experience: app configuration `80c58fa5df5447f1b3cba28068862cd7`, path `ops-floor`. We add rows with `Record()`. We do not change to `Workspace()`, because that would make a new app configuration and delete the rows of the framed game while people still use it.

| Route | Page | Parameters | Variants (order) | Who |
|---|---|---|---|---|
| `floor` | **Lobby**, named "Play" | | closed (10, inactive), lead (100), default (1000) | player. The lead variant has the audience "Ops Floor leads". |
| `shift` | **Shift**, the game | required `mode`; optional `pace`, `plan`, `go` | `mode=runbook` (100), `mode=live_queue` (200), default "No such shift" (1000) | player |
| `scores` | **High scores** | optional `mode`, `pace`, `tab` | default | player |
| `debrief` | **Debrief**: pick and compare shifts | optional `sysId`, `other` | default | player |
| `list` | **Logbook** | the parameters of the stock page | default | player |
| `record` | **Record**: score sheet or shift plan | required `table`, `sysId` | plan, `table=x_906694_opsfloor_plan` (100); score sheet, default (1000) | player |
| `home` | **Ops review**, the dashboard | the parameters of the stock page | lead (100), default (1000) | player |
| `simplelist` and `simple-list` | **Simple list** behind a chart | the parameters of the stock page | default | player |
| `how-to-play` | **How to play** | optional `tab` | default | player |
| `shift-desk` | **Shift desk** | | default | lead |
| `theme-check` | **Theme check** | | default | lead |
| `search` | **Search results** | `searchTerm` | default | player |
| `play` | The Lobby. The framed game before the switch | | default | player |

The prompt and the SDK spell the drill-down route in two ways, so two routes point to one page collection. Probe P15 shows which one is used, and the other goes.

**Sub-pages**, loaded into a viewport:

| Route | Parent page | Job |
|---|---|---|
| `briefing/{mode}` | each Shift page | How to play this mode, before the run |
| `handover/{mode}` | each Shift page | The end of the run |
| `log` | each Handover page | The shift log by hour or by change |
| `top-three/{mode}` | none, embedded | Three best scores. Used on the lobby. The Wallboard reads the scores by itself. |

**Page collections** (`sys_ux_extension_point`), with an empty app configuration on their routes:

- "Ops Floor guide", type tabs: Runbook 100, Live Queue 200, Keys 300, Pace 400, Access 500, What is true 600, and Next season 700, which is inactive.
- "Ops Floor help", type viewport: Rules, Keys. A viewport inside the Paused window and one in the Rules tab of a score sheet show Rules, with the mode as a parameter.

**Side icons:** Play, High scores, Logbook, Debrief, Ops review at the top; How to play and Shift desk at the bottom. The icon of Shift desk is hidden (`show` is false), because the shell drew it for players too, also with a role in `availability`. Leads have a button in their Lobby and a link in the All menu. The entry stays: the tab of the page takes its word and icon from it. That is seven entries, the limit for icons. Two more entries have no icon, one for each mode: the shell opens a page of this list in the first tab, and each other page in a new tab. So a game opens in the tab of the Lobby, and the tabs do not pile up. The plus menu offers New Runbook shift, New Live Queue shift and New shift plan. Every icon has a word.

**The Wallboard.** A second registry and app configuration, path `ops-floor-wallboard`, on the Portal App Shell with an empty `parent_app`. Pages: `wall` (landing: top three of both modes, shifts this week, latest shift), `not-found` and `no-access`. Links lead to the scores and the guide of the game. Role player, route ACL `x.906694.ops-floor-wallboard.*`. It has no way to play.

## 3. The clock

One state value named `game` holds the whole run. One timer moves it. Nothing else on the board page writes during play.

### The shape of `game`

```js
{
  round: 0,        // goes up by 1 at each start and each leave
  seq: 0,          // goes up by 1 each time the timer is set
  timer: null,     // the one timer
  base: 0,         // Date.now() at play time 0, moved on by pauses
  pausedAt: null,  // Date.now() of the pause, or null
  run: null,       // the engine state
  marks: [],       // { square, state, until }: WRONG or MISSED for 400 ms
  typed: 0,        // how many letters of the key pad are used
  padLeft: 0,      // Date.now() when the key pad last lost focus
  last: null,      // { key, at }: to drop a held key
  log: [],         // lines for the shift log
  result: null,    // the engine result, when the run is over
  view: { ... }    // the only part that nodes bind to, section 4
}
```

### One timer

`schedule(g)` clears the old timer and sets the next one for the earliest of three times:

1. the next due time of the engine (`nextDueAt` of the mode),
2. the end of a 400 ms mark,
3. the next second, when a status line waits.

There is no frame loop and no fixed tick. While a run waits for a choice, nothing is due and nothing is written.

```js
function schedule(g) {                    // only inside an update function
  helpers.timing.clearTimeout(g.timer);
  const { round } = g;
  const seq = g.seq + 1;
  const due = nextTime(g);                // play time, or null
  const timer = due === null ? null
    : helpers.timing.setTimeout(() => tick(round, seq), Math.max(0, g.base + due - Date.now()));
  return { ...g, seq, timer };
}

function tick(round, seq) {
  const now = Date.now();
  api.setState('game', ({ currentValue: g }) => {
    if (!g.run || g.pausedAt !== null || g.round !== round || g.seq !== seq) return g;
    const due = nextTime(g);
    const late = now - (g.base + due);
    const base = late > 100 ? g.base + late : g.base;
    return apply({ ...g, base }, advance(g.run, due), now);
  });
}

function press(square, now) {
  api.setState('game', ({ currentValue: g }) => {
    if (!g.run || g.pausedAt !== null) return g;
    return apply(g, enginePress(g.run, square, now - g.base), now);
  });
}
```

`apply(g, { state, events }, now)` adds the marks and log lines of the events, sets `result` when the run ends, draws the view, and calls `schedule`. A press that the engine did not take (no events) returns `g` itself, and then there is no write and the running timer stays. **A tick always sets the next timer**, also when nothing on the screen changed. If it did not, the clock would stop.

**Rules for every builder**

1. Always use the function form of `api.setState` for `game`. `api.state` is old inside a timer or a server answer: in the probes it was old in 720 of 720 timer calls after a write.
2. A timer or an answer from an old run does nothing: the round must match. A timer that was replaced does nothing: the number `seq` must match.
3. A late timer moves the clock, it does not skip a light. When a timer is more than 100 ms late, `base` moves by that much, and the player loses no time. The server allows this, because the play time can only be shorter than the real time.
4. Do not call `api.setStates`. Do not write `game` from a declarative handler.
5. Effects outside the state (focus, windows, spoken lines, saving) go out by `helpers.timing.setTimeout(() => send(effect, round), 0)` from inside the update function, never directly. If the runtime runs an update twice, the effect must be harmless: `send` drops a pair of round and number that it has seen.
6. Pause sets `pausedAt` and clears the timer. Resume shows 3, 2, 1, one second each, then adds the length of the pause to `base`. The countdown uses the same `timer` field and the same guards.

**Checked offline.** This pattern ran 240 whole runs with the real engine and stand-ins for the state and the timers: both modes, both pace settings, 30,067 presses that counted, 980 pauses, and 3 in 100 timers late by 100 to 400 ms. Each run ended with the same result as the same presses given straight to the engine. There was never more than one timer.

**Checked in a browser** (probe P1). Ten timers came 1 to 3 ms late. Of 20 cleared timers none fired. One update function runs once for each call. Rule 5 stays, because it costs nothing.

### How many writes

Measured offline with the real engine: 200 Live Queue runs at Standard pace, a player who presses every 220 ms, marks counted. The time was then drawn as four blocks. Now the css moves one bar, so the time costs no write.

| | Writes a second |
|---|---|
| Hour 1 | 1.8 |
| Hour 8 | 4.4 |
| Mean of a run | 2.9 |
| Worst single second | 13 |
| Runbook, mean | 3.1 |
| Runbook, worst second | 5 |

One write changes about one square. `floor_view` makes a new `squares` list for it, and keeps the old object of each square that did not change.

This is fast enough (probe P2). At 10 writes a second for 60 seconds, 600 of 600 writes were on screen within 50 ms: median 10 ms, 95 of 100 within 17 ms, longest 22 ms. Lights planned at 280 ms stood 269 to 292 ms. So `game.view` stays one value.

## 4. What the board binds to

`floor_view.draw(g)` makes `game.view`. All values are ready to show. No node on the board has a script or a formula with more than one comparison.

| Key | Type | Holds |
|---|---|---|
| `screen` | text | `ready`, `starting`, `playing`, `paused`, `counting`, `over` or `fault` |
| `squares` | list of 12 `{ square, css, text, name }` | The squares in board order. `square` is its number, 0 to 11, and never changes. `name` is the spoken name: "DNS, major, 2 presses left". |
| `head` | list of `{ label, value }` | The top bar. Runbook: Steps, At risk, Kept, Next. Live Queue: Score, and Queue while it is quiet. The losses have a part of their own, `lives`. |
| `progress` | `{ steps, now }` or `{ label, value, max }` | The changes of Runbook, or the hours of Live Queue |
| `time` | css text | Runbook only: the bar of the time for this press |
| `frame` | `{ text, css }` | Over the board, in the gaps around the squares: the frame, and the labels 2 MARKS LEFT, LAST MARK and LAST CHANCE. No word stands over a ticket |
| `banner` | `{ text, css }` | Over the changes or the hours, for 1.4 seconds: the name of a special hour or of the last change, a grade, a new best. A new level shows in `combo` |
| `lives` | `{ text, css, left, was, at }` | The life meter: `Error budget 4 of 5` or `Failed 1 of 3`, and one block for each loss that is left. `was` and `at` are its last change |
| `combo` | `{ text, css }` | Live Queue only: the multiplier and the streak |
| `choice` | `{ open, keep, next, keepName, nextName }` | Runbook only: the two cards, each with `text` and `css`, and their spoken names |
| `chase` | `{ text, value, max, name }` | The next goal and the bar on the way to it |
| `caller` | list with one `{ label }` | Runbook only: a line from a caller |
| `pulse` | `{ level, sources }` | The pulse under a tense moment. Level 0 is silence. `sources` starts as `[]`, and after that it always has one file |
| `line` | text | The status line |
| `total` | text | After a run: `1,170 points. `, before the line of the save |
| `step` | text | Runbook only: "1, DNS", for a screen reader |
| `count` | text | `3`, `2`, `1`, a word such as `Watch`, or empty |
| `tone`, `alarm` | list | `sources` of the two audio players: one address. Empty, `[]`, until the first tone. Changed only when a tone must play, and never set back to empty. |

A value stays the same object while nothing in it changed. Else its part draws again.

Address form in a binding: `["game", "view", "line"]`. The Repeater reads `["game", "view", "squares"]`. The card and the text inside it read the item: `{"type":"REPEATER_ITEM_BINDING","binding":{"address":["css"],"category":"value"}}`.

The text of a square is one or two short lines: the name of the service, and the word of its state. The css draws the letter, a sign for the kind, one dot for each press that is left, and the bar of the time. Every ticket and every miss has a word, never only a color:

| State | Ground, outline and sign | Word |
|---|---|---|
| idle | a tile: a quiet tone, one strong edge under it (3.9 to 1 in light, 3.5 to 1 in dark), a drawing of the service with a touch of the color of its column. Before a run one calm sweep of color goes over the board | |
| lit | the color of its column, or the look that the player chose, and a large drawing | no word, but the step is also spoken and can be shown as text |
| incident | blue, triangle | INCIDENT |
| major | orange, star | MAJOR |
| problem | violet, double outline, target | PROBLEM |
| hold | gray, dashed outline, a barrier and no bar | HOLD |
| wrong | dark red, cross | WRONG |
| missed | light red | MISSED |
| right, after a miss | green, tick | THIS ONE |

**The css of the squares.** No native part has a letter in its corner, a sign, press dots and a bar of time in one place. So the card and its text are stock parts, and the drawing is css of our own in the `css` property of Stylized text. `squareCss()` in `src/native/includes/floor-view.js` writes it, about 2,600 characters and 18 blocks for a quiet square:

- The first block styles the text of the square. The component puts its own prefix only before the first selector, so the rules that must win stand there.
- The key letter, the drawing of the service, the sign and the press dots are pictures in css: masks, clip paths and gradients on `::before`, `::after` and the boxes around the text. No file is loaded.
- The bar of time and the shake after a miss are css animations. The bar has a name of its own for each ticket, so a new ticket starts a new bar. With less motion the bar goes down in four steps, and nothing shakes.
- Two more rules serve a window below 760 px and the forced colors of the computer.

Why not twelve sets of native parts: one write now changes the sign, the words and the bar of a square together, and probe P2 measured that speed. The price: the later blocks trust the component to keep its css inside its own box. A platform upgrade could change that (section 20).

## 5. The Shift page

Two variants, Runbook and Live Queue, made by one function in the source, `shiftPage(board)`. They differ only in the choice cards, the bar of the time over the board and the caller (Runbook), and the streak (Live Queue). Page settings: auto reflow off, no scroll of the body, one breakpoint at 640 px, which hides the key pad. The side area goes under the board when there is no room beside it, because the row wraps.

```
shift_root                Container, region "Ops Floor" (the shell has the main region)
  top_bar                 Container, row
    title                 Heading 1: Runbook or Live Queue, and the pace
    steps_button          Button stateful           Runbook only: "Show each step: on" or "off"
    sound_button          Button stateful           "Sound: on" or "Sound: off"
    pause_button          Button                    only while playing
  numbers                 Container, row
    progress              Stepper (Runbook), Progress bar (Live Queue)
    banner                Stylized text             over progress, takes no press. game.view.banner
    head                  Label value stacked       items = game.view.head
    lives                 Stylized text             the life meter. game.view.lives. It stands before head
    combo                 Stylized text             Live Queue only: the streak and what it pays. game.view.combo
  status                  Container, row
    line                  Stylized text             text = game.view.line
    step                  Stylized text             Runbook only
  floor                   Container, two columns: board area, side area
    board_area
      services            Container, named region   name "Services"
        time_line         Stylized text             Runbook only: the bar of the time, 14 px. css = game.view.time
        board_stage       Container, relative
          board           Repeater, grid 4 by 3     repeatWith = game.view.squares
            square        Card Base Container       spoken name = item.name
              square_text Stylized text             css and text = item.css, item.text
          board_frame     Stylized text             over the board, takes no press: frame, last mark. game.view.frame
      cover               Container                 in the place of the board while it is hidden: the pause, the count,
                                                    and Loader Custom with "Stop waiting" while a run starts
      actions             Container, row
        close_button      Card Base Container       Runbook only: keep the points. game.view.choice.keep
        extend_button     Card Base Container       Runbook only: add a step. game.view.choice.next
        start_button      Button primary            "Start the shift", when ready
        key_pad           Input URL                 label "Key pad: Q W E R, A S D F, Z X C V"
    chase                 Container                 from the count to the end of a run
      chase_goal          Stylized text             the next grade or the own best. game.view.chase
      chase_bar           Progress bar              the way to it
      caller              Carousel text             Runbook only, one item: it turns only when the game changes it
    side                  Viewport, headless        Briefing, Handover
  sound_box               Container, 1 by 1 px, hidden from sight
    tone_player           Audio player              sources = game.view.tone
    alert_player          Audio player              sources = game.view.alarm: the tones of a loss
    pulse_player          Audio player              sources = game.view.pulse.sources, loop while its level is not 0
overlays
  paused_window           Custom modal              Resume and Leave run, the question before a run is left,
                                                    and help_area: a viewport with the rules of the mode
```

- **The board is one Repeater of twelve cards**, shown as a grid. Probe P2 measured it next to twelve fixed squares, and they are equally fast. The Repeater is the plainer UI Builder form, and the card is written once.
- **Every square has the same element id**, `square`. So `event.elementId` does not name the square. The script reads the item of the Repeater: `event.context.item.value.square`. The code of the page runtime puts the item there for each handler inside a Repeater. The browser test of a press in the Repeater passed (P3, second run).
- The Repeater has its grid in `overrides.layout`: type `grid`, `grid-template-columns` `repeat(4, minmax(0, 1fr))`, a gap of 8 px, and `version` `3.1.0`.
- **A click on a card does not give it focus.** Enter and Space work on a square only after Tab. After a mouse click the script puts focus back on the key pad (section 10).
- **The page declares a property named `screen`** (JSON). Without it the page never hears `isActive`.
- The side menu of the shell draws a moment after the page and moves the page by 46 px. So a run starts only after a press on a Play button, here or in the Lobby, and the count covers the move. The Lobby puts the moment of its press in the address as `go`. The page uses each `go` once, and only in the first 15 seconds, so an old link starts nothing. The page forgets the used `go` in a reload, so a reload in these 15 seconds starts a new run.
- **No text may be cut off in a square.** By its code, a Stylized text that is taller than its box can take keyboard focus, and the card under it then ignores the mouse press. So the text always fits, also at 390 px and with "Service Desk". In probe P3 the card was the only Tab stop. A real phone is not tested yet.
- The css of a square is a small style sheet (section 4). The probe squares used `white-space: pre-line` for the lines of the text, and `margin: 0 -1rem` to reach the edge of the card.
- **The page reads the settings of the Lobby** before the first board is drawn, and again when the player comes back to its tab. Sound and Show each step save the same setting.
- **Pause is a plain Button.** A Button circular is 60 px high, and the board would then be higher than 650 px.
- **One window at a time.** The shell shows one window, so Leave run asks inside the Paused window.
- `side` holds Briefing before a run and Handover after it. In the first runs the rules stay there. After the first finished run of a mode (`knows_runbook`, `knows_live_queue` in the settings) the place is empty during a run, and the chase stands alone.
- While paused, the board is hidden, so nobody can study it.
- The page opens with focus on **Start the shift**. A run begins only after a press, here or in the Lobby, so the browser allows sound.

### The other sub-pages

- **Briefing.** Heading, a Stepper with the parts of a turn (a press makes the line of that part bold), one line on scoring, and the button "Start the shift", which asks the board to start. The property `running` is `no`, `first` (a run is on: rules and no button) or `yes` (a run is on, and the player knows the rules: nothing). Three variants: Runbook, Live Queue, default.
- **Handover.** One property, `facts` (JSON). Heading by end reason. The score in 40 px, a Carousel text with one item that rolls once from 0. The stamp NEW BEST, only when the save says so. Highlighted value for Complete, how far the shift came (`Reached hour 6`, `2 of 6 changes closed`) or PRACTICE. Star rating, read only: the grade of the score, with a line that says how many points the next grade needs. A Confirmation message for the save, and "Save again" when it failed. Split button: Change mode, with Play again in the arrow. The main Play again stands under the board, at all widths. The lesson. One line from a caller. Label value tabbed for the best, the rank and the facts. A folded Stylized Container "More about this shift" with the Log. Not on the page: Related content, which showed nothing in the browser test, and the joke signature.
- **Log.** A Timeline with one bar for each hour or change and a mark for each pause, and the same lines as text under it. It has its own viewport on Handover. In the Timeline each hour or change takes one hour of a day that starts at 8, because the run has no real hours.

The order on Handover is fixed: score, grade, save, next action, lesson. The folded panel comes last, so the page is short when it opens.

## 6. The other pages

One job for each page, one primary button, and filters in one place.

**Lobby** (`floor`). A new player (no finished game and no finished lesson) sees one block only: **Start here** opens the lesson on How to play, and a quiet **Skip the lesson** shows the page of all others. That page has two Template cards, one for each mode, with three short steps and the own best with its grade. The player chooses a card, and **one Play button** under the cards starts the chosen game. **It is the only loud button**: until 2026-12-24 each card had its own, and the owner asked why there were so many. Radio buttons for the pace stand beside it. The shift of the day is in a folded part under it, which opens by itself while a ranked try is open. Until the number of shifts and the settings are here, only the title shows. Under it: your five latest shifts (List - Simple), top three (embedded page), ready plans (Template cards, fed by our composite broker `plan_cards`), the saved chart "Shifts this week". A folded "Settings" part: Toggle for sound, Toggle "Show each step in words", Checkbox "Skip the practice notice next time", Color selector with four safe looks for a lit square. A folded "Save as a plan" part: name (Input), note (Textarea), Save. A line says whose name the score will carry. The lead variant has today's numbers and a button to the Shift desk near the end. The numbers, the plans and the lists are read again when the player comes back to the tab.

**High scores** (`scores`). A line above the cards says how far the first place is: "First place has 1,491 points. Your best is 1,240. 251 to go." It shows only on page one of a list with a mode, a pace and no other filter, because only then the top card is the first place. **Play this board** beside it starts that board. Tabs:

- **High scores.** Three Grouped buttons in one row (mode, pace, cards or list), and a Pill list that shows the filters in use. A folded "More filters" part holds the list picker, quick filters, a date and the number of a shift. Below: cards or a list, with Pagination. The cards are a Repeater and not a Data set, because they follow filters that change while the page is open. A row opens the score sheet. Empty state with a Play button. Above the filters stands the field **Find a shift or a plan** (Input): Enter or its button opens the search page of the game.
- **My shifts.** Contact card and picture, three overview tiles (shifts, best, average) that change the list below, a month calendar.
- **Stats.** One mode filter for all charts, a date range, the saved chart "Shifts this week", shifts for each day, by mode and by pace. Best score, average score, my average and average by pace stand once for each mode, because the modes count points in their own way. A press on a bar filters the list and opens it. The drill-down of the chart would open another page and lose the filters.

All filters write one state value, `filters`. One script, `scores_query`, turns it into one encoded query. Record Watcher adds the note "New high score. Show it." It never reorders the list by itself.

**Seasons.** The points of version 1 and version 2 of the engine cannot stand side by side. So each list and chart of points (High scores, Top three, the Wallboard, the four best lists of the Logbook, "my best", the dashboard) reads one season only, with the constant `SEASON` of `player-parts.js`. The lists of all shifts, the calendar and the charts that count shifts keep both.

**Debrief** (`debrief`). Left panel: list menu. Middle: the list, 50 shifts at most, from the **Record list** bundle. Right: the picked shift as a form, from the **Form** bundle. Its controller reads the picked row, not the address. A bar at the bottom: "2 shifts picked. Compare." Compare shows two shifts side by side with the Comparator, against your best or against another shift. The List selector picks the facts. The lesson can float in a small window.

**Logbook** (`list`). The stock list page. Lists: My shifts, Latest shifts; Best standard and Best relaxed for each mode; My plans, Ready plans; All plans (leads). Latest shifts are grouped by end reason, and My shifts scroll without pages. The best-score lists are plain: no check boxes, no count, no colors. The plan lists wrap long names and mark the word DNS. Leads cannot save or share All plans. End reason in words with a color. No New, Edit or Delete on score lists.

**Record** (`record`). Our copy of the stock record page.

- *Score sheet*, read only. Title is the number. Facts in the header, a ribbon with the card of the player, Record tags to sort your own shifts, Details and Other shifts as tabs, Lesson and Rules in the side panel. Rules shows the help page for the mode of the open shift. Buttons: Play this mode, Compare with my best.
- *Shift plan*. Form, a **Prepare** tab with a playbook, handover notes, two templates (Monday morning, Patch night), pictures, shifts played from this plan. Buttons: Play this shift (arrow: Play relaxed), Save, More: Copy plan, New seed; leads also get Retire.

**Ops review** (`home`). The dashboard, section 11.

**Shift desk** (`shift-desk`). For leads. Plans by state in four columns of cards with Retire, "Retire all played plans" and "Delete my drafts" (both ask first and give the number), a plan editor, all shifts with a condition builder, the latest plans and scores in one feed, the numbers of the rules (read only), the app version. A part "Under the floor" links to the game in UI Builder, its overview, its settings and Theme check. That part shows only to an admin, because the stock broker behind the picker runs only for one.

**Search results** (`search`). Finds shifts and shift plans. A press opens the record page. Players come here from the field on High scores, which opens `search/<id of the search view>/params/search-term/<word>`. The search in the header is not for players: the platform shows its results on a page of its own and refuses a user with only the player role. The header opens our page only when the instance is set to use the page of the workspace. We do not change that setting, because it is for the whole instance.

**How to play** (`how-to-play`). First **the lesson**: the real twelve squares, one sentence at a time, no clock and no score. The player does one change of Runbook, or one ticket of each kind of Live Queue, and a wrong press shows the right square. At the end one button starts the real game. Under it, with the heading "All the rules": tabs from the guide collection. Pictures of the services, a key map as a 4 by 3 grid, a Carousel through one change, a service guide as a tree and as a map, a Checklist, questions and answers, word help in popovers, a sound check, and "Was this rule clear?". The answer No opens a worked example, with the part Collapse. Below 640 px the map of the services is not there, because its words would be too small, and the text beside it does not name it.

**Theme check** (`theme-check`). Our copy of the stock preview page.

### The shift of the day

Every player gets the same board once a day: the same seed, a mode and a name. The two games take turns, and 35 names follow each other. The day is the day in Denver. Standard and Relaxed have a list of scores each.

- **One ranked try for each player and day.** After it, the same board stays open for practice, and nothing is saved.
- A shift that was opened and left counts as the try. A start whose answer never came is given again. A player who left the board can end the try on the Lobby. A Confirm and destroy window asks first.
- A run of days in a row counts as a streak. A weekend does not break it.

Where it shows: a card on the **Lobby**, a tab **Shift of the day** on High scores with the last 31 days of the player, a block on the **Wallboard**, and the place of the day on **Handover** after the save. Each list reads the day again when a new score comes in. Section 8 has the data.

### The celebration pictures

After a save, Handover and the Lobby can show one small picture that moves once: a new grade, a best score, the shift of the day, or a complete shift. Only the first one that fits shows.

- The player is the stock part **Animation**. It stands in a Repeater with one item or none, because the part reads its file only once.
- The four drawings are original. The server makes them as Lottie files, and a route of the app sends them (section 8).
- With less motion there is no picture. If the file does not come, the place stays empty and the words say it all.

## 7. State on each page

| Page | Name | Type | First value | Who writes |
|---|---|---|---|---|
| Shift | `game` | JSON | the empty game of section 3, with `view.squares` of twelve idle squares and `view.tone` `[]` | only `floor_control` |
| Shift | `ticket` | JSON | `{ "round": 0, "run_id": "", "best": null, "practice": false }` | `shift_run_issued`, `shift_practice` |
| Shift | `telling` | JSON | an empty note | the last note on the ranked try, `opened` or `left`, until the server has it: `shift_run_issued`, `shift_leave`, `shift_saved`, `shift_noted` |
| Shift | `save` | JSON | `{ "round": 0, "state": "none" }`; states `none`, `saving`, `saved`, `failed`, `practice` | the save scripts |
| Shift | `go_used` | text | empty | the last `go` of the address that started a run |
| Shift | `settings` | JSON | `{ "muted": false, "say_steps": false, "skip_notice": false, "lit": "column", "knows_runbook": false, "knows_live_queue": false }`, then the saved ones | `shift_loaded`, `shift_settings` |
| Shift, Lobby | `settings_early` | JSON | empty | what the player changed since the last read of the settings began. `shift_loaded` and `lobby_loaded` merge it into the answer and save both together |
| Lobby | `mode`, `pace` | text | `runbook`, `standard` | handlers |
| Lobby | `settings` | JSON | as above | `lobby_settings`, `lobby_loaded` |
| Lobby | `settings_read` | text | `waiting`, then `here` or `failed` | `lobby_loaded`. Before `here` nothing is saved, or the old settings would be lost |
| Lobby | `rules_open`, `plan_open` | true or false | false | handlers |
| High scores | `filters` | JSON | mode and pace from the address | `scores_filter` |
| High scores | `list_query` | text | the query for `filters` | `scores_query` |
| High scores | `page_number` | number | 1 | handler |
| High scores | `tile` | text | `count` | handler |
| Debrief | `picked` | JSON list of sys_ids: the ticks | empty | `debrief_pick` |
| Debrief | `pair` | JSON list of two sys_ids: the shifts that Compare shows | empty | `debrief_compare` |
| Debrief | `facts` | JSON list | six facts | handler |
| How to play | `tab`, `word` | text | `runbook`, empty | handlers |
| Shift desk | `desk_query` | text | empty | handler |

`filters` on High scores is kept in the address with a `state_persistence_config` entry.

## 8. Server: brokers and data

### One core, two doors

The code of `score-api.ts` that touches tables moves to `src/server/score-core.ts`:

```ts
export function startRunCore(input: { mode, pace, plan? }): Answer
export function saveScoreCore(runId: string, body: unknown, facts?: unknown): Answer
export function myNumbersCore(): Answer
// Answer = { ok: true, status, data } | { ok: false, status, code, message }
```

The REST routes keep their addresses, requests, answers and status codes. They become thin callers of the core. One new route, `GET /numbers`, calls `myNumbersCore` and serves the REST broker. The present tests must pass with no change.

| Broker | Kind | Input | Runs | Answer |
|---|---|---|---|---|
| `start_run` | Transform, changes data | `mode`, `pace`, `plan`, `round` | when called | `{ ok, round, data: { run_id, seed, best } }` |
| `save_score` | Transform, changes data | `run_id`, `score` (JSON), `facts` (JSON), `round` | when called | `{ ok, round, data: { duplicate, number, sys_id, score, best, is_best, rank } }` |
| `my_numbers` | REST, `GET /api/x_906694_opsfloor/game/numbers` | none | when the page opens | shifts, best and latest score for each mode and pace, shifts this week |
| `daily` | REST, `GET /api/x_906694_opsfloor/game/daily` | none | when the page opens, and after a new score | the shift of today, its best scores, the player's own try, streak and last days |
| `daily_note` | Transform, changes data | what happened: opened or left | when called | the state of the try |
| `compare_shifts` | GraphQL | an encoded query with two sys_ids | when called | two shifts with player and plan |
| `plan_rows` | GraphQL | an encoded query | inside `plan_cards` | the plans of the query |
| `plan_filter` | Scriptlet | `plans`, `mode`, `pace` | inside `plan_cards` | the plans, those that fit the choice first |
| `plan_cards` | Composite | `query`, `mode`, `pace` | when the page opens and when a choice changes | the plan cards: `plan_rows`, then `plan_filter` |

- Each **Transform and REST** broker has an execute ACL of type `ux_data_broker`, named by its sys_id, with the role player. The GraphQL, Scriptlet and Composite brokers get none. A Scriptlet runs in the browser on data that the page has already, and the access rules of the tables protect what the GraphQL brokers read.
- Debrief and the Lobby keep a stock look-up as the second way. It runs only when our own broker fails, so a player sees the shifts and the plans in both cases.
- `private` is false and `mutates_server_data` is written on every row that has the field.
- Call `start_run` and `save_score` with `EXECUTE`. Call every read with `REFRESH`. The wrong one does nothing and shows no error.
- A REST broker calls a path of the same instance as the person who is signed in. It stores no credential.
- `round` goes in and comes back. An answer with another round is dropped.
- The refusal `practice_plan` of `start_run` also has `seed`, the seed of the plan. So the practice run has the board of the plan, also when Start was quicker than `plan_row`.
- The server refuses unknown fields, and it never reads a player from the input.
- The page waits 10 seconds for an answer. After that a start becomes a practice run, and a save shows "The score was not saved." with **Save again**. Save again sends the same run id and the same numbers. After a refusal for good, which is each one but `save_failed`, there is no Save again: Play again is the main button.
- A new start deletes the player's older run rows of the same mode, and no others. So a paused run on the other board can still be saved. For the same reason, Play again during a save waits until the score is saved, and then starts by itself. If the save fails, or the player has left the page by then, nothing starts.
- `DATA_OP_FAILED` does not name its round. It counts only while a save is out, so it can never mark a new run.

### The shift of the day

- `src/server/daily-core.ts` holds the core, and `daily-rules.js` the name, the mode and the streak of a day.
- The first start of a day draws the seed and keeps it in a row of the run table, with the run id `day-<date>`. No player can read that row, so nobody sees the board before the start.
- A start asks `start_run` with the plan `daily-<date>`. It writes one row in `x_906694_opsfloor_daily` with the state `issued`. The states after that are `playing`, `saved` and `left`.
- **Two unique indexes** decide, not a look before the insert: one on `claim`, the day and the player, and one on `run_id`. So two starts at the same moment give one try.
- The answer of `save_score` also has the place of the day, the number of players and the streak.

### The celebration pictures

`GET /api/x_906694_opsfloor/game/animations/<name>` sends one Lottie file. The names are `grade`, `best`, `shift_done` and `daily`, and any other name gets an error. `src/server/animations.js` draws them, so no file comes from outside. The route needs the role player and reads no table. The browser keeps a file for one day. The part Animation takes only an address, which is why this is a route and not a value in the page.

### The save stays safe

1. **One row for each run.** The unique index on `x_906694_opsfloor_score.run_id` decides, for both doors and for two saves at the same moment. The look before the insert is only a quick answer. Probe P7 proves it.
2. **The player** is `gs.getUserID()`, through the run row.
3. **The checks** of `score-rules.js` run for both doors.
4. **Facts are separate.** `src/server/run-facts.js` checks them with its own pure function. Facts that do not fit are dropped, `facts_ok` is set to false, and the score is still saved. `isScoreBody` does not change, so old requests stay valid.
5. No page uses a Create, Update or Delete Record step on a run or a score. Those steps are used only for a player's own plans, and the ACLs refuse anything else.

### Tables

**Score**, new columns, all optional: `plan` (reference to the plan), `changes_closed`, `changes_failed`, `lost_by_adding`, `backouts_saved`, `tickets_closed`, `tickets_lapsed`, `holds_pressed`, `problems_fixed`, `problems_escalated`, `best_streak` (whole numbers), `worst_service` (choice of the 12 service codes), `facts_ok` (true or false). They come from the engine result. One more, `title`, is worked out by the platform when it reads the row, so old rows have it too, such as "Live Queue shift, Standard pace, 1240 points". The header search shows it as the title of a result. Old rows stay empty, and charts of facts filter on `facts_ok=true`.

**Run**, one new column: `plan`.

**Shift plan** (`x_906694_opsfloor_plan`), prefix OFP, audited: `number`, `name`, `mode`, `pace`, `seed` (optional), `state` (draft, ready, played, retired), `owner` (reference to the user, set by the server), `handover` (journal).

- A plan **without a seed** starts a counted run. The server draws the seed, as now.
- A plan **with a seed** is always a practice run. The player could have learned it, so nothing is sent. The page says so before the start, in the status line.
- A ready plan becomes `played` in the first save of any player, in the core. A played plan can still be read and played by everybody, until a lead retires it. A draft that its owner plays stays a draft, or others could then read it.
- The business rule on the table keeps a plan as its owner made it. The owner may change a draft. After that only the state moves on: ready to played by a save, and any state to retired by a lead. A lead cannot change the name, mode, pace, seed or owner of the plan of another player. Handover notes stay open to all who may write the plan.

Every choice column has a `dropdown` setting. Without it the platform shows the value and not the label. Scores and plans have a text index and a list view `text_search`, which the search reads.

### Data on the pages

Rich pages use look-ups, Aggregation, the EVAM resource for cards, Record Watcher, user and preference look-ups, and the chart resources. The number of the season is a constant in the source, not a setting. The Shift page has only `start_run`, `save_score`, `daily_note`, one look-up for a plan, and the preferences. Every list reads with the rights of the player.

## 9. Events, handlers and scripts of the Shift page

### Page events (`sys_ux_event`)

| `event_name` | Fields | Sent by | Handled by |
|---|---|---|---|
| `OPSFLOOR_SHIFT#SAY` | `text`, `urgent` | `floor_control` | the Shift page: ARIA live update |
| `OPSFLOOR_SHIFT#PAUSED` | `round` | `floor_control` | the Shift page: opens `paused_window`, sets the page title |
| `OPSFLOOR_SHIFT#RUN_OVER` | `round` | `floor_control` | the Shift page: `shift_run_over` |
| `OPSFLOOR_SHIFT#FAULT` | `round` | `floor_control` | the Shift page: one safe message, back to `ready` |
| `OPSFLOOR_BRIEFING#START_REQUESTED` | | the Shift page, for a press on Play in the Lobby | the Shift page: `shift_start` |
| `OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED` | | Handover | the Shift page: `shift_start` |
| `OPSFLOOR_HANDOVER#SAVE_AGAIN_REQUESTED` | | Handover | the Shift page: `shift_save` |
| `OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED` | | Handover | the Shift page: go to `floor` |
| `OPSFLOOR_RECORD#PLAY_REQUESTED` | `table`, `sys_id`, `pace` | form and list buttons | the record page: go to `shift` |
| `OPSFLOOR_LIST#COMPARE_REQUESTED` | `sys_ids` | list button | the Debrief page |

The API name is the scope and the name: `x_906694_opsfloor.OPSFLOOR_SHIFT#SAY`. Scripts call `api.emit` with `event_name` only. Page links, windows and the loading state go to the shell through relay events named `<EVENT>_RELAY_<page sys_id>`.

### What happens

| When | Then |
|---|---|
| Page ready | `shift_ready`: read `mode`, `pace`, `plan`; draw the empty board; focus on Start. The viewport loads Briefing. With a new `go` the run starts at once. |
| Start, Play again, Briefing asks | `shift_start`: clear old alerts, round + 1, screen `starting`, call `start_run`, set a 10 second limit. A plan with a seed skips the call. |
| `start_run` answers | `shift_run_issued`: if the round and the screen fit, keep the ticket and start the clock. If the answer is an error, start a practice run. |
| A square is clicked | `shift_press`: the square from `event.context.item.value.square`, the time from `Date.now()`, then focus on the key pad if it had focus just before (section 10) |
| The key pad loses focus | `shift_pad_left`: note the time |
| A letter arrives in the key pad | `shift_key`: `key(event.payload, Date.now())` (section 10) |
| The page property `screen` changes | `shift_active`: when `event.payload.name` is `screen` and `isActive` goes to false, pause |
| Close or Add | `shift_choice` with `close` or `extend` |
| Pause, or the page is left | `shift_pause` |
| Resume | `shift_resume`: close the window, 3, 2, 1, focus on the key pad |
| Leave run, Stay | `shift_leave`: show or hide the question, say it, and put the focus on Stay or Resume |
| Leave run, confirmed | `shift_leave`: round + 1, screen `ready`, the pace and the plan of the address, focus on Start. The run is not saved. |
| The run ends | `shift_run_over`: load Handover, then `shift_save` |
| The save ends | `floor_shift` puts the focus on `again_button` under the board, or on `save_again_button`, after one second |
| `save_score` answers | `shift_saved` or `shift_save_failed`, if the round fits: write `save`, load Handover's facts again, show an alert, tell the shell that the page is clean |
| `mode` in the address changes | The shell opens the other board. The run on this one is paused, because the player left. |
| `go` in the address changes | `shift_ready`: with a new `go` and no open run, a run starts a moment later with the pace and the plan of the address. |
| `pace` or `plan` in the address changes | `shift_ready`: with no open run, draw a new empty board and load Briefing. An open run or a score that is not saved stays, a notice says so, and the next start takes the new pace and plan. |
| Anything throws | `floor_control` sends FAULT. The clock stops. The board never freezes. |

A running game marks the page as dirty, and the shell shows a dot on its tab (probe P5). The shell should then ask before the browser tab closes. That question is not tested yet.

### Client script includes

| Name | Made from | Gives |
|---|---|---|
| `floor_engine` | the files in `src/client/game/engine/` | `createRun, advance, press, choose, view, result, nextDueAt, ENGINE_VERSION` |
| `floor_text` | `text.js` and the names in `squares.js` | all words, `statusFor`, `endFacts`, `lesson` |
| `floor_sound` | `sound.js` (`tonesFor`) and a tone builder | `sourcesFor(events)`: tones as data addresses |
| `floor_view` | new, `src/native/includes/floor-view.js` | `draw(g)` |
| `floor_control` | new, `src/native/includes/floor-control.js` | `ready, look, calmed, planned, start, issued, practice, press, key, padLeft, choose, refocus, pause, resume, leave` |

- Every include has the form `function include({ imports }, api, helpers) { ... return { ... }; }`, `script_api_version` 2.0.0, access `package_private`, and an `api_name` that we write: `x_906694_opsfloor.floor_engine`.
- `scripts/build-includes.mjs` writes the code of the first three from the game files, with the bundler the project has. No one edits the output. A test compares it with the source, so the two games cannot drift apart.
- The engine is about 26,000 characters in five files. That fits: 68 of the 235 stock includes on the developer instance are longer than 8,000 characters, and the longest has 69,523.
- `engine/index.js` gets one new export, `nextDueAt(state)`. It only reads. No rule changes.
- `floor_control` takes the timer functions from `helpers.timing`, and the time from the plain name `Date`. `globalThis` does not exist in a 2.0.0 script. Node tests give it a false `helpers` and run it with a false `Date`.
- Every client script lists the includes it uses in its own `includes` field, also the ones that another include uses.
- Allowed globals: `Date`, `Math`, `JSON`, `Promise`, `console`. No `window`, `document`, `globalThis`, `fetch` or `crypto`, and no bare `setTimeout`. A practice seed comes from `Math.random`. That is fine, because a practice run is never saved.

## 10. Keyboard

The letters stay: Q W E R, A S D F, Z X C V. The board does not move.

**The key pad** is an Input URL component, because it sends each letter at once: 5 to 23 ms after the key press in probe P4, 15 of 15 letters. The plain Input waits 250 ms, and so do Textarea and Typeahead. The field stays visible under the board with a short label. Start and Resume put focus on it, and so does a click on a square, by the next rule. Focus came back each time in the probe.

**Focus after a press.** A mouse click and Enter on a square send the same event. After a click, focus must go back to the key pad. After Enter it must stay on the square, or a player who uses Tab loses the place at every press. The field tells them apart: it sends `NOW_INPUT_URL#INVALID_SET` each time it loses focus, and a mouse click takes the focus away just before the press. So `shift_pad_left` keeps that time, and a press puts focus on the key pad only when the field lost it less than 500 ms before. This comes from the code of the component and is part of the second run of P4.

The same rule holds for the buttons beside the game (Sound, Show each step). The two choice buttons go away after a choice, so after them the focus always goes to the key pad, also after Enter.

**The red line "URL is invalid".** The field shows it when it loses focus with letters in it. The probe turned the line off only after the first one had come, and that does not help. The code of the component shows the way. Set these four properties as fixed values, from the first draw, and never bind or change them:

| Property | Value | Why |
|---|---|---|
| `manageInvalid` | true | The field adds its own message only when this is false |
| `invalid` | false | No red border |
| `manageValue` | true | On blur the text does not go into `value` |
| `value` | empty text | With an address in `value`, the field turns into a link with an Edit button |

Do **not** start the field with a valid address. That was the first idea, and by the code it turns the field into a link, so nobody can type in it. The browser test passed for normal typing (P4, second run).

Enter and Escape in the field make it lose focus, by its code. The same goes for a click somewhere else on the page. Then the player clicks in the field to use the keys again.

How `floor_control.key(input, now)` reads it. `input` is the payload of the event, `{ name, data, fieldValue }`:

1. `fieldValue` is the whole text of the field, and `data` holds the letters of this one event. When `data` is a text, it holds the new letters. When `data` is missing, the new letters are the part of `fieldValue` after `game.typed`. When `data` is null (a paste or a deletion), there are no new letters. In each case `typed` becomes the length of `fieldValue`. `typed` does not go back to 0 at a start, because the field is not cleared.
2. `q w e r a s d f z x c v`, small or capital, press a square. `1` closes the change. `2` adds a step. `p` pauses. `m` turns the sound on or off. Everything else is ignored.
3. **A held key.** The same letter less than 110 ms after the last one is dropped, and its time counts as the last one. A slow key repeat, such as the default of a Mac, comes each 90 ms, and a fast finger needs more than 110 ms for each press. The first repeat of a held key can still count as one press.
4. The field is not cleared during a run, because clearing it costs a write.

The letters follow the letter on the key, not the place on the keyboard. On a French keyboard the player types the letter that the square shows.

**Without the key pad:** Tab goes to each square, Enter or Space presses it. The same 110 ms rule covers a held Enter. It does not cover a mouse click, because a mouse does not repeat by itself.

**Commands with Alt** work since 2026-12-24 (probe P18): Alt+P pause, Alt+1 close the change, Alt+2 add a step. They are never needed. Never use Alt+Q or Alt+0. For a new key, check the deny list first. Install one row at a time and check after each row that the shortcut help of the shell still opens. A bad row could stop shortcuts for every user, so the row is switched off at the first sign of trouble.

What the runtime does with them: the type `page_level` keeps the keys inside the pages that name the shortcut in `keyboard_shortcuts`. On another page the key press goes on untouched. But the entry shows in the shortcut help of every page, and nobody can give the same keys to another shortcut. So before an install on another instance, look for Alt+P, Alt+1 and Alt+2 in `sys_ux_keyboard_shortcut` and in `sys_ux_user_override`.

A script that only a shortcut names is not sent to the browser: the page takes the key and nothing happens, with no error (seen on 2026-12-24). So Alt+P names the script of the Pause button, and Alt+1 and Alt+2 send the page event `OPSFLOOR_SHIFT#CHOICE`, which the page handles with the script of the two choice buttons.

**The way back.** First stop: set `active` to false on the `sys_ux_keyboard_shortcut` row and reload. Full removal, in this order: empty `keyboard_shortcuts` on the Shift pages, delete the shortcut row, and delete its definition last. A shortcut with no definition may have no component tag, and one such item stops the shortcuts of everybody.

On a phone the key pad must not take focus, or the phone would show its own keyboard over the board. A script cannot see the width of the window. So below 640 px the page hides the key pad with its breakpoint, and the call for focus finds nothing. Check on a real phone and on a tablet that no keyboard opens and no error shows.

## 11. Lists, record page, buttons and dashboard

**Lists.** `UxListMenuConfig()` "Ops Floor logbook" with the five groups of section 6. One applicability row for each list: Players or Leads. "All plans" is for Leads.

**Views.** `ops_floor` (score, Runbook), `ops_floor_queue` (score, Live Queue), `ops_floor_new` (new plan). Two view rules choose by `mode`, and both act only in this experience.

**Record page.** Start from a copy of the Global page "Record", for the score sheet and the plan. Read it once from the developer instance and write page, screen, route and scripts as `Record()` rows with new ids. Do not start from the page that `Workspace()` builds: it has no viewport `contextual_sidebar`, so a side tab made by records never shows there (a test proved both).

**Ribbon** on the score sheet. One stock card, Customer 360, reads the user in `x_906694_opsfloor_score.player` and shows who played. Rows: `sys_ux_ribbon_config`, `sys_aw_ribbon_setting`, `sys_ux_ribbon_config_setting`, and the page properties `ribbonConfigId` and `ribbonLocation` (`header`). The settings text `attrs` is empty on every row of the developer instance, so its form is a guess until probe P14.

**Playbook "Prepare a shift"** on a shift plan. `PlaybookDefinition()` from `@servicenow/sdk/automation`, started when a plan is created. Core activities only, five cards: read about the mode and the pace, choose them on a small form, write a handover note, decide about a practice run on a small form, set the plan to ready. The plan page shows it as the fixed tab **Prepare**. Shift desk shows the same playbook for the picked plan with the Playbook component. It has its own `sys_playbook_experience` row and a configuration row: all cards show with their state, and the first open one is unfolded. The install leaves a playbook as a draft. A person must activate it on the instance, and that needs a yes from the owner. It sends no message to anybody.

**Buttons.**

| Button | Where | Kind | Does |
|---|---|---|---|
| Play this shift, Play relaxed | plan, plan card, ready plans | client action with a payload | sends `OPSFLOOR_RECORD#PLAY_REQUESTED` |
| Play this mode | score sheet | client action | the same event with mode and pace |
| Compare, Debrief | score lists, Debrief | list action, needs a picked row | `OPSFLOOR_LIST#COMPARE_REQUESTED` |
| Copy plan | plan | UI action with a workspace script | asks for a name, makes a draft |
| New seed | seed field of a plan | field decorator, with a question first | writes a new practice seed |
| Retire | plan lists, plan, plan board | server action, leads only | state `retired` |
| Mark ready | My plans | UI interaction: server script, notice, refresh the list | own drafts become `ready` |

One action configuration holds them all, and one form layout for each table. Write `specificity`, the helper rows, an empty `client_action` where it is not used, and the role names as a list.

**Dashboard "Ops review"**, visible in the game, readable by players. A filter for mode and pace and the number of shifts stand above the tabs. Each tab starts with one sentence that says what to look for.

| Tab | Charts |
|---|---|
| All play | shifts for each week by mode, best score of each day and average of the last 7 days (one chart for each mode), calendar, mode by pace, latest shifts |
| Runbook | how shifts end, score against play time, spread of scores |
| Live Queue | hours finished, share of the error budget used, best streaks |
| Problems | fixed against became a major, services that cost the most, costly service by hours finished, tickets missed for each service |

- Every number opens the shifts behind it.
- No chart mixes the scores of the two modes. Scores show no decimals.
- The part above the tabs leaves its first three columns empty, because the platform draws its fold button there.
- A chart of facts says "Shifts since the facts were added", because older rows have none.
- A chart needs words, not only color. One accent for the mark that the sentence is about, the rest in ink and gray.
- No chart ranks players by failures. High scores are the only ranking.

## 12. Look

`DESIGN-PERSONAL.md` in the owner's design system is the source. In the game the shell of the platform stays as it is, because a theme there would reach other pages. So:

- **Color** comes from the color names of the platform, so light, dark and high contrast all work: `rgb(var(--now-color_text--primary, 0,0,0))` for ink, `--now-color_background--primary` for paper, `--now-color_background--secondary` for surface. The accent and the alarm use the closest names of the theme. Each has the value of the design system as its fallback.
- **Shape:** radius 0, rules of 1 px, no shadow (`hideShadow` on every card), no gradient. Spacing 4, 8, 12, 16, 24, 32. Text 12, 14, 16, 20, 28, regular and bold only, figures of equal width.
- **A lit square has one color for each column** (`column`), so its place is easier to remember. The other looks are plain dark, blue and green. Focus is a 2 px ink line with a 2 px gap, so it never looks like a lit square.
- **Red** is only for a miss, a lost budget mark and the last mark. The **accent** is only for one mark in a chart. On the board each kind of ticket has a ground of its own.
- **Windows:** the safe action first, and each button is named by its verb.
- **Motion only on the board and the score**, only as an answer to a press or a ticket, never in a loop, and off for a player who wants less. Two switches count: "reduce motion" of the computer, and "no motion" in the preferences of the platform (`glide.polaris.animation_disabled`). The Animation part plays one picture, once, after a save, and never with less motion.
- Stock parts keep their own round corners where they give no setting. We do not fight them with style tricks. Probe P22 lists which ones look wrong, and those are swapped for a plainer part.

**The Wallboard** takes the full theme: the exact token values, radius 0, our logo in the header, the footer "For fun only", our error pages. Source Sans 3 ships only if its open license text ships with it. The fallback is Segoe UI, then sans-serif. It has one light look for everybody: the platform gives a theme to an audience and not to a dark mode, and a screen on a wall has no mode of its own.

## 13. Words and translations

- Every text on a page is a translatable text with a key. The scripts of Shift desk, High scores and Theme check that translate list their texts in `required_translations`.
- The game itself takes its words from the include `floor_text`, which holds them in English. So no text is looked up during a run, and these words cannot be translated yet.
- Only English ships. A second language needs message rows for the pages, and a second `floor_text` for the game.
- Numbers use `toLocaleString('en-US')`, as now.
- The words in code, tables and ITSM (incident, major, problem, hold) stay the same on every page.

## 14. Phone, access and sound

**Phone.**

| Width | Board page |
|---|---|
| wide | board and side area next to each other, all of Play in 660 px |
| no room for both | the side area goes under the board, because the row wraps. No breakpoint does this. |
| below 760 px | smaller words, letters and pictures in the squares, by a rule in the css of the board |
| 640 px and less | the key pad is hidden. This is the only breakpoint of a page. How to play also hides its map here. |

At 390 px a square is about 90 px wide. Test with the longest name, "Service Desk". Tables become cards, columns become one stack, and the panels on Debrief become steps.

**Screen reader.**

- Each square is a button with a full name: "DNS, major, 2 presses left".
- One polite status line, at most one message each 1000 ms, the most important first. Losses are urgent. A line that must wait goes out with the next write of the board, so it needs no timer.
- In Runbook each step is spoken as "1, DNS". The setting "Show each step in words" also shows it as text.
- A Heading cannot take the focus: by its code it draws a plain heading with no Tab stop. So when the save has ended, the end of the run and the score with the save line are spoken, and one second later the focus goes to Play again, or to Save again after a failure that can go better. A press on Save again hides that button, so the focus goes to Play again at once. Both stand under the board, at all widths, and only one of them is the primary button. The second is there so that a last press on the board does not start a new run. For the same reason Play again does nothing in the first 0.6 seconds after the end.
- A button that goes away never keeps the focus. Leave run, Stay and a fault each put it on the next button.
- `DESIGN.md` says it openly: with a screen reader, play Runbook at Relaxed pace. Live Queue needs quick sight and hands. The Access tab says so too.

**Sound.** Three Audio players in a hidden Container of 1 by 1 px, one for the tones of a loss, so that no other tone cuts them off, with `autoplay` on, so that no controls show. The third one is the pulse: one file with two soft knocks and a silence, which `loop` repeats, so a beat needs no write. It has four levels: the four quarters of the last hour of Live Queue, level 2 at the last mark, and 250, 500, 850 and 1,200 points at risk in Runbook. It is 12 dB under a ticket tone, it lies below the lowest square, and it is silent for two thirds of its time. A pause, the end and a leave put a file with no sound in its place, and that ends the old one at once. `floor_sound` makes the tones of `DESIGN.md` section 8 as short WAV data addresses, once, when the page opens. A tone plays when `game.view.tone` or `game.view.alarm` changes, in the same write as the board. The tone starts 8 to 23 ms later (probe P6). The player plays its first source as soon as the page loads, so `sources` starts as an empty list. The same address sent again plays nothing, so each tone has two addresses with a different length of silence at the end, and `floor_sound` takes them in turn. Nobody has listened to the tones yet. Sound is never the only sign of anything. The game is complete without it.

## 15. Who may do what

| | player | lead | admin |
|---|---|---|---|
| Open the game, start and save own runs | yes | yes | |
| Read all scores | yes | yes | yes |
| Create, change or delete a score or a run | no | no | yes |
| Read plans | ready and played plans, and own | all | yes |
| Create a plan, change or delete an own draft | yes | yes | yes |
| Retire a plan | no | yes | yes |
| Shift desk, Theme check | no | yes | yes |

- Route ACLs: `x.906694.ops-floor.*` (there now, player), `x.906694.ops-floor.shift-desk` and `x.906694.ops-floor.theme-check` (lead), `x.906694.ops-floor-wallboard.*` (player). A rule for one route replaces the wide rule, so it must name every role that may enter.
- An audience only chooses what a person sees. The ACL is what protects.
- Four stock parts ask for more than a right on our tables, so a plain player gets four small rights, each as a row of our own app:
  - The saved chart "Shifts this week" has a sharing list of its own (`par_visualization_permission`), with one row for the player role.
  - The search page may run the stock broker "Get Global Search Configurations" and read our one search setup. The platform's knowledge app has the same two rules for its roles.
  - The player role holds `template_read_global`, the stock role for people who use form templates.
  - Seven `query_range` rules let a player sort and filter the plans by mode, pace, state, seed, owner and the two dates. The read rule still decides which plans show. The name and the handover note have no such rule: the count of a filter on them would tell what stands in the private draft of somebody else.
- **Two parts of the platform run only for some roles, so they hide from the rest.** The list behind Record history runs only for `itil`, and the application picker only for `admin`. The pages ask "Check session user roles", which everybody may run.
- Nothing in the native game is public. The public page stays as it is.
- The alert "someone beat the top score" names the mode and the score, and links to the shift. It goes only to the person whose score was beaten, inside the platform, never by email.

## 16. Honest size

- **Shift page during play:** one Repeater that draws 12 cards with one text each, about 50 parts on screen, one state value, one timer.
- **Everything else** may be rich, but it loads late: tabs, folded parts and windows load when they open.
- One control for each job in view. A second control for the same filter sits in "More filters".
- Rich features are added page by page after the game plays well. If a feature turns out to hurt a page, it goes to Theme check or out, and the table changes with a reason.

## 17. Probes

Small experiments on the developer instance, in this order. Each one is a throwaway page in a **separate test app**, so the installed game is never at risk. Each install needs a yes from the owner first. Every fallback is still native UI Builder.

**Done, round 1** (2026-12-24, desktop Chrome, the app in `probes/`):

| Probe | Result | What it settled |
|---|---|---|
| P1 | Pass | The clock of section 3 stays as it is |
| P2 | Pass, both forms | The board is one Repeater. No split of `view`, no steps in the time blocks. |
| P3 | Pass with mouse and keyboard | A clickable card is the square. Not tested: touch, a held key, a real phone, and a click on a square **inside a Repeater**. |
| P4 | Letters pass, one fault | The key pad stays, with the four settings of section 10. Not tested: those settings, a held key, paste, a phone. |
| P5 | Pass for a change of page | `isActive` goes false and true once each, and the state is kept. Not tested: the question before the browser tab closes. |
| P6 | Pass on timing | Start with no source, and give a repeated tone a new address. Nobody has listened yet. |

**Second run of P3 and P4.** It needs no page of its own. H does it on the first install of the Shift page, before anybody builds on it: click each of the twelve squares, by mouse and by touch; type, leave the field, look for the red line, come back, type again; go to a square with Tab, press Enter twice, and see that the focus stays on the square; hold a key; paste a word.

**Later rounds.** P7, P8, P10, P12, P16, P17, P18 and P22 have a result in `research/probe-results.md`, most of them good. P13 stayed white as a page: one of its parts used a value with a wrong shape. Its parts are now built one by one, each with a look in the browser. The rest have no result of their own. The three play rounds show which of their pages work, and list what nobody has tested.

| Probe | Smallest experiment | Passes when | Fallback |
|---|---|---|---|
| **P1** The clock | One square, one timer that changes its css after 600 ms. Log `api.state` and `currentValue`, and count how often one update function runs. | `currentValue` is new, `api.state` is old or new but never needed, a cleared timer never fires | Keep the guards and let the timer function call a page event whose script does the write |
| **P3** A card as a square | One card with one text, clicked, tapped, pressed with Enter, held | One click event for each press, `event.elementId` is right, the spoken name is right. The text takes no Tab stop, also with "Service Desk" at 390 px. | Twelve Button components, with the state in the label |
| **P4** The key pad | One Input URL. Type fast, hold a key, paste, leave the field. Then with focus from Start, on a computer and a phone. | Each letter arrives in under 50 ms, no error line during play, focus returns after a click | Runbook: the plain Input (250 ms). Live Queue: Tab and Enter on the squares, mouse and touch. |
| **P2** Speed | The full board driven by a script with 10 writes a second for 60 seconds, then 280 ms lights with 120 ms gaps. Once with twelve fixed squares and once with a Repeater as a grid. | 95 of 100 writes are on screen in 50 ms, no light is shorter than 200 ms | Split `view` into `board` and `head`; then drop the time blocks to two steps; then plain containers in place of cards |
| **P5** Leaving the page | Start a timer, open another page of the game, come back, close the tab | The page hears `screen.isActive` go false and true, the state is still there, the shell asks before it closes | The run goes on without the player and ends by its own rules, and the result counts. Briefing says: press Pause before you leave. |
| **P8** Server code in a broker | A Transform that calls the shared module, first with `require`, then through a script include. Then one that never answers. | The answer has the shape of section 8, and the 10 second limit works | A script include holds the core for both doors; then two REST brokers to the present REST routes |
| **P7** Two saves at once | Send the same run id twice at the same moment, once through each door | One score row, and one answer says `duplicate` | None is needed in the page. The save must not ship until this passes. |
| **P6** Sound | One Audio player with a data address; change the source 20 times; the same tone twice; muted | Each tone starts in under 100 ms, with no controls on screen | Two players in turn; then app audio files (`db_audio`); then no sound, with a note |
| **P11** Sub-pages | A viewport with two variants chosen by `mode`, a JSON property, an event back to the parent, and a parent look-up in the child | The right variant, the facts arrive, the event arrives | Handover as a hidden container on the Shift page; Start only on the board |
| **P10** Windows | One each: custom, confirm, destroy, alert, a viewport in a window, popover, floating window with the close, heading and dirty events, loader button, alert button, page error | Opens, closes, gives focus back, and the button event arrives | A framed container on the page, shown by state |
| **P13** Layout parts | Conditional renderer, style class, left panel, bottom bar, grid areas, page role, SUM and array conditions | Each one draws | `isHidden` on two containers; css on the text; plain containers; a script for the value |
| **P12** Page collections | Tabs from the guide; one page embedded with an input; tabs made from choices | Tabs in order, right page, input arrives | Fixed tabs with a viewport in each |
| **P14** Record and lists | The copied Global page "Record" with one button to a page event, one side tab, one tab from a page collection that reads the controller, a related list, a group action, the ribbon card, a tag, a template | The form loads, the button reaches the page, the tab knows the mode, the ribbon shows the player, a second player does not see the tag | The stock page JSON with our form layout, and Debrief for the rest |
| **P9** Dashboard rights | A dashboard shared only with the role player, opened by a player and by a lead | Both can read it, and nobody else | Share with a user group; or put the charts on High scores |
| **P15** Charts | One chart of each kind that the stock samples do not show, one press on a bar, one chart with manual data | It draws, and the press opens `simplelist` or `simple-list` | Bars, lines and single scores, which are tested; a list next to the chart |
| **P16** Data parts | The list menu with its controller, the Record list and Form bundles, a second form, a GraphQL broker, our REST broker, our Composite broker, a bulk update of two test plans, the proxy brokers, one at a time | Data arrives on screen, also for a person with only the player role | Look-ups, a Transform, and the plain List and Form components |
| **P17** Our own controller | A controller with one score and its lesson, a preset on a Heading | The Heading shows the title | A look-up and a page script. The clock never uses a controller. |
| **P22** Part by part | One page. Add each part that no test has drawn, one at a time, and note look, keyboard, spoken name and dark mode. | It draws with our data, works by keyboard, and has a name | The plain part of the same job: Button, Select, List, Label value |
| **P20** Search | One search source on scores; the Search results part and its data resource on our page; one hit opened | The hit shows and opens the score sheet in the game | A search field on the Logbook |
| **P21** Shell extras | Badge, tab hover, notice, bell, history entry, full screen property, one row at a time | Seen only inside the game | Leave the row out. The table then says why. |
| **P19** The Wallboard | The second experience with theme, logo and one error page | Our theme shows there, and the game and other pages look as before | The Wallboard with the stock theme |
| **P23** Playbook | One playbook with two Core activities on a test plan, activated by hand after a yes. Its tab on the plan, then the component on a page. | The steps show, "Mark complete" moves on, the last step sets the plan to ready, for a person with only the player role | Stepper and Checklist on the plan, with the state button |
| **P24** UI interaction | One list button of type `interaction` with three steps: server script, notice, refresh | The row changes, the notice shows, the list refreshes | A server action with the same script |
| **P18** Command keys | Last. One row: Alt+P. Read the help list of the shell and one stock shortcut before and after. Then the next row. | Ours works, and all stock ones still work | No command keys. Delete the row at once. |

P1, P3, P4 and P2 decide whether the native board can be good. Round 1 says that it can. If a square inside a Repeater cannot say its number in either way of section 5, use twelve fixed squares: P2 and P3 passed with them.

## 18. Contract for the builders

### Rules for all

1. A file has one owner. Others ask for a change; they do not edit it.
2. **Ids.** `src/native/ids.json` holds one random 32-character id for each record name in this section, by table and then by name. None of them was on the instance on 2026-12-24. It also holds:
   - `spare`: free ids for each owner, such as `C_shift`. For a record that has no name in the file, take the next spare id from the top, and use each one for one record only. You do not need to ask.
   - `installed`: rows that are on the instance now. Point to them, never change them.
   - `platform`: stock rows that we point to.

   Only the integrator edits the file. In Fluent source, write `$id: Now.ID['<the id>']` with the id itself. In a page file, use `id(table, name)` and `spare(owner, number)` of the kit.
3. `src/fluent/generated/keys.ts` changes in every build. Only the integrator commits it. Others build in their own copy of the project, as below, and never copy that file back.
4. Never change `scopeId`, the fixed ids of the present app, or the present page files. Removing a `Record()` deletes the row at the next install.
5. No builder installs, runs a script on, or writes to an instance. The integrator does it, after a yes from the owner, and names the target in the command.
6. JSON in a page is text. Write every key, and check the built pages with `check_page.py`.
7. Names of this section are fixed. Element ids are lower case with underscores. Ids not listed here belong to the owner of the page and start with a word for their part of the page.
8. No personal names, instance names or alias names in files. No em dash, no emoji.

### Shared tools

A `Record()` takes only plain values, so a page cannot import its JSON from another file. For that reason a page has a **source**, `src/native/pages/<name>.mjs`, and a script writes the Fluent file from it. Do not edit a written file. Both go into the project.

| File | Job |
|---|---|
| `src/native/kit.mjs` | Small builders: values and bindings, targets and handlers, nodes, a Repeater, a viewport, a page collection with its routes, and a whole page with its scripts and screen |
| `src/native/parts.json` | Component ids by the name in UI Builder: `node('key_pad', 'Input URL', ...)` |
| `scripts/native.mjs pages [name ...]` | Writes `src/fluent/native/<name>.now.ts` from `src/native/pages/<name>.mjs` and checks the page |
| `scripts/native.mjs build --to <folder>` | Copies the project to that folder, writes the pages there, builds, and checks the package: ids, tables, deleted rows, page JSON |
| `test/native/kit.test.mjs` | Ids are there once, and no two files write the same row |

A page source has one export, `records`:

```js
import { collection, page, repeat, state } from '../kit.mjs';

export const records = [
    ...collection('Ops Floor Lobby', [{ key: 'floor' }]),
    ...page('Ops Floor Lobby', { collection: 'Ops Floor Lobby', body: [ /* nodes */ ] }),
];
```

- Client scripts are files in `src/native/scripts/<page file>/<script name>.js`. `source('scripts/page-shift/shift_press.js')` reads one.
- `--only page-lobby,includes` keeps just these files of `src/fluent/native` in the copy, so a half written file of another owner does not stop your build.
- `--modules <folder>` names a `node_modules` folder when the project has none. `UIB_TOOLS` names the folder of the transpiler tools when it is not found.
- The page check gives warnings for parts copied from stock pages, and CP10 for the frame component of the present Play page. It must give no error.
- Rows that the SDK cannot write stand as XML in `src/native/assets/metadata/update`. `metadataDir` in `now.config.json` names the folder.
- A controller of our own is a `sys_ux_macroponent` row with the category `controller`. `scripts/native.mjs` checks it like a page.
- `build` stops for two shapes that failed in the probes: a `CLIENT_RESPONSIVE_QUERY` with no `value` key, and one page with screens under two parent pages.
- `Acl()`, `UxListMenuConfig()`, `PlaybookDefinition()`, tables and roles are written by hand in a `.now.ts` file, with no source in `src/native/pages`. The script does not touch a file that has no source.

### Owners and files

| Owner | Files | Records |
|---|---|---|
| **A. Game code** | `src/native/includes/floor-view.js`, `floor-control.js`; `scripts/build-includes.mjs`; `src/fluent/native/includes.now.ts`; `test/native/*.test.mjs`; the export `nextDueAt` in `src/client/game/engine/index.js` | the five `sys_ux_client_script_include` rows |
| **B. Server** | `src/server/score-core.ts`, `run-facts.js`, `score-api.ts`; `src/fluent/native/brokers.now.ts`; `src/fluent/tables.now.ts`, `security.now.ts`, `api.now.ts` (the new route only); `test/server/*` | tables, roles, record ACLs, broker rows and their ACLs, route ACLs |
| **C. Shift** | `src/native/shift-page.js`, `src/native/scripts/page-shift/`, `scripts/sub-shift/`; `src/fluent/native/page-shift.now.ts`, `sub-shift.now.ts` | Shift, Briefing, Handover, Log; their scripts and events |
| **D. Player pages** | `src/fluent/native/page-lobby.now.ts`, `page-scores.now.ts`, `page-guide.now.ts`, `collections.now.ts` | Lobby, High scores, Top three, How to play, both collections |
| **E. Records** | `src/fluent/native/lists.now.ts`, `page-record.now.ts`, `page-debrief.now.ts`, `forms.now.ts`, `actions.now.ts`, `playbook.now.ts`, `ribbon.now.ts` | Logbook, Record, Debrief, views, layouts, buttons, the UI interaction, the playbook, the ribbon, the lesson controller |
| **F. Leads and charts** | `src/fluent/native/dashboard.now.ts`, `page-desk.now.ts`, `page-theme-check.now.ts` | Ops review, Simple list, Shift desk, Theme check, saved charts |
| **G. Shell** | `src/fluent/native/shell.now.ts`, `wallboard.now.ts`, `search.now.ts`, `menu.now.ts`, `shortcuts.now.ts`; `src/native/assets/` | page properties, audiences, notification, Wallboard, theme, images, menu, command keys |
| **H. Integrator** | `src/native/ids.json`, `kit.mjs`, `parts.json`, `scripts/native.mjs`, `test/native/kit.test.mjs`, `src/fluent/experience.now.ts`, `src/fluent/generated/keys.ts`, `test/build/*`, `README.md`, `package.json`, this file | the switch, the probes, the installs |

The owner of a file `src/fluent/native/<name>.now.ts` also owns its source `src/native/pages/<name>.mjs` and its scripts in `src/native/scripts/<name>/`.

The side icons and the other page properties that are installed now sit in `experience.now.ts`, so G gives H the new text for them. G owns only new properties.

The new `page-scores` and `page-guide` take over the routes `scores` and `how-to-play` at the switch: same route rows, new page collections. Before the switch the new pages use the routes `scores-next` and `guide-next`.

### Page names

`Ops Floor Lobby`, `Ops Floor Lobby lead`, `Ops Floor Lobby closed`, `Ops Floor Shift Runbook`, `Ops Floor Shift Live Queue`, `Ops Floor Shift not found`, `Ops Floor Briefing Runbook`, `Ops Floor Briefing Live Queue`, `Ops Floor Briefing`, `Ops Floor Handover Runbook`, `Ops Floor Handover Live Queue`, `Ops Floor Handover`, `Ops Floor Log`, `Ops Floor Top three`, `Ops Floor High scores`, `Ops Floor Debrief`, `Ops Floor Logbook`, `Ops Floor Score sheet`, `Ops Floor Shift plan`, `Ops Floor Ops review`, `Ops Floor Simple list`, `Ops Floor How to play`, `Ops Floor Shift desk`, `Ops Floor Theme check`, `Ops Floor Search`, `Ops Floor Wall`, `Ops Floor Wall not found`, `Ops Floor Wall no access`, `Ops Floor Ops review lead`.

Pages of the collections: `Ops Floor Guide Runbook`, `Guide Live Queue`, `Guide Keys`, `Guide Pace`, `Guide Access`, `Guide What is true`, `Guide Next season`, `Help Rules` and `Help Keys`, each with `Ops Floor` in front.

`Ops Floor Briefing` and `Ops Floor Handover` with no mode are the default variants. Briefing and Handover have one page and one route for each Shift page, and Log has one of each for each Handover page, because a page works under one parent page only.

A tab shows the short name, set by the page title: Play, Shift, High scores.

### Script names (`sys_ux_client_script.name`)

- In `ids.json` a script stands with its page: `shift_press, on Ops Floor Shift Runbook`.
- Shift, one set for each of the two boards, same names: `shift_ready`, `shift_start`, `shift_run_issued`, `shift_practice`, `shift_press`, `shift_key`, `shift_pad_left`, `shift_choice`, `shift_pause`, `shift_resume`, `shift_leave`, `shift_active`, `shift_run_over`, `shift_save`, `shift_saved`, `shift_save_failed`, `shift_settings`, `shift_fault`, `shift_side` (the unsaved mark), `shift_window` (the pause window, by the event `OPSFLOOR_SHIFT#WINDOW`), `shift_loaded` (the saved settings), `shift_notice` (the buttons and links of a message).
- The other pages: the file names in `src/native/scripts/<page>/` are the script names. `ids.json` lists the ones that other owners point to.

A script on the Shift page holds no rule. It reads the event, calls one function of `floor_control`, and ends.

### Fixed element ids

`shift_root`, `head`, `line`, `step`, `services`, `board`, `square`, `square_text`, `key_pad`, `choices`, `close_button`, `extend_button`, `start_button`, `pause_button`, `sound_button`, `side`, `tone_player`, `count`, `paused_window`, `help_area`, `handover_heading`, `score_list`, `score_tabs`, `guide_tabs`, `debrief_list`, `compare_area`.

`board` is the Repeater. `square` and `square_text` stand once in the source and twelve times on the screen. To put focus on one square from a script, `helpers.focus` needs more than the element id; no page does that.

### Data resource ids

`start_run`, `save_score`, `my_numbers`, `preferences`, `save_settings`, `high_scores`, `my_shifts`, `score_cards`, `score_count`, `ready_plans`, `compare_shifts`, `compare_rows`, `picked_score`, `score_watcher`, `plan_cards`.

`ready_plans` is the look-up behind `plan_cards`, and `compare_rows` the one behind `compare_shifts`. Each runs only when the first one fails. `debrief_list` is the List inside the Record list bundle.

### Interfaces that two owners share

**A gives C** (`floor_control`):

```js
ready({ mode, pace, plan, lit })  // the page is open
planned(plan, seed)               // the plan of the address has a fixed seed
start({ pace, plan })             // -> the new round, or null when a run is on
issued(round, { run_id, seed })   // false when the round is old
practice(round, seed, reason)     // false when the round is old
press(square, now)                // square: 0 to 11, from event.context.item.value.square
key({ data, fieldValue }, now)    // the payload of the key pad event
padLeft(now)                      // the key pad lost focus
choose('close' | 'extend', now)   // a choice button
refocus(now)                      // a click on a button beside the game
pause()   resume()   leave({ pace, plan })
```

`pace` and `plan` are those of the address. `floor_control` puts focus on `key_pad` after Start, Resume and a choice button, and after a press by the 500 ms rule of section 10.

**A gives C** `game.view` (section 4) and, when the run is over, `game.result` and `game.log`.

**C gives Handover** one property, `facts`:

```json
{ "round": 3, "practice": false, "result": {}, "log": [], "best": 850,
  "save": { "state": "saved", "number": "OFS0001001", "sys_id": "", "rank": 3, "is_best": true, "message": "" } }
```

**B gives C** the answers of section 8. `score` is the body of `DESIGN.md` section 15, with the same seven fields. `facts` is:

```json
{ "changes_closed": 0, "changes_failed": 0, "lost_by_adding": 0, "backouts_saved": 0,
  "tickets_closed": 0, "tickets_lapsed": 0, "holds_pressed": 0, "problems_fixed": 0,
  "problems_escalated": 0, "best_streak": 0, "worst_service": "" }
```

`worst_service` is a service code of `DESIGN.md`, or empty. The engine gives a square number, and `shift_save` turns it into the code.

**E gives C** the event `OPSFLOOR_RECORD#PLAY_REQUESTED`; the page then opens `shift` with `mode`, `pace` and `plan`.

**D gives G** the page `Ops Floor Top three` with the input `mode`. **G gives all** the audiences "Ops Floor players" and "Ops Floor leads".

### Tests before any install

- A: the engine tests run against `floor_engine` as it is in the package. Whole runs of both modes with a false clock: same result as the framed game for the same seed and presses. A late timer. A timer of an old round. Pause and resume. A held key. A key event with `data` as text, as null and missing. A square that did not change is the same object as before. The first `tone` is empty, and the same tone twice has two addresses. No write when nothing changed. Never more than one live timer.
- B: all present server tests with no change. The same cases through the brokers. Facts that do not fit. A plan with a seed.
- C to G: `node scripts/native.mjs build --to <your folder>` ends with "No fault found", every event that is used is declared, every id in this section exists once.
- H: the build log has no ERROR, the delete folder holds only what we expect, and no name of a person or an instance is in the source.

## 19. Order of work, and the switch

1. Done: H ran P1 to P6 (section 17), made the ids and the shared tools.
2. A and B build and test offline. C builds the Shift page with Briefing and Handover.
3. First playable version: Lobby with two buttons, Shift, save. On it, the second run of P3 and P4. Then P8, P7, P11, and a person listens to the sound.
4. D, E, F and G add their pages, each after its probe.
5. Play test on the instance with the framed game next to it: both modes, both pace settings, mouse, touch, key pad, Tab and Enter, a screen reader, dark mode, 390 px, a slow computer, leave and return, no network, two saves at once, a player with only the player role, a lead, and a person with neither.
6. **The switch**, one change by H: `npm run switch -- native`, then build and install. The command (`scripts/switch.mjs`) changes four installed rows and no other row: the side icons to those of section 2; and the route rows `play`, `scores` and `how-to-play`, which then open the page collections of the Lobby, the new High scores and the new How to play. Old links work. `scores-next` and `guide-next` stay as second addresses. The page with the frame and its UI Page stay in the package but have no route any more. The REST routes stay for the old page, for the REST broker and as the fallback of P8. `test/native/switch.test.mjs` checks both directions.
7. If anything goes wrong, `npm run switch -- framed` points the same rows back. So the framed page is deleted one release after the switch, not with it.

## 20. Risks

- **The board may feel slower than the framed game.** Drawing is fast (P2), but a square reacts only when the button goes up.
- **The key pad depends on focus.** A player who clicks elsewhere, or presses Enter or Escape in the field, loses the keys until the next click in the field. The label of the field says when keys work.
- **A hidden browser tab slows timers and does not pause the game.** The late rule keeps the run fair, but the player may lose tickets.
- **A held key can count once more** than it should.
- **On a tablet the key pad may open the keyboard of the device** when Start puts focus on it. Not tested.
- **Many parts have no browser result yet.** `research/probe-results.md` says which parts passed. A part that fails in the play test changes to rejected in the table, with the reason.
- **The record page is a copy.** A platform upgrade improves the stock page and not ours.
- **A playbook must be activated by hand** after each install that changes it. Until then the Prepare tab is hidden, and a plan works without it.
- **Facts come from the browser.** The server can check their limits, not their truth. Charts are for fun, and the score check stays the strict one.
- **Shortcuts can harm others.** They work and stay inside our pages, but look again at the help list of the shell after an upgrade.
- **The squares depend on css inside a stock part** (section 4). An upgrade of Stylized text could cut it, or let it out onto the page. Look at one lit square of each kind first.
- **A value for one breakpoint has one right shape.** With a wrong one the server stops and the page is white, with no message. Only `onPhone()` in `kit.mjs` writes it, and a test checks the shape.
- **The pictures after a save need a route of ours.** If it fails, there is no picture and nothing else changes.
- **More tables and roles mean more access rules.** Test each role by itself, not only as admin.
- **One runtime version was read.** Run P1 to P4 again after a platform upgrade.

## Appendix. Feature table

Every row of the four feature maps, in map order: 1,336 rows, **680 used**, **0 for the next round** and **656 rejected**.

| Map | Used | Next round | Rejected | Rows |
|---|---|---|---|---|
| Experience, pages, routes, variants, sub-pages | 109 | 0 | 156 | 265 |
| Editor, components, data, state, events, texts | 342 | 0 | 249 | 591 |
| Workspaces, lists, records, actions, dashboards, themes | 208 | 0 | 239 | 447 |
| Keyboard, sound, live display | 21 | 0 | 12 | 33 |
| All | 680 | 0 | 656 | 1,336 |

How to read it:

- **Id** is the number in the feature catalogue (chapter 17 of the monograph). The catalogue gives some numbers to more than one feature, so the second and later ones have a letter. Rows with no number there have `M` and the place in the map, or a name from the map such as `HANDLER-1`.
- **Probe** names the experiment of section 17 for a row. 365 used rows have one, and 32 of these name P1 to P6. For the other 315, the map names a test or a tested pattern. The results are in `research/probe-results.md`.
- Some features appear in two maps, because two readers met them. Both rows stay, so that the table can be checked against the maps.
- "Used" means that the source builds it. It does not say that a person has seen it work: section 17 and the probe results say that. "Next" is planned and not built. No row waits there now.
- **The test** `test/native/features.test.mjs` knows the stored form of 408 of the 1,336 rows, and 317 of these are used. A used one must have its form on each page that the row names. A rejected one must have it nowhere. No test checks the other rows.
- **Theme check shows samples of four parts that the table rejects**: Alert, Loader, Dropdown and Button circular. A lead looks at their colors there. No page for players has them.
- Many rejected rows are tools and limits of the editor, settings of the whole instance, or parts for building components of our own.

### Experience, pages, routes, variants, sub-pages

| Id | Feature | Result | Where | Its job, or why not | Probe |
|---|---|---|---|---|---|
| F-HOME-001 | Open UI Builder | used | Shift desk | The part "Under the floor" has a button that opens this game in UI Builder in a new browser tab. | P22 |
| F-HOME-002 | Home tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-003 | Recently opened cards | rejected |  | A personal preference of the author (uib.recents), not part of an app. |  |
| F-HOME-004 | Recents tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-005 | Experiences tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-006 | Search experiences | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-007 | List view or card view | rejected |  | A personal preference of the author (uib.homepage.mode). |  |
| F-HOME-008 | Which experiences the list shows | used | Shell | Ops Floor keeps its admin panel link, so an author can find and open the game in UI Builder. | P21 |
| F-HOME-009 | Components tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-010 | Page collections tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-011 | Controllers tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-012 | Presets tab | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-013 | More menu | rejected |  | Overflow of the builder's own tab bar. |  |
| F-HOME-014 | Global search in the builder | rejected |  | Searches builder files, not game data. |  |
| F-HOME-015 | Favourites | rejected |  | A personal preference of the author (uib.favorites). |  |
| F-HOME-016 | Create menu | rejected |  | A menu for the author. The build is source code, so nobody clicks it. |  |
| F-HOME-017 | Create: Controller | used | Debrief | The lesson controller holds one score row and its lesson, so the Debrief page and the Lesson sub-page share one source. | P17 |
| F-HOME-018 | Create: Preset | used | Debrief | A preset joins the lesson controller to the Heading and the lesson text. | P17 |
| F-HOME-019 | Create: Component | rejected |  | The task rules out custom components, and this one would show in the toolbox of every page on the instance. |  |
| F-HOME-020 | Create: UI interaction | rejected |  | It is a tool of the editor, and its canvas stays empty here. We write the interaction row in source instead: see F-WSP-190. |  |
| F-HOME-021 | Application picker | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-022 | Update notice | rejected |  | Banner for the author about UI Builder itself. |  |
| F-HOME-023 | What's new | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-HOME-024 | Help | rejected |  | Fixed links to product documentation. |  |
| F-HOME-025 | Light or dark builder | rejected |  | A personal preference. A game must not change it for the user. |  |
| F-HOME-026 | Create an application from the home | rejected |  | The application exists already. |  |
| F-HOME-027 | Build an experience with AI | rejected |  | Needs Now Assist, and it makes a new list and record app, not this game. |  |
| F-HOME-028 | Open UI Builder from a platform record | rejected |  | A related link on a platform form, for authors. |  |
| F-HOME-029 | Open UI Builder from a running page | rejected |  | A platform right-click menu. The app cannot add to it or control it. |  |
| F-HOME-030 | UI Builder inside App Engine Studio | rejected |  | Another door to the same records, for authors. |  |
| F-EXP-001 | Create an experience | used | Shell | Ops Floor itself, plus the Wallboard as a second experience. |  |
| F-EXP-002 | Name | used | Shell | The browser tab and the Workspaces menu show "Ops Floor". |  |
| F-EXP-003 | URL path | used | Shell | Keep the path ops-floor, so existing links work. |  |
| F-EXP-004 | URL prefix by scope | used | Shell | The game is served under /x/906694/ops-floor/. |  |
| F-EXP-005 | URL path must be unique | rejected |  | A limit, not a feature. An install skips the dialog check. |  |
| F-EXP-006 | App shell UI | used | Shell | Workspace App Shell for the game, so players get side icons and tabs. |  |
| F-EXP-007 | App shell: Breadcrumb App Shell | rejected |  | An experience has one shell. This would be a third experience that repeats pages we have. |  |
| F-EXP-008 | App shell: Header App Shell | rejected |  | The Wallboard does the wall display on the Portal App Shell, the only shell that takes its own theme. |  |
| F-EXP-009 | App shell: Portal App Shell | used | Wallboard | Top scores on a wall screen, with its own theme, logo and error pages. | P19 |
| F-EXP-010 | App shell: UXR Base Experience Shell | used | Shell | It is the app shell value of the game's two page collections. | P12 |
| F-EXP-011 | App shell: Workspace App Shell | used | Shell | Side icons, and tabs for score sheets and plans. |  |
| F-EXP-012 | App shell cannot change later | rejected |  | A limit, not a feature. |  |
| F-EXP-013 | Landing path | used | Shell | Opens the Lobby, at play. |  |
| F-EXP-014 | Landing path with no matching page | rejected |  | A failure case, not a feature. |  |
| F-EXP-015 | Roles | used | Shell | Only people with the player role can open the game. |  |
| F-EXP-016 | Name of the route ACL | used | Shell | One name guards every page of the game. |  |
| F-EXP-017 | Empty roles | rejected |  | It would open the game to every signed-in user. The design uses the player role. |  |
| F-EXP-018 | Notice after create | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-EXP-019 | Application and update set | rejected |  | Transport detail. The SDK installs the app as a package. |  |
| F-EXP-020 | Create directly in Global | rejected |  | The game must stay in its own scope. |  |
| F-EXP-021 | Open the new experience | used | Shell | The header and footer settings ship with the app, so opening the game in the builder writes no stray rows. |  |
| F-EXP-022 | Parent application | used | Shell | Unified Navigation for the game. Empty for the Wallboard, which needs its own theme. |  |
| F-EXP-023 | Create an experience by hand | used | Shell | The Fluent source writes the same rows by hand. |  |
| F-EXP-024 | Public routes JSON (auth_routes) | used | Wallboard | Own pages for "not found" and "no access". No login key. | P19 |
| F-EXP-025 | Show the experience in the Workspaces menu | used | Shell | Players find Ops Floor under Workspaces. |  |
| F-EXP-026 | Experience categories | used | Shell | Workspace for the game, Portal for the Wallboard. | P21 |
| F-EXP-027 | Workspace from App Engine Studio | rejected |  | A wizard that makes a new app. The rows are written in source here. |  |
| F-EXP-028 | Portal from App Engine Studio | rejected |  | A wizard that makes a new app with about ten pages the game does not need. |  |
| F-EXP-029 | Limit: service portals | rejected |  | A limit. The game does not touch a service portal. |  |
| F-EXP-030 | Other app shell rows | rejected |  | Internal, single-product or deprecated shells. They can break on upgrade. |  |
| F-SET-001 | Experience overview | used | Shift desk | The button "See all pages of the game" opens this overview. | P22 |
| F-SET-002 | URL path link | rejected |  | A link for the author. It writes nothing. |  |
| F-SET-003 | Roles on the overview | rejected |  | Display only, and wrong for x_ scopes. The ACL still works. |  |
| F-SET-004 | Scan all issues | rejected |  | An author check. Good as a test step, not visible in the game. |  |
| F-SET-005 | Switch experience | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SET-006 | Search and filter pages | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SET-007 | Page row | rejected |  | A display of route rows for the author. |  |
| F-SET-008 | Variant rows | rejected |  | A display of screen rows for the author. |  |
| F-SET-009 | Compare variants | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SET-010 | Page collections on the overview | rejected |  | The current version does not show this block. |  |
| F-SET-011 | Open experience settings | used | Shift desk | The button "Game settings in UI Builder" opens them. | P22 |
| F-SET-012 | Editor and Settings toggle | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SET-013 | General: title | used | Shell | Title 'Ops Floor'. |  |
| F-SET-014 | General: description | used | Shell | One line in the settings that says what the game is. |  |
| F-SET-015 | General: URL path | used | Shell | Path ops-floor. |  |
| F-SET-016 | Landing path setting | used | Shell | Players land in the Lobby. |  |
| F-SET-017 | Roles and access controls | used | Shell | Player role on all pages, lead role on Shift desk. |  |
| F-SET-018 | Side effect of opening an experience | rejected |  | A side effect to avoid, not a feature. |  |
| F-SET-019 | Advanced settings | rejected |  | A link to the platform record for the author. |  |
| F-SET-020 | Open app config | rejected |  | A link to the platform record for the author. |  |
| F-SET-021 | Branding and theming | used | Wallboard | Paper and ink theme with our own logo. | P19 |
| F-SET-022 | Side navigation | used | Shell | Icons for the seven main pages. How to play sits in the bottom group. |  |
| F-SET-023 | chrome_toolbar must have the type json | used | Shell | Makes the side icons show. |  |
| F-SET-024 | Advanced side navigation settings | rejected |  | A count on a side icon needs a number that some page keeps up to date. The Lobby shows the counts. |  |
| F-SET-025 | Notifications | used | Shell | The bell tells a player that someone beat a top score. | P21 |
| F-SET-026 | Global search in the header | used | Shell | The search in the header. It serves people with more roles than player. Players have a field on High scores. | P20 |
| F-SET-027 | Configure alerts | used | Shell | 'Score saved' goes away after 5 seconds with a timer. A failed save stays until closed. |  |
| F-SET-028 | Utilities tab | rejected |  | Old layout of the settings. The two settings in it have their own rows. |  |
| F-SET-029 | Add a page property by hand | used | Shell | Score sheets open as tabs, and the Shift page stays alive while a player reads another page. | P21 |
| F-SET-030 | Page property for one route | rejected |  | The Shift page keeps the header of all other pages, so a player always finds the way out in the same place. |  |
| F-SET-031 | Suffix on a page property | rejected |  | No source shows any effect at run time. |  |
| F-SET-032 | Settings are read-only in another scope | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-SET-033 | Disable auto reflow for the experience | rejected |  | Turning it on would hurt zoom access on every page. The board page sets it for itself, see F-PAGE-026. |  |
| F-SET-034 | Other app configuration fields | rejected |  | The two fields that sound useful do nothing. |  |
| F-SET-035 | Diagnostic rules | rejected |  | An own rule row would run in the builder of every author on the instance. The game benefits from the stock rules. |  |
| F-SET-036 | Dismiss an issue | rejected |  | It hides a warning from authors. A stress test should show the warning. |  |
| F-SET-037 | Diagnostic rule subscription | rejected |  | No known use anywhere. |  |
| F-SET-038 | Auto reflow rules | rejected |  | A new rule joins the one shared engine and would change that component on every page of the instance. |  |
| F-SET-039 | Side effects of a settings save | used | Shell | Ship the alert properties that a Save would add, so a later Save changes little. |  |
| F-PAGE-001 | Start a new page | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PAGE-002 | Template gallery | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PAGE-003 | Create from a template | used | Theme check | Theme check starts as a copy of Theming preview. The record page starts from the Global page "Record", which has the side panel. | P14 |
| F-PAGE-004 | Template parameters and test values | used | Record | The record page takes table and sysId, and the editor gets a real score row to show. |  |
| F-PAGE-005 | Template: reference or copy | used | Record | Copy, so the score sheet can be changed for the game. |  |
| F-PAGE-006 | Legacy templates | rejected |  | Old pages kept for upgrades. No legacy template fits the game. |  |
| F-PAGE-007 | Create from scratch | used | All pages | Lobby, Shift, High scores, Debrief, How to play and Shift desk. |  |
| F-PAGE-008 | Page name | used | All pages | Clear names, because a tab can show them: Play, Shift, High scores, Debrief, How to play, Shift desk. |  |
| F-PAGE-009 | Page URL path | used | All pages | Paths: floor, shift, scores, debrief, list, record, home, how-to-play, shift-desk, theme-check, search. |  |
| F-PAGE-010 | Page type | used | All pages | Record for the score sheet, List for the Logbook, Dashboard for Ops review. | P21 |
| F-PAGE-011 | First variant | used | All pages | Each page has a default variant that anyone with the role can see. |  |
| F-PAGE-012 | Build responsive | used | All pages | Rows wrap, so the side area goes under the board when there is no room beside it. Below 640 px the key pad hides. |  |
| F-PAGE-013 | Build without responsive | used | Theme check | The theme-check page and one-column guide pages need no breakpoints. |  |
| F-PAGE-014 | Empty page at run time | rejected |  | A failure text of the platform that players should never see. |  |
| F-PAGE-015 | Page settings: General | used | All pages | Name, path and parameters of each page. |  |
| F-PAGE-016 | Delete a page | rejected |  | The builder's delete leaves orphan rows. The SDK removes them properly. |  |
| F-PAGE-017 | Landing page name | used | All pages | The landing_path is play. The Lobby stands at floor too. |  |
| F-PAGE-018 | Record page must use the path record | used | Record | The path record/{table}/{sysId} shows one score or plan. |  |
| F-PAGE-019 | Simple list page must use the path simple-list | used | Simple list | A click on a chart opens the shifts behind that bar. | P15 |
| F-PAGE-020 | Platform Analytics pages | used | Ops review | The dashboard of scores and problems. | P15 |
| F-PAGE-021 | Theming preview page | used | Theme check | Shows many components in the live theme, light and dark. |  |
| F-PAGE-022 | Shared page | rejected |  | It would add a tile to the page wizard for every author on the instance. F-PAGE-024 shares the page without that. |  |
| F-PAGE-023 | Use a page across experiences | rejected |  | The Wallboard links to the guide page of the game, so one page is enough. |  |
| F-PAGE-024 | Add a page from another experience | rejected |  | The Wallboard links to the guide page of the game, so one page is enough. |  |
| F-PAGE-025 | Restrict a variant across experiences | rejected |  | It acts between the variants of a shared page. The shared guide page has one variant, so nothing would change. |  |
| F-PAGE-026 | Disable auto reflow for one page | used | Shift | The board keeps four squares across at all widths, because its own css sets the sizes. | P13 |
| F-PAGE-027 | Performance settings | rejected |  | The count before a run covers the time that the page needs to draw. So the page keeps the stock setting. |  |
| F-PAGE-028 | Update layout | rejected |  | Only for pages with an old layout. The game has none. |  |
| F-PAGE-029 | Page vanishes from the list | used | Shift | Briefing and Handover sit under the Shift page, not in the main list of pages. | P11 |
| F-PAGE-030 | What 'Copy contents of the page' writes | used | Record | Lists the rows that the copied score sheet must hold. |  |
| F-PAGE-031 | Rows that a template copy brings from other apps | rejected |  | They point to another product's actions and screens. The game should depend on its own rows. |  |
| F-PAR-001 | Required parameter | used | Shift | The path shift/{mode} takes runbook or live_queue. |  |
| F-PAR-002 | Required parameter becomes a page property | used | Shift | The start script reads mode from the page and asks the server for that kind of run. |  |
| F-PAR-003 | Order of required parameters | used | Record | The path record/{table}/{sysId}, in the order of the platform. |  |
| F-PAR-004 | Missing required parameter | rejected |  | A failure case. It is why play and shift are two routes. |  |
| F-PAR-005 | Changing required parameters later | rejected |  | A warning, not a feature. |  |
| F-PAR-006 | Optional parameter | used | Shift | The path shift/runbook/params/pace/relaxed opens a relaxed shift. |  |
| F-PAR-007 | Parameter name rule | used | Shift | Names are mode, pace, plan, table, sysId and tab. |  |
| F-PAR-008 | Parameters apply to all variants | used | Shift | Both boards and the fallback page declare mode and pace. |  |
| F-PAR-009 | Access controls step | used | Shift desk | One route ACL lets only leads open Shift desk. |  |
| F-PAR-010 | Parameters in variant conditions | used | Shift | Mode=runbook shows the Runbook board, mode=live_queue shows the Live Queue board. |  |
| F-PAR-011 | Template parameters cannot be added in the wizard | rejected |  | A limit of the wizard. The source is not bound by it. |  |
| F-VAR-001 | Default variant | used | Shift | The default says "No such shift. Pick one in the lobby." |  |
| F-VAR-002 | Add a variant from scratch | used | Shift | Runbook and Live Queue are two variants of one Shift page. |  |
| F-VAR-003 | Add a variant from a template | used | Record | The page for a shift plan is a second variant of the record page. | P14 |
| F-VAR-004 | A variant inherits the page parameters | used | Shift | Both boards get the same pace parameter with no second route. | P11 |
| F-VAR-005 | Name | used | All pages | Shift: Runbook, Shift: Live Queue, Shift: not found, Lobby: closed, Lobby: lead, Lobby: default. |  |
| F-VAR-006 | Active | used | Lobby | A spare lobby "Floor closed for maintenance" ships inactive. An admin can switch it on. |  |
| F-VAR-007 | Order | used | All pages | Lobby: closed 10, lead 100, default 1000. Shift: 100, 200, 1000. |  |
| F-VAR-008 | Direction of the order | used | All pages | The lead lobby wins over the default because its number is lower. |  |
| F-VAR-009 | Conditions | used | Shift | Mode=runbook and mode=live_queue on the two boards. |  |
| F-VAR-010 | Conditions need parameters | used | Shift | This is why mode is required, and pace is not used in a condition. | P11 |
| F-VAR-011 | Visual condition builder | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-VAR-012 | Scripted condition | rejected |  | It does nothing on a page variant and showed no effect in a viewport. F-VAR-013 is the working idea. |  |
| F-VAR-013 | Condition script for a whole page | rejected |  | Tests saw that a scripted condition on a whole page is ignored. A Welcome panel on the lobby shows for a player with no scores. |  |
| F-VAR-014 | Audiences | used | Lobby | Leads see a lobby with today's numbers and a link to Shift desk. |  |
| F-VAR-015 | Audience order | rejected |  | The field does nothing at run time, although the documentation says so. |  |
| F-VAR-016 | Create an audience | used | Shift desk | One audience 'Ops Floor leads' with the new lead role. |  |
| F-VAR-017 | Audience by user criteria | rejected |  | Needs the system property glide.ux.user_criteria_enabled, which changes audience handling for every user. It is false on the instance. |  |
| F-VAR-018 | Public audience | rejected |  | It would open a page to the internet at install. The public page that exists stays as it is. |  |
| F-VAR-019 | Variant with no audience | used | All pages | Default pages serve every player. |  |
| F-VAR-020 | Duplicate | rejected |  | A click for authors. The result is the same as a written variant. |  |
| F-VAR-021 | Duplicate a shipped variant | rejected |  | The game must not add variants to another product's pages. |  |
| F-VAR-022 | Warning on duplicate | rejected |  | Only an author in the editor sees the warning. |  |
| F-VAR-023 | Duplicate lost content | rejected |  | An old defect report, not a feature. |  |
| F-VAR-024 | Create a variant page from a source page | rejected |  | The same action as Duplicate. |  |
| F-VAR-025 | Delete a variant | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-VAR-026 | Delete the default variant | rejected |  | It would lock some players out. |  |
| F-VAR-027 | Open records | rejected |  | It is a menu for authors. Leads may not read the tables behind it. |  |
| F-VAR-028 | Developer menu | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-VAR-029 | Which record 'Open page definition' opens | rejected |  | A fact about an author link. |  |
| F-VAR-030 | Scope, protection policy and last change | rejected |  | A display for authors. Leave the policy empty, so the owner can edit the game. |  |
| F-VAR-031 | Repair a missing page definition | rejected |  | A repair step, not a feature. |  |
| F-VAR-032 | Override in a domain | rejected |  | Needs domain separation. No screen on the instance has an override. |  |
| F-VAR-033 | Device variant of a macroponent | rejected |  | Breakpoints give the phone layout in one page. A second page row would double the board and its scripts. |  |
| F-VAR-034 | Rollback screen | rejected |  | No known use and no known effect. |  |
| F-VAR-035 | Rename an audience | rejected |  | A maintenance fact. api_name is not a stable key. |  |
| F-VAR-036 | Two variants with the same order and different audiences | rejected |  | The result depends on random ids. Avoid it. |  |
| F-ROUTE-001 | Route of a new page | used | All pages | One route for each game page. |  |
| F-ROUTE-002 | See all routes | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-ROUTE-003 | Parent of a route | used | Shift | Main pages hang under the shell. Briefing and Handover hang under a Shift page. |  |
| F-ROUTE-004 | Route inside another page | used | Shift | Briefing and Handover load in the side viewport of the board. |  |
| F-ROUTE-005 | Show a page in the record page modal | used | Score sheet | "Compare with my best" opens in the modal of the record page. | P14 |
| F-ROUTE-006 | Same path under several parents | used | Handover | Handover exists under both boards, each with its own facts. | P11 |
| F-ROUTE-007 | Route order | used | How to play | Order of the guide tabs: Runbook, Live Queue, Keys, Pace, Access, What is true. |  |
| F-ROUTE-008 | Route icon | used | How to play | Each guide tab has an icon beside its word. |  |
| F-ROUTE-009 | Linked routes | rejected |  | Two tests saw it do nothing. |  |
| F-ROUTE-010 | Route to a page collection | used | How to play | Each guide tab and each pause help page is a route of a collection. |  |
| F-ROUTE-011 | Missing route | rejected |  | A failure case. A bad item opens 'Not found'. |  |
| F-ROUTE-012 | Route ACL for one page | used | Shift desk | A rule for one route opens Shift desk for leads only. |  |
| F-ROUTE-013 | Route permission rows | rejected |  | They act only on routes of an old dashboard component. |  |
| F-ROUTE-014 | Feature routes and dynamic routes | used | High scores | A click on a score row is sent to the score sheet by a mapping for the score table. | P20 |
| F-ROUTE-015 | Route of a dashboard that a user made | rejected |  | Belongs to an old component that the toolbox no longer shows. |  |
| F-ROUTE-016 | Nested route with an empty or foreign app configuration | used | Handover | Collection routes have an empty app config. Sub-page routes name Ops Floor. |  |
| F-SUB-001 | Create a sub-page | used | Shift | Briefing, Handover and Log are sub-pages. |  |
| F-SUB-002 | Open a sub-page in the editor | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SUB-003 | Sub-page variants | used | Briefing | One variant for each mode, plus a default. | P11 |
| F-SUB-004 | Sub-page condition on the parent | used | Briefing | Picks its text by the mode of the parent page. | P11 |
| F-SUB-005 | Sub-page parameters | used | Handover | The board passes the mode in the route and the facts as a property. |  |
| F-SUB-006 | Sub-page properties | used | Handover | Gets the facts of the run as one property. | P11 |
| F-SUB-007 | Load a sub-page | used | Shift | Page ready loads Briefing. Run end loads Handover. |  |
| F-SUB-008 | Hide a sub-page tab | used | How to play | The tab "Next season" ships inactive, for rules that are not live yet. | P12 |
| F-SUB-009 | Inherited data resources | rejected |  | The board gives Handover all facts as one property. So one change of the save changes the whole page at once. |  |
| F-SUB-010 | Sub-page by records | used | Handover | All sub-pages are written as rows in Fluent. |  |
| F-SUB-011 | Nested sub-pages | used | Handover | Handover has a small viewport of its own for the shift log. |  |
| F-SUB-012 | Limit: one sub-route in a viewport modal | rejected |  | A limit. The design respects it. |  |
| F-PC-001 | Create a page collection | used | How to play | "Ops Floor guide" holds the How to play pages. "Ops Floor help" holds the pages for the Paused window. |  |
| F-PC-002 | Component of the collection | used | How to play | Tabs for the guide. Type viewport for the pause help. |  |
| F-PC-003 | Controller of the collection | rejected |  | The guide says the same to everybody, so it has no data to share. The page of the rules gets the mode as a parameter. |  |
| F-PC-004 | Several controllers | rejected |  | The collections have no controller, so there is nothing to link. |  |
| F-PC-005 | App shell of the collection | used | How to play | UXR Base Experience Shell on both collections. | P12 |
| F-PC-006 | Add a page to a collection | used | How to play | Runbook, Live Queue, Keys, Pace, Access, What is true. |  |
| F-PC-007 | Warning in the editor | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PC-008 | Tab label | used | How to play | The route name is the tab text, for example 'Live Queue'. |  |
| F-PC-009 | Tab position | used | How to play | Guide tabs in reading order, 100 to 600. | P12 |
| F-PC-010 | Tab icon | used | How to play | Book, queue, keyboard, clock, person and check icons on the guide tabs. | P12 |
| F-PC-011 | Test values of a collection | rejected |  | Only an author in the editor sees it. |  |
| F-PC-012 | Where a collection is used | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PC-013 | Attach a collection | used | How to play | How to play has tabs fed by the guide. The Paused window has a viewport fed by the help pages. | P12 |
| F-PC-014 | Collection from an experience route | rejected |  | It breaks a tested rule: a collection route has an empty app configuration. |  |
| F-PC-015 | Limit: no templates | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-PC-016 | Limit: sandbox | rejected |  | A limit. It is the reason why the clock stays on the parent page. |  |
| F-PC-017 | Collections stay editable | rejected |  | It is about adding pages to shipped collections, which would change other products. |  |
| F-PRV-001 | Test values record | rejected |  | Only an author sees it. The prompt says to leave this row out, because UI Builder adds it. |  |
| F-PRV-002 | Set test values for parameters | rejected |  | Only an author sees it. The prompt says to leave this row out, because UI Builder adds it. |  |
| F-PRV-003 | Pick a record as test value | rejected |  | An author control for the same field. |  |
| F-PRV-004 | New record test value | rejected |  | Only an author sees it. The prompt says to leave this row out, because UI Builder adds it. |  |
| F-PRV-005 | Test values from a template | rejected |  | It happens only in the wizard. |  |
| F-PRV-006 | Test values for a macroponent | rejected |  | UI Builder adds this empty row by itself at the first Save. |  |
| F-PRV-007 | Preview | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PRV-008 | Open URL path | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PRV-009 | Open needs a test value | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-PRV-010 | Preview does not follow impersonation | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-PRV-011 | Test a variant as another user | rejected |  | A test method. An admin alone cannot check the player view. |  |
| F-PRV-012 | Preview limits | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-PRV-013 | Preview width | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-PRV-014 | Breakpoints in the stage | used | All pages | Two sizes: wide, and 640 px or less. | P13 |
| F-PRV-015 | Empty variant at run time | rejected |  | It is a failure to avoid, not a feature. |  |
| F-SAVE-001 | Save | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SAVE-002 | Save with the keyboard | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SAVE-003 | Save writes the screen event mappings | used | All pages | They carry page events to the shell: go to a page, open a window, show an alert. |  |
| F-SAVE-004 | Update set capture | rejected |  | Transport detail. The app installs by the SDK. |  |
| F-SAVE-005 | Undo | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SAVE-006 | Redo | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SAVE-007 | Undo limits | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-SAVE-008 | Does undo cross a save | rejected |  | A fact for authors. An undone performance setting can stay in the record. |  |
| F-SAVE-009 | Undo list | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SAVE-010 | Presence of other editors | rejected |  | Shows page authors, not players. |  |
| F-SAVE-011 | Reload banner and overwrite | rejected |  | A guard for authors. An SDK install gives no such warning that we know. |  |
| F-SAVE-012 | One developer for one variant | rejected |  | Advice for authors. The builders here already own one file each. |  |
| F-SAVE-013 | Compare versions | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SAVE-014 | Clear the UI Builder cache | rejected |  | It clears what the author's editor shows. It does not change the game. |  |
| F-SAVE-015 | Builder Assistant on save | rejected |  | An author check, and a good measure of the prompt. |  |
| F-SAVE-016 | Protected record notice | rejected |  | A read-only game could not be opened, changed and learned from in the builder. |  |
| F-SCOPE-001 | Scope banner | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SCOPE-002 | Edit in original scope | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-SCOPE-003 | Read-only settings in another scope | rejected |  | It is a limit of the editor, not a feature that a page can use. |  |
| F-SCOPE-004 | Scope of a new page | used | All pages | Every page, audience, collection and script is in the game's own scope. |  |
| F-SCOPE-005 | A page in one scope inside an experience of another scope | rejected |  | It would add a page to a workspace that other users work in. |  |
| F-SCOPE-006 | Shipped variants are read-only | rejected |  | A limit. The game edits no shipped page. |  |
| F-SCOPE-007 | Default page properties land in the picker scope | rejected |  | A side effect to avoid. |  |
| F-SCOPE-008 | Global, a named global application and an x_ scope | used | All pages | The game is an x_ app, so its address starts with /x/906694/. |  |
| F-SCOPE-009 | Domain of a variant | rejected |  | Needs a domain-separated instance. |  |
| F-SCOPE-010 | Delegated developers | rejected |  | It gives people rights on the instance. That is an admin task, not part of an app. |  |
| F-SCOPE-011 | Roles for these features | used | Shift desk | "Under the floor" shows only to users with the role admin. | P22 |
| F-SCOPE-012 | Limit: a component deploy with --force can delete pages | rejected |  | A danger, not a feature. The game has no coded component. |  |

### Editor, components, data, state, events, texts

| Id | Feature | Result | Where | Its job, or why not | Probe |
|---|---|---|---|---|---|
| F-EDT-001 | Editor and Settings toggle | rejected |  | Editor tool only. It writes no record and a player never sees it. |  |
| F-EDT-002 | Page and variant picker | rejected |  | Editor tool only. The variants themselves are written from source. |  |
| F-EDT-003 | Application scope picker | rejected |  | Editor tool only. The scope comes from now.config.json. |  |
| F-EDT-004 | Scope warning and Edit in original scope | rejected |  | Editor message, not a page part. |  |
| F-EDT-005 | Save | rejected |  | A check step for the builders, not a part of the game. |  |
| F-EDT-006 | Undo and redo | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-007 | Undo step list | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-008 | Preview | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-009 | Open URL path | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-010 | Stage width | rejected |  | Editor tool only. Good for checking the small layout. |  |
| F-EDT-011 | URL parameter test values | rejected |  | Only an author sees it. UI Builder adds this row by itself. |  |
| F-EDT-012 | Responsive page: breakpoint selector | used | All pages | How to play hides its map on a narrow window. The boards hide the key pad there. Other pages wrap their rows. |  |
| F-EDT-013 | Custom breakpoint | used | All pages | One break, at 640 px, on every page. |  |
| F-EDT-014 | Value cascade between breakpoints | used | All pages | Small screens keep the desktop value unless the game sets another one. |  |
| F-EDT-015 | Auto reflow page | used | How to play, Shift | On for How to play, off for the Shift page. | P13 |
| F-EDT-016 | Show hidden components on the stage | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-017 | Selection outline on the stage | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-018 | Walk to the parent | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-019 | Live stage (Stage 3.0) | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-020 | Side panel toggles | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-021 | Search in the content tree | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-022 | Search in Data and scripts | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-023 | Data and scripts panel | rejected |  | Editor panel only. The data and scripts it lists are used. |  |
| F-EDT-024 | Editor windows for data and scripts | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-025 | Help, What's new and dark mode | rejected |  | Editor tool only. Dark mode of the game comes from theme variables. |  |
| F-EDT-026 | User presence and save conflict | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-027 | Builder Assistant | rejected |  | A check step for the builders, not a part of the game. |  |
| F-EDT-028 | Compare versions | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-029 | Developer menu | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-030 | Open app config | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-031 | Edit page from the runtime | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-032 | Now Assist in the editor | rejected |  | Editor help that needs a licence. It writes nothing for the player. |  |
| F-EDT-033 | Property info icon | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-034 | Body root | used | All pages | Holds every screen of every page. |  |
| F-EDT-035 | Overlays root | used | Shift | Holds the Paused, Leave, Rules and practice windows. |  |
| F-EDT-036 | Utility panel root | rejected |  | The stock List menu already draws its own left panel in Debrief. |  |
| F-EDT-037 | Dock root | rejected |  | The button Compare stands above the list, where the reading order needs it. |  |
| F-EDT-038 | Tree icons | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-039 | Expand and collapse | rejected |  | Editor tree only. The Collapse component is a separate row. |  |
| F-EDT-040 | Select a node | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-041 | Right-click menu | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-042 | Drag and drop in the tree | rejected |  | Editor tool only. It is not drag and drop for players. |  |
| F-EDT-043 | Add a component | used | All pages | Every part of the game is a component from the toolbox. |  |
| F-EDT-044 | Automatic component ID | used | All pages | Fixed, plain node ids in the builder style. | P13 |
| F-EDT-045 | Toolbox tabs and groups | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-046 | Toolbox colour code | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-047 | Add before, Add after | rejected |  | Editor action only. Source sets the order. |  |
| F-EDT-048 | Rename the label | used | All pages | Plain names in the tree, such as Board or Shift log. | P13 |
| F-EDT-049 | Change the component ID | used | All pages | Fixed ids for the board, the key pad and the windows. Focus and overlays use them. | P13 |
| F-EDT-050 | ID follows the label | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-051 | Duplicate a component | rejected |  | Editor action only. The board needs one square, because the Repeater makes the other eleven. |  |
| F-EDT-052 | Delete a component | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-053 | Put a component in a named slot | used | Shift | Card headers, tab content, modal footer, popover content, pane sides. |  |
| F-EDT-054 | Copy and paste between pages | rejected |  | The catalogue finds no such stored feature. Shared code goes in a script include. |  |
| F-EDT-055 | Hand edit of the composition | rejected |  | Unsupported edit on the instance. Pages come from the app source. |  |
| F-EDT-056 | Layout picker | used | All pages | Two columns on High scores and How to play. |  |
| F-EDT-057 | Column widths | used | How to play | A wide board and a narrow side area. | P22 |
| F-EDT-058 | Add a column, nest columns | used | How to play | Nested columns inside the How to play panels. | P22 |
| F-EDT-059 | Distribute columns evenly | rejected |  | An editor button. The equal widths it writes are counted under Column widths. |  |
| F-EDT-060 | Column stack at a small width | used | All pages | Columns become one stack below 640 px. | P13 |
| F-EDT-061 | Flexbox container | used | All pages | Status row, button rows and page stacks. |  |
| F-EDT-062 | Grid container | used | Shift | The board, 4 across and 3 down. |  |
| F-EDT-063 | Advanced layout options | used | All pages | Status chips wrap to a second line. | P13 |
| F-EDT-064 | Grid column size | used | Shift | Four equal board columns. | P2 |
| F-EDT-065 | Size of one item | used | Shift | Squares stay at least 64 px high and wide. | P2 |
| F-EDT-066 | Free layout and 12-column layout | rejected |  | The stored form was never seen, and the grid container does the same job. |  |
| F-EDT-067 | Edit layout code | rejected |  | Editor window only. The JSON it shows is written from source. |  |
| F-EDT-068 | Old slot layout | rejected |  | Old shape. New pages should not use it. |  |
| F-EDT-069 | Update layout wizard | rejected |  | Only converts old pages. The game has none. |  |
| F-EDT-070 | CSS grid areas | used | Theme check | A sample with named areas for menu, list and compare. | P13 |
| F-EDT-071 | Body scroll | used | Shift | No scroll on the board page. | P13 |
| F-EDT-072 | Layout version | used | All pages | Every layout carries version 3.1.0. |  |
| F-EDT-073 | Layout template id | used | All pages | Default template id on each layout. | P13 |
| F-EDT-074 | Styles tab | used | All pages | Spacing, borders and colours of squares and panels. |  |
| F-EDT-075 | Spacing box | used | Shift | Gaps and padding around the board. | P2 |
| F-EDT-076 | Add or remove a style section | rejected |  | Editor panel only. The styles are written. |  |
| F-EDT-077 | Show advanced configuration options | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-078 | Custom CSS value | used | Shift | Exact board widths and heights. | P2 |
| F-EDT-079 | Theme variable in a style | used | All pages | Colours that follow the light or dark theme. | P13 |
| F-EDT-080 | View and edit CSS | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-081 | Background image | rejected |  | Not tried. The picture behind the words of a square comes from the css of its text, so it changes with the look of the square. |  |
| F-EDT-082 | Style class | rejected |  | Not tried alone. It stood on probe page P13, which stayed white because of another part. One function in the source writes the repeated css. |  |
| F-EDT-083 | Body styles | used | All pages | Page background and padding. | P13 |
| F-EDT-084 | CSS property of a component | used | All pages | Figures of equal width for the score, by css on Stylized text. | P13 |
| F-EDT-085 | Copy styles by hand | rejected |  | Editor action only. Source shares the styles. |  |
| F-EDT-086 | Component always visible | used | Shift | The board and the top bar. | P2 |
| F-EDT-087 | Hide component with a fixed value | rejected |  | Nothing on a page is hidden for good. A part that nobody can see is left out of the page. |  |
| F-EDT-088 | Hide component with a binding | used | Shift | Hides the countdown until Resume is pressed. |  |
| F-EDT-089 | Hide component with a formula | used | Shift | Shows Briefing, board, Paused or End by comparing game.view.screen. |  |
| F-EDT-090 | Hide component with a script | used | High scores | Shows the line about the first place only on page one of a list that has a mode, a pace and no other filter. |  |
| F-EDT-091 | Test value for visibility | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-092 | Visibility for one breakpoint | used | How to play | Hides the map of the services below 640 px, where its words are too small. The tree says the same. |  |
| F-EDT-093 | Hidden component still loads | used | Shift | The 3-2-1 text is ready before Resume is pressed. | P2 |
| F-EDT-094 | Conditional renderer | used | Debrief | Chooses what the small floating window shows. | P13 |
| F-EDT-095 | Static property value | used | Shift | Fixed sizes, variants and icons. |  |
| F-EDT-096 | Choice, toggle and number properties | used | All pages | The size of a card, a button and a window. | P13 |
| F-EDT-097 | Translatable text property | used | All pages | All labels and button text. |  |
| F-EDT-098 | Switch between static and bound | rejected |  | Editor switch only. The game writes both kinds of value. |  |
| F-EDT-099 | Type a binding | rejected |  | Editor typing only. The bindings are written from source. |  |
| F-EDT-100 | Data binding dialog, pill view | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-101 | Bind to a page property | used | All pages | Mode and pace come from the address. The score id comes from the record route. |  |
| F-EDT-102 | Bind to an experience property | used | Shell | The page title shows the name of the experience. |  |
| F-EDT-103 | Bind to the session | used | High scores | Shows the player name and filters My shifts. |  |
| F-EDT-104 | Bind to a data resource | used | High scores | Score lists, one score, and the rules. |  |
| F-EDT-105 | Bind to a client state parameter | used | Shift | Score, streak and the list of squares. |  |
| F-EDT-106 | Bind to another component | rejected |  | Scripts read the shared values too, so these stand in the state of the page. A script cannot read the property of another part. |  |
| F-EDT-107 | Bind to the event payload | used | Shift | Sends the typed letter to a script. A square is named by the item of the Repeater, not by its element id. | P1 |
| F-EDT-108 | Bind to the repeater item | used | Shift, High scores | The css, text and spoken name of each square. Player, score and mode of each score card. |  |
| F-EDT-109 | Current value in the dialog | used | Shift, High scores, How to play | Name, score and mode of each card. The board uses it too. | P22 |
| F-EDT-110 | JSON view of the output | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-111 | Copy a binding path | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-112 | Formula: CONCAT | used | Shift | Texts such as Change 2 of 6. |  |
| F-EDT-113 | Formula: IF | used | Handover | The word Kept or Lost. |  |
| F-EDT-114 | Formula: LEN, EMPTY | used | Debrief | LEN counts the picked shifts for the button Compare. |  |
| F-EDT-115 | Formula: PICK, RANGE, SUM, TRANSLATE | rejected |  | A script makes the numbers with the same code as the game, so a sum in a formula would be a second truth. |  |
| F-EDT-116 | Formula: array conditions | rejected |  | The words after a shift come from the shared text code of the game, which the tests cover. |  |
| F-EDT-117 | Formula: comparison and logic | used | Shift | Compare the screen state and the error budget. |  |
| F-EDT-118 | Formula: NOT | used | Shift | Turn Start off until the page is ready. |  |
| F-EDT-119 | Formula in a formula | used | Handover | The line "Kept" or "Lost" with its points. | P22 |
| F-EDT-120 | Scripted property | used | High scores | The line "First place has 1,491 points. Your best is 1,240. 251 to go." |  |
| F-EDT-121 | Limits of a scripted property | used | High scores | The two scripts of that line only read. They get no way to write. |  |
| F-EDT-122 | JSON editor of a property | used | High scores | Item lists for the Pill list and the Grouped buttons. | P22 |
| F-EDT-123 | Schema view | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-124 | Condition builder with a bound value | used | High scores | Filter scores by the chosen mode and pace. |  |
| F-EDT-125 | Saved filter | rejected |  | It helps a maker in the editor. The query on the page is the same, so nothing on screen changes. |  |
| F-EDT-126 | Icon picker and custom icon | used | How to play | One stock icon beside each service in the service guide. |  |
| F-EDT-127 | Image from db_image, a URL or an upload | used | How to play | Our own drawings on How to play and the lobby. |  |
| F-EDT-418 | Property value for one breakpoint | used | How to play | A phone reads "Pick a service in the list or the tree." A wide page also names the map. |  |
| F-EDT-128 | Preset banner | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-129 | Pick a preset when you add a component | used | Record | Record title preset on the score detail page. |  |
| F-EDT-130 | No preset | used | All pages | All game controls have preset null. | P1 |
| F-EDT-131 | Preset adds the controller | used | Score sheet | Adds the Form controller to the page. | P14 |
| F-EDT-132 | Record form preset | used | Record | Read-only score and run detail form. |  |
| F-EDT-133 | Override a preset property | used | Record | Change the heading size over the preset. |  |
| F-EDT-134 | Reset to the preset value | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-135 | Remove the preset | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-136 | Disable an event mapping of a preset | rejected |  | A press on a player opens the stock preview, which helps the reader. So no event of a preset is switched off. |  |
| F-EDT-137 | Bundle: Form | used | Debrief | The picked shift as a form with its controller, in one bundle. A test recorded the shape. | P16 |
| F-EDT-138 | Bundle: Record list | used | Debrief | The list of shifts with its controller and windows, in one bundle. A test recorded the shape. | P16 |
| F-EDT-139 | Remove the preset of one bundle member | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-140 | Preset menu on a repeater | used | Shift plan | The related lists of a plan come from this preset. | P14 |
| F-EDT-483 | Controller presets in the picker | used | Record | Form controller preset on the score detail page. |  |
| F-EDT-484 | Component presets by component | used | Record | Presets for Form, Heading and Action bar on the detail page. | P14 |
| F-EDT-141 | Add a repeater | used | Shift, High scores, How to play | The twelve squares of the board. Score cards, service list and plan rows. |  |
| F-EDT-142 | Bind the data array | used | High scores | The rows of a look-up feed the cards. |  |
| F-EDT-143 | Bind a child to the item | used | High scores | Player, score and date on each card. |  |
| F-EDT-144 | Use the item in a script | rejected |  | A script reads the item from the event of a press. The words of a card are ready in the item, so no script stands inside a card. |  |
| F-EDT-145 | Use the item in a handler | used | High scores | Knows which card was pressed. |  |
| F-EDT-146 | Nested repeater | rejected |  | No list on a page holds a second list. |  |
| F-EDT-147 | Enable styles on a repeater | used | How to play | Space between the service rows. | P22 |
| F-EDT-148 | Repeater as a grid | used | Shift, How to play | The board and the key map, each as a 4 by 3 grid. Probe P2 drew it. |  |
| F-EDT-149 | Repeater on the stage | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-150 | Add a viewport | used | Shift | The help area of the Paused window. |  |
| F-EDT-151 | Viewport with sub pages | used | Shift | Briefing and Handover. |  |
| F-EDT-152 | Viewport with a page collection | used | Shift | The Ops Floor help pages. |  |
| F-EDT-153 | Load a sub page | used | Shift | Loads the help page of the present mode. |  |
| F-EDT-154 | Pass parameters to a sub page | used | Shift | Tells the help page which mode to explain. |  |
| F-EDT-155 | Sub page properties | used | Briefing | Briefing reads the mode. |  |
| F-EDT-156 | Edit a sub page | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-157 | Headless viewport | used | Shift | The side area of the board. |  |
| F-EDT-158 | Add a Tabs component | used | High scores | Tabs High scores, My shifts and Stats. |  |
| F-EDT-159 | Add a tab from an empty container | used | High scores | One container per score tab. |  |
| F-EDT-160 | Tab label, ID, icon and order | used | High scores | Named, ordered tabs with icons. |  |
| F-EDT-161 | Hide a tab | used | Shift plan | A new plan has no tab Prepare before its first save, and Record history only for people who may read it. | P22 |
| F-EDT-162 | Tab of a page collection | used | How to play | All guide tabs come from the page collection. | P12 |
| F-EDT-163 | Repeater tabs | rejected |  | The tabs of High scores hold four different things, so there is no list to repeat. |  |
| F-EDT-164 | Related list tabs | used | Shift plan | Shifts played from this plan. | P14 |
| F-EDT-165 | Tab set properties | used | High scores | Tab size, position and spoken label. |  |
| F-EDT-166 | Replace with viewport tabs | rejected |  | One-way editor change for old tabs. New tabs are written directly. |  |
| F-EDT-167 | Data driven tabs | rejected |  | The game has two fixed modes, and two buttons show them. |  |
| F-EDT-168 | Tab selected event | used | High scores | Refresh the list when High scores opens. | P22 |
| F-EDT-169 | Add a tab on a record page | used | Score sheet | A Lesson tab on our own record page. | P14 |
| F-EDT-170 | Add a contextual sidebar tab | used | Score sheet | The rules beside the score. | P14 |
| F-EDT-171 | Add a custom modal | used | Shift | The Paused window. |  |
| F-EDT-172 | Modal slots | used | Shift | Text and buttons in the Paused window. |  |
| F-EDT-173 | Alert modal | used | Lobby | Says that a plan with a fixed seed is a practice run. | P10 |
| F-EDT-174 | Confirm modal | used | Lobby | Asks before a draft plan is deleted, with the name of the plan. | P10 |
| F-EDT-175 | Confirm and destroy modal | used | Lobby | Asks before the player ends the one ranked try of the day. |  |
| F-EDT-176 | Iframe modal | rejected |  | The game must have no frame. |  |
| F-EDT-177 | Viewport modal | used | Logbook, Score sheet, Shift plan | The windows of the stock list and record parts. The Paused window is a Custom modal, because a viewport window showed nothing in the browser test. | P10 |
| F-EDT-178 | Modal size | used | Lobby, Shift | Small alert, medium Paused window, wide Rules window. | P22 |
| F-EDT-179 | Defer modal content loading | used | Lobby | The Rules window loads when it opens. | P22 |
| F-EDT-180 | Resizable modal | used | Lobby | The player can resize the Rules window. | P22 |
| F-EDT-181 | Prevent default button action | rejected |  | The windows close on a press, and a notice says what happened. No window has to stay open. |  |
| F-EDT-182 | Hide padding, hide close button | used | Shift | The Paused window has no close button, so the player picks Resume or Leave run. | P10 |
| F-EDT-183 | Modal closed event | used | Lobby | Closing the Rules window puts focus back on Start. | P22 |
| F-EDT-184 | Open a modal from a script | used | Shift | The clock include opens the Paused window. |  |
| F-EDT-185 | Add a popover | used | How to play | Explains one ITSM word. | P10 |
| F-EDT-186 | Add a modeless dialog | used | Debrief | The lesson of a shift floats while the player reads the list. | P10 |
| F-EDT-187 | Legacy viewport modal | rejected |  | It failed in a test and is old. |  |
| F-EDT-188 | Container | used | All pages | All page areas, with region names for screen readers. |  |
| F-EDT-189 | Resizable panes | used | Debrief | List on one side, picked shift on the other. | P22 |
| F-EDT-190 | Card base container | used | Shift | The twelve squares, and the mode cards on the lobby. | P3 |
| F-EDT-191 | Card base header | used | Lobby | Mode name on each mode card. | P22 |
| F-EDT-192 | Carousel | used | How to play | Step-by-step How to play cards. | P22 |
| F-EDT-193 | Tabs | used | High scores | High scores page sections. |  |
| F-EDT-194 | Viewport | used | Shift | The side area of the board. |  |
| F-EDT-195 | Repeater | used | Shift, High scores | The board, score cards and plan rows. |  |
| F-EDT-196 | Conditional renderer | used | Debrief | Chooses what the small floating window shows. | P13 |
| F-EDT-197 | Contextual sidebar | used | Score sheet | Holds the Lesson and Rules tabs. | P14 |
| F-EDT-198 | Heading | used | All pages | Page and panel titles. |  |
| F-EDT-199 | Stylized text | used | All pages | Score, clock and feedback text. |  |
| F-EDT-200 | Rich text | rejected |  | It takes raw HTML, which the game must not have. Stylized text does the job. |  |
| F-EDT-201 | Text link | used | Wallboard, Shift desk | Links to the game and to lists of records. | P22 |
| F-EDT-202 | Label value | used | How to play | Each key with its job. | P22 |
| F-EDT-203 | Highlighted value | used | Handover, How to play | How far the shift came, or PRACTICE, and the kinds of tickets. | P22 |
| F-EDT-204 | Document display | rejected |  | It shows an HTML document, which the game must not use. |  |
| F-EDT-205 | Image | used | How to play | Help pictures with alternative text. | P22 |
| F-EDT-206 | Icon | rejected |  | The css of a square draws its sign, so one write changes the sign, the words and the bar together. Twelve more parts were not measured. |  |
| F-EDT-207 | Avatar | used | Top three | The picture or the initials of each of the three best players, beside the name. |  |
| F-EDT-208 | Illustration | rejected |  | The Empty state part brings its own picture. |  |
| F-EDT-426 | Custom illustration | rejected |  | An Image part shows our own drawings, and it takes a text for screen readers. |  |
| F-EDT-209 | IFrame | rejected |  | The new game must have no frame. |  |
| F-EDT-210 | Loader | rejected |  | The skeleton of the cards shows that scores load, so a second wait sign says nothing new. |  |
| F-EDT-211 | Alert | rejected |  | The Confirmation message on Handover says that a practice run was not saved. |  |
| F-EDT-212 | Pill | rejected |  | The Pill list on High scores shows the choice in use, and the Lobby shows it in its own controls. |  |
| F-EDT-213 | Star rating | used | Handover | One to five stars for how far the shift came, read only, with the count in words. | P22 |
| F-EDT-214 | Stepper | used | Briefing, How to play, Shift | The parts of a turn, the six steps of a change, and the changes of a run. | P22 |
| F-EDT-215 | Breadcrumbs | rejected |  | The shell tabs and the header of a record already show the way back. |  |
| F-EDT-216 | Button | used | Shift | Start, Pause, Play again. It is also the fallback for a square. |  |
| F-EDT-217 | Button iconic | used | Lobby | Opens the Rules, with a spoken name. | P22 |
| F-EDT-218 | Button bare | used | Lobby | The quiet action "Show the rules". | P22 |
| F-EDT-219 | Button stateful | used | Shift | Sound and Show each step, on or off, with the word beside them. | P22 |
| F-EDT-220 | Input | used | Lobby, High scores | The name of a plan that the player saves, and the field that finds a shift or a plan. |  |
| F-EDT-221 | Text area | used | Lobby | The handover note of a new plan. | P22 |
| F-EDT-222 | Select | used | High scores | Whose shifts and from when: everybody, only mine, today, this week. | P22 |
| F-EDT-223 | Dropdown | rejected |  | Select and the quick filters pick the score list. A menu of actions is the wrong part for a choice. |  |
| F-EDT-224 | Typeahead | used | How to play | Find a service in the service guide. | P22 |
| F-EDT-225 | Toggle | used | Lobby | Sound and "Show each step in words" on or off. | P22 |
| F-EDT-226 | Radio buttons | used | Lobby | Pace of both games: Standard or Relaxed. | P22 |
| F-EDT-227 | Search input | rejected |  | A plain Input on High scores opens the search page, and the Typeahead on the guide finds a service. |  |
| F-EDT-228 | Date-Time | used | High scores | Show scores from one date. | P22 |
| F-EDT-229 | Date-Time-Interval, Date interval | used | High scores | A date range on the Stats tab. | P22 |
| F-EDT-230 | Checklist | used | How to play | Before you start list on How to play. |  |
| F-EDT-231 | Condition builder | used | Shift desk | A lead filters all shifts by any fact. | P22 |
| F-EDT-232 | Pagination control | used | High scores | Page through score cards. | P22 |
| F-EDT-233 | Content tree | used | How to play | Service guide: Power and Network at the base, Website at the top. | P22 |
| F-EDT-234 | Now Code Editor | used | Shift desk | Shows the numbers of the rules, read only. | P22 |
| F-EDT-235 | List | used | Shift desk, Score sheet | All shifts under the filter, and the other shifts of a player. |  |
| F-EDT-236 | List: bound fixed filter | used | High scores | Keeps the list to one mode and one pace. | P22 |
| F-EDT-237 | List: Refresh requested | used | Lobby | The five latest shifts load again when the player comes back to the page. | P22 |
| F-EDT-238 | List: column dot-walk | used | Logbook | Shows the name of the plan behind a shift. | P22 |
| F-EDT-239 | List - Simple | used | Lobby | The player's five latest shifts. | P22 |
| F-EDT-240 | Record list and Presentational list | used | Debrief | The picked shifts as plain rows. | P22 |
| F-EDT-241 | List menu | used | Debrief | Pick a list of shifts at the left. | P16 |
| F-EDT-242 | Data set | used | High scores | The six newest shifts of the player as cards. The main list follows live filters and its own paging, so it is a Repeater. |  |
| F-EDT-243 | Form | used | Record | Read-only score detail. |  |
| F-EDT-244 | Form with a Glide Form data resource | rejected |  | The Comparator shows two shifts side by side. A second form would say the same again. |  |
| F-EDT-245 | Edit form view | rejected |  | Editor link only. The form view is an app record. |  |
| F-EDT-246 | Action bar | used | Record | Play this mode action on the score detail page. | P14 |
| F-EDT-247 | Ribbon | used | Score sheet | The stock customer card shows who played the shift. | P14 |
| F-EDT-427 | Activity stream | used | Shift plan | Handover notes and changes of a plan. | P14 |
| F-EDT-428 | Activity stream compose | used | Shift plan | Write a handover note. | P14 |
| F-EDT-248 | Contact card | used | High scores | The player's own card on My shifts. | P22 |
| F-EDT-249 | Nested comments | rejected |  | The Timeline and the lines under it show the hours of a shift in order. |  |
| F-EDT-250 | Playbook | used | Shift desk | The playbook "Prepare a shift" of the picked plan. | P23 |
| F-EDT-251 | Catalog item | rejected |  | It starts a real order. A game must not create real requests. |  |
| F-EDT-429 | List - Related | used | Shift plan | Shifts played from this plan. | P14 |
| F-EDT-430 | Stackable Side By Side Panel | used | Shift plan | The plan and its handover notes, side by side. | P22 |
| F-EDT-431 | Display only form | used | Debrief | The facts of the picked shift. | P22 |
| F-EDT-252 | Data visualization | rejected |  | The Stats tab uses the parts of the single chart types, and the Lobby uses the saved chart. |  |
| F-EDT-463 | Chart type: Single score | used | High scores | Best score and total shifts. |  |
| F-EDT-463b | Chart type: Dial | used | Ops review | Share of the error budget that was used. | P15 |
| F-EDT-463c | Chart type: Gauge | used | Ops review | Average score of the last 7 days, one gauge for each mode. | P15 |
| F-EDT-463d | Chart type: Area | used | Ops review | Shifts per week, by mode. | P15 |
| F-EDT-463e | Chart type: Column | used | High scores | Shifts for each day. | P22 |
| F-EDT-463f | Chart type: Line | used | High scores | My average score by day. | P22 |
| F-EDT-463g | Chart type: Scatter | used | Ops review | Runbook score against play time. | P15 |
| F-EDT-463h | Chart type: Spline | rejected |  | The guide says the points in words. A curve through nine fixed values suggests values between them. |  |
| F-EDT-463i | Chart type: Step | used | Ops review | Best score of each day. | P15 |
| F-EDT-463j | Chart type: Horizontal bar | used | High scores | Average score for each mode and pace. | P22 |
| F-EDT-463k | Chart type: Vertical bar | used | High scores | Shifts by mode. |  |
| F-EDT-463l | Chart type: Pareto | used | Ops review | Services that cost the most error budget. | P15 |
| F-EDT-463m | Chart type: Donut | used | High scores | Share of Standard and Relaxed shifts. | P22 |
| F-EDT-463n | Chart type: Pie | used | Ops review | How Runbook shifts end. | P15 |
| F-EDT-463o | Chart type: Semi donut | used | Ops review | Problems fixed against problems that became major incidents. | P15 |
| F-EDT-463p | Chart type: Pivot table | used | Ops review | Mode by pace, with the number of shifts. | P22 |
| F-EDT-463q | Chart type: Heatmap | used | Ops review | Costly service by hours finished. | P15 |
| F-EDT-463r | Chart type: Bubble | used | Ops review | For each costly service: shifts, average score and tickets missed. | P15 |
| F-EDT-463s | Chart type: Boxplot | used | Ops review | Spread of scores by mode, with one line that explains the box. | P15 |
| F-EDT-463t | Chart type: Geomap | rejected |  | Scores have no place data, and the game should not collect it. |  |
| F-EDT-253 | Data visualization with manual data | rejected |  | The Timeline shows each change or hour of the run, so a second picture of the same run is not needed. |  |
| F-EDT-254 | Saved data visualization | used | Lobby, High scores | One saved chart, "Shifts this week", on the Lobby and on the tab Stats. | P15 |
| F-EDT-255 | Filter | used | Ops review | Mode filter for the charts of the dashboard. |  |
| F-EDT-256 | Dashboard | used | Ops review | The dashboard itself. | P9 |
| F-EDT-257 | Calendar | rejected |  | The date controls on High scores filter by day, and a chart shows the shifts of each day. |  |
| F-EDT-258 | Kanban board | rejected |  | The board showed no lane in the browser test, and the cause is still open. The Shift desk has four columns of cards. |  |
| F-EDT-259 | Custom component | rejected |  | The game must use no custom component. |  |
| F-EDT-435 | Checkbox | used | Lobby | "Skip the practice notice next time." | P22 |
| F-EDT-436 | Button circular | rejected |  | Its style sheet makes it 60 pixels high. The board would then be higher than a small screen, and the top line would move. |  |
| F-EDT-437 | Stylized Container | used | Handover, Lobby, High scores | A framed panel that folds. | P22 |
| F-EDT-438 | Record header | rejected |  | The record pages use the header that the stock record page has. |  |
| F-EDT-439 | Record tags | used | Score sheet | A player sorts own shifts with private tags, such as "best with sound off". A new tag is visible to its owner only. | P14 |
| F-EDT-440 | Display value block | used | Score sheet, Shift plan | The second line of the header. | P22 |
| F-EDT-441 | Form record presence | used | Score sheet | Shows who else reads this shift. | P14 |
| F-EDT-442 | Record templates | used | Shift plan | Fills a new plan from Monday morning or Patch night. | P14 |
| F-EDT-443 | Attachments | used | Shift plan | Add a picture to a plan. | P14 |
| F-EDT-444 | Agent assist | rejected |  | It searches real support content for agents and needs its own setup. |  |
| F-EDT-445 | Data row | rejected |  | The Lobby repeats Template cards for the plans, and they wrap on a small screen. |  |
| F-EDT-446 | Confirmation message | used | Handover | Says if the score is saved, not saved, or a practice. | P22 |
| F-EDT-447 | Empty state | used | High scores | No scores yet, with a Play button. | P22 |
| F-EDT-448 | Badge | used | Lobby | Number of shifts played. | P22 |
| F-EDT-449 | Label value stacked | used | Shift, Score sheet, Debrief | The line above the board, and the facts of a shift. | P22 |
| F-EDT-449b | Label value tabbed | used | Handover | The facts of the shift. | P2 |
| F-EDT-450 | Card Base Divider | used | Lobby | Line between the mode and its rules. | P22 |
| F-EDT-450b | Card Base Actions | rejected |  | The Lobby cards need disabled states and spoken names with the plan in them. Plain buttons have both. |  |
| F-EDT-451 | Related content | rejected |  | It showed nothing in the browser test. The Handover has the lesson, and the help pages open from How to play. |  |
| F-EDT-452 | Search facets | rejected |  | It showed nothing in the browser test. The Quick filter and the Grouped buttons do the same job. |  |
| F-EDT-452b | Tab filter | rejected |  | In a row with other filters it cut its names to "Run..." and "More". The Grouped button does the same job. |  |
| F-EDT-452c | Search results | used | Search | The hits on our search page. | P20 |
| F-EDT-453 | Knowledge content | rejected |  | It needs an article in a shared knowledge base, and the article body is HTML. |  |
| F-EDT-454 | Progress bar | used | Shift | How many of the eight hours are done, on the Live Queue board. | P22 |
| F-EDT-455 | Pill list | used | High scores | Active score filters that can be removed. | P22 |
| F-EDT-456 | Split button | used | Handover | Change mode, with Play again in the menu. | P22 |
| F-EDT-457 | Input URL | used | Shift | The key pad. One focused field turns typed letters into squares. | P4 |
| F-EDT-457b | Input password | rejected |  | A game must never ask for a password or secret. |  |
| F-EDT-458 | Typeahead multi | rejected |  | The guide shows one service at a time, so one Typeahead is enough. |  |
| F-EDT-459 | List selector | used | Debrief | Choose the facts to compare. | P22 |
| F-EDT-460 | Accordion | used | How to play | Questions and answers. | P22 |
| F-EDT-460b | Accordion Item | used | How to play | One question and its answer. | P22 |
| F-EDT-461 | Comparator | used | Debrief | This shift against the player's best. | P22 |
| F-EDT-461b | Audio player | used | Shift | The tone of a square, a hit and a miss, and the pulse of a tense moment, with mute. | P6 |
| F-EDT-461c | Mini Calendar | used | High scores | Pick a day to see its shifts. | P22 |
| F-EDT-461d | Timeline | used | Log | Each change or hour of the shift in order, and each pause. | P22 |
| F-EDT-461e | Node map | used | How to play | Services from Power up to Website. | P22 |
| F-EDT-461f | Link set | used | How to play | Links to Play, High scores and the rules. | P22 |
| F-EDT-461g | Calendar Report | used | Ops review | Shifts by date. | P15 |
| F-EDT-462 | Record Tabs | used | Score sheet | Details and Other shifts tabs. | P14 |
| F-EDT-462b | Legacy Contextual sidebar | rejected |  | Old internal part. The current sidebar replaces it. |  |
| F-EDT-462c | Record List Header | used | Logbook, Debrief | Comes with the stock Record list: its title, its count and its buttons. |  |
| F-EDT-464 | Activity Timer | rejected |  | It writes time to a record and a user, and its state cannot be set from the game clock. |  |
| F-EDT-464b | Animated Icon | rejected |  | Not tried. A moving sign beside a word that never moves would say nothing new, and the Animation part has the one picture that moves. |  |
| F-EDT-464c | Animation | used | Handover, Lobby | One original picture after the save: a new grade, a best score, the shift of the day or a complete shift. It plays once, and with less motion it is not there. |  |
| F-EDT-464d | Appointment calendar | rejected |  | Made to book real appointments with its own data. |  |
| F-EDT-464e | Carousel text | used | Shift, Handover | A line from a caller, and the score that rolls once. It has one item, so it never turns by itself. |  |
| F-EDT-464f | Catalog browse | rejected |  | Shows the real service catalog and real order paths. |  |
| F-EDT-464g | Color picker | used | Theme check | A lead tries a color for a lit square next to the three dark looks. Nothing is stored, and players keep the Color selector. | P22 |
| F-EDT-464h | Color selector | used | Lobby | Four safe looks for a lit square. | P22 |
| F-EDT-464i | Digital signature | rejected |  | A signature that is not stored would teach people to sign for nothing. |  |
| F-EDT-464j | Feedback | used | How to play | "Was this rule clear?" No opens a worked example. Nothing is stored. | P22 |
| F-EDT-464k | Flyout Menu | rejected |  | The Paused window shows its few choices as buttons, so no choice is hidden. |  |
| F-EDT-464l | Grouped button | used | High scores | The mode, the pace, and cards or a list, as joined buttons. | P22 |
| F-EDT-464m | Indicator scorecard | rejected |  | It needs analytics indicators and a daily collection job on the instance. |  |
| F-EDT-464n | Input phone | rejected |  | The game has no reason to collect a phone number. |  |
| F-EDT-464o | Link set group | rejected |  | The guide has few links, and one Link set holds them. |  |
| F-EDT-464p | Loader Custom | used | Shift | "Starting the shift" in the place of the board, with the button Stop waiting. | P22 |
| F-EDT-464q | Predicate Builder | rejected |  | The Condition Builder on the Shift desk holds this part inside it. A second copy showed the same filter twice. |  |
| F-EDT-464r | Quick Filter | used | High scores | One-press score filters by mode and pace. | P22 |
| F-EDT-464s | Record lookup | rejected |  | A field for the shift number stands on High scores, and the Debrief list has filters. |  |
| F-EDT-464t | SLA timer | rejected |  | It needs a saved task with a real service level row. The game makes no tasks. |  |
| F-EDT-464u | Skeleton Loader | rejected |  | Skeleton Loader Custom does it, because the shape of our cards is known. |  |
| F-EDT-464v | Skeleton Loader Custom | used | High scores | Grey cards while the scores load. The boards show Loader Custom. | P22 |
| F-EDT-464w | Spacer | rejected |  | The gap of the container makes the same space, with no empty element. |  |
| F-EDT-464x | Spreadsheet | rejected |  | The game has no file or cell-editing job, and players must not edit scores. |  |
| F-EDT-464y | Template card | used | Lobby | Runbook and Live Queue choice cards. | P22 |
| F-EDT-465 | Product components: Playbook parts | rejected |  | The full Playbook component already holds these parts: see F-EDT-250. |  |
| F-EDT-465b | Product components: Trigger parts | rejected |  | They edit automation triggers, not a player page. |  |
| F-EDT-465c | Product components: EF error parts | rejected |  | They belong to a separate error product and need its data. |  |
| F-EDT-465d | Product components: Collab chat and Agent chat | rejected |  | They open real chat with real people. |  |
| F-EDT-465e | Product components: Email composer, viewer and quick messages | rejected |  | They can send or show real email. A game must not. |  |
| F-EDT-465f | Product component: Create change | rejected |  | It can create a real change. The game only pretends. |  |
| F-EDT-465g | Product components: Login, MFA setup and Guest OTP | rejected |  | They handle sign-in secrets. The game must not. |  |
| F-EDT-465h | Product component: KPI targets | rejected |  | Needs analytics targets that the game does not have. |  |
| F-EDT-465i | Product component: Process Mining map | rejected |  | Needs a mined process and its product. |  |
| F-EDT-465j | Product component: Catalog Wizard | rejected |  | It works on real catalog records. |  |
| F-EDT-465k | Product component: CAB Meeting | rejected |  | It needs real change meetings. A text event in the game can hold the idea. |  |
| F-EDT-465l | Product components: other product toolbox rows | rejected |  | Analytics center, usage funnel, schedule, share dialog and similar parts need their own product data. |  |
| F-EDT-465m | Component Data Broker rows | rejected |  | They are data rows, not visual parts. Form and Record Watcher are used through their data features. |  |
| M2-369 | Collapse component | used | How to play | Opens a worked example after the answer "No" to "Was this rule clear?". | P22 |
| M2-370 | Message component | used | Lobby | Says that the player has no scores yet. | P22 |
| F-EDT-260 | Add a data resource | used | All pages | Scores, plans, rules and player data. |  |
| F-EDT-261 | Data picker groups | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-262 | Data resource label and ID | used | All pages | Clear ids such as high_scores. | P13 |
| F-EDT-263 | Data resource type badge | rejected |  | The badge is editor only. The type is still written. |  |
| F-EDT-264 | Set an input | used | High scores | Table, query, order and limit for scores. |  |
| F-EDT-265 | When to evaluate: Immediately | used | High scores | Loads the score list when the page opens. |  |
| F-EDT-266 | When to evaluate: Only when invoked | used | Shift | Start run and Save score run only on request. |  |
| F-EDT-267 | Preview of the output | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-268 | Events tab of a data resource | used | High scores | Says when the list has loaded or failed. |  |
| F-EDT-269 | Usage tab of a data resource | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-270 | Refresh from a handler | used | Lobby, High scores, Wallboard | A new result of the shift of the day reads the day again. The Wallboard also reads its lists again. |  |
| F-EDT-271 | Execute from a handler | rejected |  | Each start and each save carries the number of its round, so a script calls them. |  |
| F-EDT-272 | Refresh or execute from a script | used | Shift | The end of a run sends the score for checking. | P7 |
| F-EDT-273 | Delete a data resource | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-274 | Inherited data resources | rejected |  | The board gives Handover all facts as one property. So one change of the save changes the whole page at once. |  |
| F-EDT-275 | Dependencies between resources | rejected |  | No data resource needs another one. A script asks for the second one when the first has come. |  |
| F-EDT-276 | Cache per data resource | rejected |  | The texts of the guide ship with the page, so there is nothing to keep. |  |
| F-EDT-277 | Look up a single record | rejected |  | The look-up of many rows also reads one shift by its id, so all pages read in one way. |  |
| F-EDT-278 | Look up multiple records | used | High scores | Top ten and My shifts. |  |
| F-EDT-279 | Create Record | used | Lobby | "Save as a plan" makes a Shift plan row. Never a score or a run. | P22 |
| F-EDT-280 | Update Record | used | Lobby | "Mark ready" on the player's own plan. Never a score or a run. | P22 |
| F-EDT-281 | Delete Record | used | Lobby | Deletes the player's own draft plan. Never a score or a run. | P22 |
| F-EDT-282 | Update or delete multiple records | used | Shift desk | Retire all played plans; delete my drafts. Both ask first. | P16 |
| F-EDT-283 | Aggregation query | used | High scores | Number of runs and average score. |  |
| F-EDT-284 | GlideRecord Query | rejected |  | The collection query on Shift desk reads the last ten shifts. A query for one row has no job there. |  |
| F-EDT-285 | GlideRecord Collection Query | used | Shift desk | The last ten shifts of all players. | P16 |
| F-EDT-286 | Glide Form | rejected |  | The stock Form controller reads the record. This resource would do the same job a second time. |  |
| F-EDT-287 | Glide Form operations | rejected |  | The page has no Glide Form resource. The Form controller loads and saves. |  |
| F-EDT-288 | Record Watcher | used | High scores | A new high score shows on an open High scores page. | P22 |
| F-EDT-289 | EVAM data resource | used | High scores | Feeds the score cards. |  |
| F-EDT-290 | Fetch EVAM metadata, Fetch EVAM data, Bind data to component properties | rejected |  | These steps belong to stock card definitions. Our composite reads the rows and puts the best fit first. |  |
| F-EDT-291 | Multi-table data | used | Shift desk | Plans and scores in one feed. | P16 |
| F-EDT-292 | List Navigation Information | rejected |  | The record page came from the stock record page, which does not have it. The list stays open in its own tab. |  |
| F-EDT-293 | Chrome State For App Shell UI | rejected |  | The pages fit themselves with style rules, so they need no word from the shell. |  |
| F-EDT-294 | Now Assist skill | rejected |  | Needs an AI licence and a skill, and would send play data to it. The game works without it. |  |
| F-EDT-295 | Data visualization data resource | rejected |  | Each chart brings its own data settings. |  |
| F-EDT-466 | Look Up User | rejected |  | The Contact card reads the player by itself. |  |
| F-EDT-467 | Look Up User Preferences | used | Lobby | Remembers the sound, the steps in words, the look of a lit square, and which rules the player knows. On the board also the switch against motion. | P22 |
| F-EDT-468 | Look Up Properties | rejected |  | The game has no season name in a property. An open season is a page variant. |  |
| F-EDT-468b | Look Up Scope | used | Shift desk | Tells a lead if the application picker is on Ops Floor. It does not give the version, so the page has that as text. | P16 |
| F-EDT-468c | Look Up Table Extensions | rejected |  | The game tables have no child tables, so the result is empty of use. |  |
| F-EDT-468d | Look Up Regex | rejected |  | It reads field check patterns. The game has no text field that needs one. |  |
| F-EDT-469 | Now DateTime | rejected |  | The filter language has its own words for today and this week, and the server knows the time zone. |  |
| F-EDT-469b | DateConverter | rejected |  | The filter language takes the days as the player picked them. |  |
| F-EDT-470 | Data Driven Items | rejected |  | The mode and the pace have texts of their own, longer than the labels of the choice list. |  |
| F-EDT-470b | Data Driven Tabs Transform | rejected |  | The game has two fixed modes, and two buttons show them. |  |
| F-EDT-471 | Search EVAM Data Resource | rejected |  | The stock search part finds the hits by itself, from the search set-up of the page. |  |
| F-EDT-472 | Agent Assist Search Prefetch | rejected |  | Made only for Agent assist on a support record. |  |
| F-EDT-473 | Table route map, Build route map | rejected |  | All score rows open one record route, which is known. |  |
| F-EDT-474 | Proxy broker: Service Catalog Glide Form | rejected |  | It is for real catalog orders. |  |
| F-EDT-474b | Proxy broker: Client Information | rejected |  | The boards fit a small screen, so nobody must be told that a screen is too small. |  |
| F-EDT-474c | Proxy broker: AMB Watcher | used | Wallboard | Hears that a score was added. | P16 |
| F-EDT-475 | Knowledge brokers of the knowledge page | rejected |  | They belong to the knowledge product and some write real comments. |  |
| DATA-LIST-1 | List template resource: dynamic_routing_list | used | Debrief | Sends a list click to the right page. | P16 |
| DATA-LIST-2 | List template resource: getListPreferences | used | Debrief | Remembers the player's columns. | P16 |
| DATA-LIST-3 | List template resource: setListPreference | used | Debrief | Saves the player's columns for this list. | P16 |
| DATA-LIST-4 | List template resource: resolve_route_parent_tables | rejected |  | The game tables have no parent tables to resolve. |  |
| F-EDT-296 | Create a Transform | used | Lobby, Shift | Start run, Save score and My numbers. | P8 |
| F-EDT-297 | ACL for a broker | used | Shift | Only players can start a run or save a score. |  |
| F-EDT-298 | Create a GraphQL broker | used | Debrief | Two shifts with player and plan in one call. If it fails, the page reads them with a stock resource. | P16 |
| F-EDT-299 | Create a REST broker | used | Lobby, High scores | `my_numbers` calls our own REST route on the same instance. No credential is stored. | P16 |
| F-EDT-300 | Create a Composite | used | Lobby | `plan_cards`: reads the plans and puts them in order, in one data resource. If it fails, the page reads the plans with a stock resource. | P16 |
| F-EDT-300b | Create a Scriptlet | used | Lobby | `plan_filter`: puts the plans that fit the chosen mode and pace first. |  |
| F-EDT-300c | Create a Controller | used | Debrief | The lesson controller. | P17 |
| F-EDT-301 | Mutates server data and Private | used | Shift | Start run and Save score are marked as writes. | P8 |
| F-EDT-302 | Add a client state parameter | used | Shift | One game value for the clock, and small ones for the save and the settings. |  |
| F-EDT-303 | Type String | used | High scores | The name of the chosen score list. |  |
| F-EDT-304 | Type Number | used | High scores | The page number of the score cards. | P22 |
| F-EDT-305 | Type Boolean | used | Lobby | "Rules open" and "Skip the practice notice". |  |
| F-EDT-306 | Type JSON | used | Shift | The game value: run, view, round and timer. |  |
| F-EDT-307 | No type | rejected |  | A clear type prevents errors and every game value has one. |  |
| F-EDT-308 | Bound initial value | rejected |  | The first value is read once, but the shell keeps the page alive. So a script reads the address each time and checks it. |  |
| F-EDT-309 | Label stays at the default | rejected |  | Editor effect only. Source writes good labels. |  |
| F-EDT-310 | Create a parameter inside a handler | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-311 | Read the parameter | used | Shift | Reads the save state. The clock uses only the value inside the update function. |  |
| F-EDT-312 | Write the parameter from a script | used | Shift | The game include writes the next board in one step. |  |
| F-EDT-313 | State persistence | used | High scores | Keeps the score filter in the address. |  |
| F-EDT-314 | Add a client script | used | Shift | The scripts of section 9: start, press, key, pause and end. |  |
| F-EDT-315 | Default script body | rejected |  | Editor starter text only. The game writes the full body. |  |
| F-EDT-316 | Async script | used | Shift desk, Theme check | Waits for the translated words of a notice. |  |
| F-EDT-317 | Script reads the event | used | Shift | Read the pressed square, key or server answer. |  |
| F-EDT-318 | Script reads context | used | Shift | Read mode, pace and player. | P1 |
| F-EDT-319 | Script emits an event | used | Shift | Tells the page that a run ended. |  |
| F-EDT-320 | Script uses helpers | used | Shift | Timer, focus, windows and links. | P1 |
| F-EDT-321 | Translated text in a script | used | Shift desk, High scores, Theme check | The notices of Shift desk, the line about the first place, and the words about a color. | P1 |
| F-EDT-322 | Add a script include to a script | used | Shift | Use the engine in each game script. |  |
| F-EDT-323 | Create a client script include | used | Shift | Rules, texts, drawing and clock in four includes. |  |
| F-EDT-324 | Use a script as a handler | used | Shift | Press a square or Start. |  |
| F-EDT-325 | Script for a preset | used | Debrief | The script of the lesson preset. | P17 |
| F-EDT-326 | Script debugging | rejected |  | Maker tool only. Ship no debug lines. |  |
| F-EDT-327 | Script editor tools | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-328 | AI summary of a client script | rejected |  | Editor help only. It needs an AI licence. |  |
| F-EDT-329 | Add an event mapping on a component | used | Shift | Button, card, tab, input and toggle actions. |  |
| F-EDT-330 | Only mapped events are listed | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-331 | Several handlers on one event | used | Shift | Page ready loads Briefing, and then a script reads the settings. |  |
| F-EDT-332 | Add handler picker | rejected |  | Editor picker only. The handlers have their own rows. |  |
| F-EDT-485 | Handler configuration panels | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-333 | Delete a mapping or a handler | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-334 | Handler payload: static | used | Shift | Page ready loads Briefing with the mode of the board. |  |
| F-EDT-335 | Handler payload: bound | used | High scores | The pressed button decides between cards and a list. |  |
| F-EDT-336 | Handler payload: script | used | High scores | "Play this board" sends the mode and the pace of the filters, and the moment of the press. |  |
| F-EDT-337 | Conditional handler | used | Shift | The rules load into the Paused window only when that window opens. |  |
| F-EDT-338 | Event mapping on a declarative action | used | Score sheet | "Play this mode" in the action bar. | P14 |
| F-EDT-339 | Read-only mappings of a preset | rejected |  | Editor view only. The preset still brings the mapping. |  |
| F-EDT-340 | AI event configuration | rejected |  | Editor help only and it needs an AI licence. |  |
| F-EDT-341 | Update client state parameter | used | High scores | Sets cards or a list, and the words to find. |  |
| F-EDT-342 | Update client state parameter with a script | rejected |  | A script that changes a filter changes more than one value at once. So it is a page script and not the payload of one update. |  |
| F-EDT-343 | Execute client script | used | Shift | Send each press to the engine. |  |
| F-EDT-344 | Data resource operation | used | Lobby, High scores, Wallboard | Refresh, after a message of the Record Watcher. |  |
| F-EDT-345 | Open page or URL | used | Lobby | Go to the shift, High scores or How to play. |  |
| F-EDT-346 | Link to destination: payload | used | Shift | The page "No such shift" opens a board with a mode and a pace. |  |
| F-EDT-347 | Link to destination: script | used | High scores | "Play this board" opens the board of the filters, or the Lobby when the list shows both modes. |  |
| F-EDT-348 | Link to destination: new tab and sub-navigation | rejected |  | The links on Shift desk open a new tab by their own setting. A player needs no second tab of the game. |  |
| F-EDT-349 | Open or close modal dialog | used | Shift | Opens and closes the Paused window. |  |
| F-EDT-350 | Add alert notifications | used | Shift | Score saved, or save failed with a next step. |  |
| F-EDT-351 | Remove alert notification, Clear alert notification | used | Shift | Clear old messages when a new run starts. |  |
| F-EDT-352 | Set loading state | rejected |  | It locks the whole page, and then nobody can press Stop waiting. The wait sign stands in the place of the board. |  |
| F-EDT-353 | Open popover | used | How to play | Explain one ITSM word. |  |
| F-EDT-354 | Viewport load requested | used | Shift | Loads Handover beside the board. |  |
| F-EDT-355 | Add parameters to URL | rejected |  | The route of High scores already has the mode and the pace in its address. |  |
| F-EDT-356 | Screen status changed to dirty | used | Shift | Warn before leaving a run that is still active. |  |
| F-EDT-357 | Set focus on, Focus parent page | used | Shift | Focus the key pad after Start and return focus after a window. |  |
| F-EDT-358 | Breadcrumb URL changed | rejected |  | The builder did not offer it on the tested page. |  |
| F-EDT-359 | Add event tracking | rejected |  | The saved scores give all numbers that the game needs. Counting more of what a person does has no use for the player. |  |
| F-EDT-360 | User preference updated | rejected |  | The builder did not offer it. A preference data resource can save settings. |  |
| F-EDT-361 | Call a handled event of the page | used | Shift | The clock include says "run over" and "paused" to the page. |  |
| F-EDT-362 | Dispatch a page event to the parent | used | Handover | Handover tells the board that Play again or another button was pressed. |  |
| F-EDT-363 | Controller operation | used | Record | Loads the score sheet again. | P14 |
| F-EDT-364 | Apply PAR filters | rejected |  | The charts take their filter from the state of the page, so one choice changes them all. |  |
| F-EDT-476 | Open, Update, Minimize, Close and Dirty modeless dialog | used | Debrief | Opens the lesson in the small window. The buttons of the window itself shrink and close it. | P10 |
| F-EDT-477 | Inside a dialog: Close dialog, Set dirty state, Set heading | rejected |  | The window holds a lesson to read. Nothing in it needs a save, and its title does not change. |  |
| F-EDT-478 | Measure interaction time | rejected |  | The result goes to a platform log that no player sees. The speed probe uses it once. |  |
| F-EDT-479 | Page title update requested | rejected |  | The scripts name each tab with `helpers.screen.updateStatus`, which works. A second writer of the same title would only disagree with it. |  |
| F-EDT-479b | Open Utility Menu | rejected |  | It opens the menu of the shell header. A game item there would show for every user. |  |
| F-EDT-479c | Add History Entry | rejected |  | The score has its own list and its own record page. |  |
| F-EDT-479d | Viewport selected | rejected |  | The guide opens at the topic of its address. |  |
| F-EDT-479e | Screen Close Confirmed | rejected |  | The shell asks before it closes a tab with an open run. A run that is not finished leaves nothing to clean up. |  |
| F-EDT-480 | Open the call dialer | rejected |  | It needs a phone product and could start a real call. |  |
| HANDLER-1 | ARIA live update handler | used | Shift | Speaks the next step, a miss or a major incident. |  |
| HANDLER-2 | UI interaction handler | rejected |  | One test of this page handler saw nothing on screen, and the prompt forbids it (EVT-022). The list button of F-WSP-190 starts our interaction instead. |  |
| HANDLER-3 | Refresh Polaris menu handler | rejected |  | The game does not change the shell menu, so it has nothing to refresh. |  |
| HANDLER-4 | Content Items Selected handler | used | Debrief, Shift desk | Comes with the stock form: it tells the shell which record is open. | P21 |
| F-EDT-365 | Page event mappings | used | Shift | Set-up, server answers and page events. |  |
| F-EDT-366 | Page ready | used | Shift | Reads the settings, draws the empty board and sets focus. |  |
| F-EDT-367 | Page property changed | used | Shift | Clears the board when the mode in the address changes. | P1 |
| F-EDT-368 | Viewport route initialization | rejected |  | Page ready asks for Briefing, and the viewport loads it. The event for a finished load does the rest. |  |
| F-EDT-369 | Page notification record link clicked | used | Shift | The message "Score saved" links to the score sheet. | P10 |
| F-EDT-370 | Page handler on a page-level event | used | Shift | The event for a pause hides the board and opens the window. | P1 |
| F-EDT-481 | Page event: loading status changed | rejected |  | The wait sign is bound to the state of the run, so it cannot stay on by mistake. |  |
| F-EDT-481b | Page event: notifications updated | rejected |  | A handler that adds a message would fire itself again. No job is worth that loop. |  |
| F-EDT-481c | Page event: notification action clicked | used | Shift | "Save again" on the message that a save failed. | P10 |
| F-EDT-481d | Page event: loader action clicked | rejected |  | Stop waiting is a button of the page itself, beside its wait sign. |  |
| F-EDT-481e | Page event: modal content loaded | rejected |  | The window itself moves the focus into its content when it opens. |  |
| F-EDT-481f | Page event: viewport load completed | used | Shift | Moves focus to the score heading when Handover has loaded. |  |
| F-EDT-481g | Page event: page error occurred | rejected |  | The two game controllers catch their own faults, stop the clock and show one safe message. |  |
| F-EDT-481h | Page event: popover error occurred | rejected |  | The guide shows the same words in the page when no popover opens. |  |
| F-EDT-481i | Page event: page focused | rejected |  | The Shift page watches its own active property, which also tells when the tab changes. |  |
| F-EDT-371 | Condition on a page handler | used | Shift | The rules load only when the event says that the window opens. | P1 |
| F-EDT-372 | Add a handled event | used | Shift | Paused, run over, say and fault. |  |
| F-EDT-373 | Payload fields of an event | used | Shift | The round, a text, and whether it is urgent. | P1 |
| F-EDT-374 | Handlers of a handled event | used | Shift | Run over sends the score and loads Handover. |  |
| F-EDT-375 | Call the handled event from outside | used | Briefing | Briefing asks the board to start. | P11 |
| F-EDT-376 | Add a dispatched event | used | Handover | Handover sends "Play again" to the board. |  |
| F-EDT-377 | Variant event mappings | used | All pages | Pass page links to the shell. |  |
| F-EDT-378 | Page properties from URL parameters | used | Shift | Mode, pace and plan. |  |
| F-EDT-379 | Add a page property by hand | used | Handover | The facts of the run, on Handover. | P11 |
| F-EDT-380 | Type of a page property | used | Handover | Text for the mode, JSON for the facts. | P11 |
| F-EDT-381 | Read a page property | used | Shift | Choose the rules for the mode in the URL. |  |
| F-EDT-382 | Input parameters of an embedded page | used | Lobby | The Top three page is placed on the lobby with a mode as input. | P12 |
| F-EDT-383 | Root element configuration | used | Score sheet, Shift plan | The record page fills its tab with no space around it. | P13 |
| F-EDT-384 | Required system properties | rejected |  | No page reads a setting of the instance. The season is a constant in the source. |  |
| F-EDT-385 | Add a data controller | used | Record | Form controller for one score. |  |
| F-EDT-386 | Controller inputs | used | Record | Score table and score id. |  |
| F-EDT-387 | Controller inputs from the experience | rejected |  | The pages name the action set by its row, so they show the same buttons in any experience. |  |
| F-EDT-388 | Form controller preset | used | Record | Fills the form and the title of a score. |  |
| F-EDT-389 | Is mapped to app Shell | used | Score sheet | The tab shows the number of the score. | P14 |
| F-EDT-390 | Action layout | rejected |  | The platform finds the layout by the table of the record. So the page names none. |  |
| F-EDT-391 | Other form controller switches | used | Record | Turn off form parts not needed on a read-only score. |  |
| F-EDT-392 | Events of a controller | used | Record | Shows "Score not found" when the record cannot load. | P14 |
| F-EDT-393 | Read controller output | used | Record | Show score fields in the header. |  |
| F-EDT-394 | List controller | used | Debrief | Runs the list of shifts. | P16 |
| F-EDT-395 | UI controller of a page template | rejected |  | A maker cannot add it by hand to a new page. |  |
| F-EDT-396 | Controller rules | rejected |  | These are limits, not a feature that can be placed. |  |
| F-EDT-397 | Inherited controller in a sub page | rejected |  | The page of the rules takes the mode as a parameter. So one page serves the pause and the score sheet. |  |
| F-EDT-398 | Controller dependency map of an extension point | rejected |  | Mode and record come as parameters. The guide says the same to everybody, so it needs no controller of its host page. |  |
| F-EDT-399 | Custom controller | used | Debrief | The lesson controller. The game clock never uses it. | P17 |
| F-EDT-482 | Other controllers in the picker | rejected |  | No other controller was found that fits our tables. The rest belong to other products. |  |
| F-EDT-400 | Translatable property text | used | All pages | All fixed text on all pages. |  |
| F-EDT-401 | Translatable tab label | used | High scores | High scores, My shifts and Stats. |  |
| F-EDT-402 | Translation in a formula | rejected |  | A formula joins texts that are translatable already. |  |
| F-EDT-403 | Translation in a script | used | Shift desk, Theme check | The texts of the notices and of the contrast. | P1 |
| F-EDT-404 | Where the translated strings live | used | All pages | The keys stand on the pages and on the scripts that translate. The words inside the game are only in English (section 13). |  |
| F-EDT-405 | Save with the keyboard | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-406 | Undo and redo with the keyboard | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-407 | Duplicate with the keyboard | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-408 | Shortcut records of the editor | rejected |  | They belong to the editor. A new global row would affect every user. |  |
| F-EDT-409 | Shortcut list | rejected |  | Editor help only. The game shows its own keys. |  |
| F-EDT-410 | Keyboard shortcuts of a page | used | Shift | Alt+P pauses, Alt+1 closes the change, Alt+2 adds a step. Never a square. | P18 |
| F-EDT-411 | Code view of the page | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-412 | Code view of a layout | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-413 | Code view of styles | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-414 | Code view of a property | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-415 | Component Builder | rejected |  | It makes a custom component. The game must use stock components. |  |
| F-EDT-416 | Page collection test values | rejected |  | It is a part of the editor. It leaves nothing on a page that a player opens. |  |
| F-EDT-417 | Guided tours of the editor | rejected |  | It teaches the editor, not the game. The Carousel teaches players. |  |
| F-EDT-419 | Visualization drill-down | used | High scores | Press a mode bar to see its shifts. | P22 |
| F-EDT-420 | Hidden filter that follows the record | rejected |  | The Logbook and High scores have the charts and lists by mode. The score sheet stays short. |  |
| F-EDT-421 | External REST call in a Transform | rejected |  | No outside service is needed, and play data should stay on the instance. |  |
| F-EDT-422 | Input that filters data | used | High scores | Finds one shift by its number. | P22 |
| F-EDT-423 | Card grid with pagination | used | High scores | Pages of score cards. | P22 |
| F-EDT-432 | Overview tile: click sets state and content follows | used | High scores | Press Shifts, Best or Average to change the list below. | P22 |
| F-EDT-433 | List menu drives the list through a data resource | used | Debrief | The menu at the left picks the list. | P16 |
| F-EDT-434 | Row click opens the record page | used | High scores | Press a score row to see its detail. |  |
| F-EDT-424 | Dismiss a Builder Assistant issue | rejected |  | Fix the issue. Do not hide it with a dismiss record. |  |
| F-EDT-425 | First save of a new page | rejected |  | Editor event only. The page comes from source. |  |
| 17b.22-1 | Page record field: interactions | rejected |  | No known value or editor step. |  |
| 17b.22-2 | Page record field: output_prop_mapping | rejected |  | No known value or editor step. |  |
| 17b.22-3 | Page record field: da_relay_models | rejected |  | No known value. Actions can use normal events. |  |
| 17b.22-4 | Page record fields: component_dependencies and macroponent_dependencies | rejected |  | The runtime works without them. |  |
| 17b.22-5 | Page record field: interfaces | rejected |  | No known value or player effect. |  |
| 17b.22-6 | Page record field: associated_types | rejected |  | It would offer our page as a template to every maker on the instance. |  |

### Workspaces, lists, records, actions, dashboards, themes

| Id | Feature | Result | Where | Its job, or why not | Probe |
|---|---|---|---|---|---|
| F-WSP-001 | Create a workspace in UI Builder | rejected |  | The experience exists already, and a second one cannot take the same path. |  |
| F-WSP-002 | Route ACL name by scope | used | Shell | Only the player role opens the game. |  |
| F-WSP-003 | Experience URL by scope | used | Shell | The game address ends in /ops-floor/. |  |
| F-WSP-004 | Default chrome properties | used | Shell | Header and footer settings of the shell. |  |
| F-WSP-005 | Create an experience by records | used | Wallboard | The Wallboard, on the Portal App Shell. |  |
| F-WSP-006 | Workspace from App Engine Studio | rejected |  | A wizard with unknown records. The pages come from our source. |  |
| F-WSP-007 | Lists made by the wizard | rejected |  | Wizard output. We write our own lists. |  |
| F-WSP-008 | Edit in Workspace Builder | rejected |  | An edit tool with unknown records. The next install would overwrite the edits. |  |
| F-WSP-009 | Tabbed or breadcrumb navigation | rejected |  | Ws_navigation_mode changed nothing on this shell. Tabs stay. |  |
| F-WSP-010 | Workspace from Fluent code | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-011 | Experience from an AI prompt | rejected |  | It would make an unrelated experience with unknown records. |  |
| F-WSP-012 | Minimum hand-built workspace | rejected |  | The experience exists already. We add rows to it. |  |
| F-WSP-013 | Workspaces menu entry | used | Shell | Players find Ops Floor in the Workspaces menu. |  |
| F-WSP-014 | Order of the Workspaces menu | rejected |  | The property sorts the menu for every user. |  |
| F-WSP-015 | Landing path | used | Shell | Opens the Lobby. |  |
| F-WSP-016 | Experience roles | used | Shell | The player role opens the game. |  |
| F-WSP-017 | Experience settings view | rejected |  | An editor screen. It adds nothing for a player. |  |
| F-WSP-018 | Edit a page from the running workspace | rejected |  | An admin shortcut with no record. |  |
| F-WSP-019 | Legacy workspace from Guided App Creator | rejected |  | Old Agent Workspace model, not UI Builder. |  |
| F-WSP-020 | Migrate Agent Workspace changes | rejected |  | There is no old workspace to move. |  |
| F-WSP-021 | Side navigation item | used | Shell | Icons: Play, High scores, Logbook, Debrief, Ops review, How to play. The entry of Shift desk is hidden and gives its tab a word and an icon. |  |
| F-WSP-022 | Side navigation limit of seven | used | Shell | Seven entries at most. Shift desk has `show` false. | P21 |
| F-WSP-023 | Side navigation group, order, badge, presence | used | Shell | How to play sits at the bottom, and each icon has its order. No icon has a badge. |  |
| F-WSP-024 | Edit chrome_toolbar by hand | used | Shell | Replaces the two default icons with ours. |  |
| F-WSP-025 | chrome_toolbar type json | used | Shell | Makes the icons show. |  |
| F-WSP-026 | Workspace tabs | used | Shell | Each shift record opens in its own tab. |  |
| F-WSP-027 | Plus menu for a new record | used | Shell | New Runbook shift, New Live Queue shift, New shift plan. |  |
| F-WSP-028 | Tab limits | used | Shell | Holds open tabs at 10, sub-tabs at 30. | P21 |
| F-WSP-029 | Sub-tabs | used | Shell | A related shift opens below the shift you read. | P21 |
| F-WSP-030 | Move tabs | used | Shell | Players order their open shifts. |  |
| F-WSP-031 | Unsaved change marks | used | Shell | A dot warns that a shift plan is not saved. | P21 |
| F-WSP-032 | Tab hover details | used | Shell | Shows the shift number when the mouse is over a tab. | P21 |
| F-WSP-033 | Header switches | used | Shell | Search and bell in the game; a header menu on the Wallboard. |  |
| F-WSP-034 | Footer | used | Wallboard | The footer says "For fun only". |  |
| F-WSP-035 | Main area cache (chrome_main) | used | Shell | Keeps a paused run alive while the player reads another page. | P5 |
| F-WSP-036 | Shell user preferences | rejected |  | The lists keep the stock choices for wrap and rows. The game adds no setting to load. |  |
| F-WSP-037 | Utilities settings | rejected |  | UI Builder 30.1.12 has no such section. The same keys are in chrome_header. |  |
| F-WSP-038 | Alert behaviour | used | Shell | "Score saved" goes away by itself. Errors stay. |  |
| F-WSP-039 | Other shell page properties | rejected |  | The board fits below the header, so the header can stay. |  |
| F-WSP-040 | Banner announcement | rejected |  | The banner shows on every page of the shell, not only in the game. |  |
| F-WSP-041 | AnnouncementsConfig property | rejected |  | A notice in the Lobby is a Message part, and an open season is a page variant. |  |
| F-WSP-042 | Banner real-time updates | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-043 | Workspace display preferences | used | Shell | Players wrap long list text. | P21 |
| F-WSP-044 | Keyboard shortcut list | used | Shift | The help list of the shell shows our command keys. | P18 |
| F-WSP-045 | Guided tour on a workspace page | rejected |  | The records of a tour are unknown, so it cannot come from source. The Carousel on How to play does the job. |  |
| F-WSP-046 | Auto reflow off | used | Shift | Keeps the board at four by three. | P13 |
| F-WSP-047 | Portal header, menu and footer | used | Wallboard | Wallboard header with links to both score lists. |  |
| F-WSP-048 | Feature routes | used | Shell | Links to records and lists stay in the game, also from a notification. | P21 |
| F-WSP-049 | Dynamic routes | rejected |  | The search page has a script that opens the record route with the table and the row. |  |
| F-WSP-421 | Rows of the first side navigation save | rejected |  | Describes what the builder writes. Our install writes the rows itself. |  |
| F-WSP-422 | Suffix and unique name | used | Shell | Clean names on the added properties. |  |
| F-WSP-423 | Translations of a page property | used | Shell | Menu labels can be translated. |  |
| F-WSP-424 | Auto reflow engine and rules | rejected |  | Shared rows that act on every page of the instance. |  |
| F-WSP-050 | Home page that shows dashboards | used | Ops review | Ops review page at /home. |  |
| F-WSP-051 | Dashboard visibility | used | Ops review | The game shows only its own dashboards. |  |
| F-WSP-052 | Dashboard as landing variant | used | Ops review | Leads land on the tab All play of the dashboard. | P9 |
| F-WSP-053 | Landing page by role | used | Lobby | Leads get a lobby with today's numbers. |  |
| F-WSP-054 | Dashboard component on a page | used | Shift desk | One small dashboard tab on the page. | P15 |
| F-WSP-055 | Dashboard rows (inline editor) | used | Ops review | Tabs All play, Runbook, Live Queue and Problems. |  |
| F-WSP-056 | Technical dashboard | rejected |  | Its page is stored in a shared experience, not in the game. |  |
| F-WSP-057 | Convert a dashboard to a page | rejected |  | One-way editor action with unknown records. |  |
| F-WSP-058 | Dashboard filter | used | Ops review | Filter all charts by mode and pace. | P15 |
| F-WSP-059 | Dashboard sharing | used | Ops review | Players may view the dashboards. | P9 |
| F-WSP-060 | Platform Analytics pages | rejected |  | It needs analytics indicators and a daily collection job on the instance. |  |
| F-WSP-061 | Simple list page for drill-down | used | Simple list | A chart click lists the shifts behind it. |  |
| F-WSP-062 | Dashboard tab refresh time | rejected |  | Instance property. It acts on every dashboard. |  |
| F-WSP-063 | Dashboard migration | rejected |  | There is no classic dashboard to move. |  |
| F-WSP-064 | Service Operations admin center | rejected |  | It changes another workspace. |  |
| F-WSP-425 | Share list of a user-made dashboard route | rejected |  | The rows do nothing on a normal page route. |  |
| F-WSP-065 | List page | used | Logbook | Logbook of finished shifts. |  |
| F-WSP-066 | List menu configuration | used | Logbook | Left menu of the Logbook. |  |
| F-WSP-067 | Default list menu | rejected |  | It is shared and lists other tables. The prompt forbids pointing at it. |  |
| F-WSP-068 | List category | used | Logbook | My shifts, High scores, Runbook, Live Queue, Shift plans. |  |
| F-WSP-069 | List | used | Logbook | Best standard, best relaxed, latest shifts, plans. |  |
| F-WSP-070 | List columns or view | used | Logbook | Runbook lists show longest runbook; Live Queue lists show hours. | P14 |
| F-WSP-071 | Fixed query | used | Logbook | My shifts always shows only my shifts. | P14 |
| F-WSP-072 | Group by column | used | Logbook | Latest shifts, grouped by end reason. | P14 |
| F-WSP-073 | List audience | used | Logbook | Players see score lists. Only leads see the list of all plans. |  |
| F-WSP-074 | Hide switches | used | Logbook | The best-score lists have no check boxes and no count. | P14 |
| F-WSP-075 | Hide list and row actions | used | Logbook | No buttons on the best-score lists. | P14 |
| F-WSP-076 | Inline edit and quick edit off | used | Logbook | Scores cannot look editable. | P14 |
| F-WSP-077 | Infinite scroll | used | Logbook | My shifts scrolls without pages. | P14 |
| F-WSP-078 | Related lists in a row | rejected |  | The record page of a plan has the list of its shifts, with room for its columns. |  |
| F-WSP-079 | Column calculations | used | Logbook | Average and best score at the foot of a list. | P14 |
| F-WSP-080 | Filter overview | rejected |  | The name of each list says its mode and its pace. |  |
| F-WSP-081 | Live updates on lists | rejected |  | Needs an instance-wide property to be turned on. |  |
| F-WSP-082 | Word wrap and text length | used | Logbook | Long names wrap in the plan lists. | P14 |
| F-WSP-083 | Highlight content | used | Logbook | Marks the word DNS in the plan lists. | P14 |
| F-WSP-084 | List attributes | rejected |  | The format of the string is unknown. |  |
| F-WSP-085 | Highlighted values | used | Logbook | End reason in colour: shift complete green, budget spent red. | P14 |
| F-WSP-086 | Highlighted values off for one list | used | Logbook | Plain best-score lists. | P14 |
| F-WSP-087 | List menu on the List controller | used | Debrief | Feeds the menu at the left. | P16 |
| F-WSP-088 | List menu component | used | Debrief | Shift picker on the left of the Debrief page. | P16 |
| F-WSP-089 | List that follows the menu | used | Debrief | The Debrief list changes with the picked menu entry. | P16 |
| F-WSP-090 | My lists | used | Logbook | Players save lists such as my relaxed shifts. |  |
| F-WSP-091 | Share a My list | used | Logbook | Send a list of shifts to another player. | P14 |
| F-WSP-092 | Shared list clean-up | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-093 | Save-as and sharing off | used | Logbook | Turned off on the list for leads. | P14 |
| F-WSP-094 | Runtime list tools | used | Logbook | Sort, personalize and export shifts. | P14 |
| F-WSP-095 | Header search and right-click filters | used | Logbook | Show only shifts of one player. |  |
| F-WSP-096 | Pin columns, gallery view | rejected |  | The column menu here has only Group by and Filter. |  |
| F-WSP-097 | Back to group view | used | Logbook | Return from one end reason to all groups. | P14 |
| F-WSP-098 | Record count limit | used | Debrief | Debrief list stops at 50 shifts. |  |
| F-WSP-099 | Module that opens a UX list | used | Shell | A link to My shifts in the All menu. | P21 |
| F-WSP-100 | Legacy list and category | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-426 | Fuzzy record count | rejected |  | The stock list pages still showed exact counts. |  |
| F-WSP-101 | Record route | used | Record | Opens a finished shift or a plan. |  |
| F-WSP-102 | Form controller | used | Record | Loads the shift record and saves a plan. |  |
| F-WSP-103 | Form fields from a view | used | Record | A shift form in game order: result, score, facts. |  |
| F-WSP-104 | Two-column form | used | Record | Result on the left, facts on the right. | P14 |
| F-WSP-105 | Default view of the experience | used | Record | All forms use the ops_floor view. |  |
| F-WSP-106 | Form layout from the workspace | rejected |  | An admin edit tool. Layout comes from source. |  |
| F-WSP-107 | Related lists as tabs | used | Record | Other shifts by this player; shifts played from this plan. | P14 |
| F-WSP-108 | Tab order and first tab | rejected |  | Details stands first by itself, and the page sets the order of the other tabs. |  |
| F-WSP-109 | Form header | used | Record | Shift number as the title of the record. |  |
| F-WSP-110 | Header secondary fields | used | Record | Score, mode, pace and end reason under the title. | P14 |
| F-WSP-111 | Header options | used | Record | Shows tags on a score sheet and hides the view switcher. | P14 |
| F-WSP-112 | Place of secondary values | used | Score sheet | Puts the facts in the side panel. | P14 |
| F-WSP-113 | Ribbon | used | Score sheet | One card above the form: the player of this shift. | P14 |
| F-WSP-114 | Ribbon component options | used | Score sheet | `primary_user` names the field `player`. | P14 |
| F-WSP-115 | Ribbon place and user switch | used | Score sheet | The ribbon sits in the header and always shows. Its cards stand in columns, as high as their text, and the platform has a fold switch only for a row of cards. | P14 |
| F-WSP-116 | Side panel tab by declarative action | used | Shift plan | The stock Attachments and Templates tabs are such actions, with stock components. | P14 |
| F-WSP-117 | Side panel tab from a page collection | used | Score sheet | The Rules tab shows a page of the collection Ops Floor help. | P14 |
| F-WSP-118 | Custom record tab by records | used | Score sheet | A Lesson tab: what went wrong and why. | P14 |
| F-WSP-119 | Replace a shipped sidebar tab | rejected |  | It changes the side panel of another workspace. |  |
| F-WSP-120 | Hide a sidebar tab | rejected |  | Scores and plans have a record page each, so each page has only its own tabs. |  |
| F-WSP-121 | Attachments panel | used | Shift plan | Add a picture to a shift plan. | P14 |
| F-WSP-122 | Templates panel | used | Shift plan | Ready plans: Monday morning, Patch night. | P14 |
| F-WSP-123 | Agent Assist panel | rejected |  | It needs a search setup row and knowledge articles that the game does not have. |  |
| F-WSP-124 | Related item tab | rejected |  | The Prepare tab is a fixed tab of our own page, so it needs no row for it. |  |
| F-WSP-125 | Playbook tab | used | Shift plan | "Prepare a shift": read, choose mode and pace, write a note, choose practice, make ready. | P23 |
| F-WSP-126 | Playbook component on a page | used | Shift desk | A lead sees how far the picked plan is. | P23 |
| F-WSP-127 | Playbook experience settings | used | Shift plan | Our own playbook experience: few fields on a card, state shown, the first open card unfolded. | P23 |
| F-WSP-128 | Playbook card override | rejected |  | The setting that unfolds the first open card does this for each card. |  |
| F-WSP-129 | Playbook card buttons | rejected |  | A button of our own on a card needs its own action row and handler for one link. The stock buttons Mark complete and Skip stay. |  |
| F-WSP-130 | Activity stream on the form | used | Shift plan | Shift handover notes on a plan. | P14 |
| F-WSP-131 | Activity stream components | used | Shift plan | Shows and takes the handover notes. | P14 |
| F-WSP-132 | Activity stream tags | rejected |  | The sources show one empty sample, so the value cannot be written. |  |
| F-WSP-133 | Activity stream filters | used | Shift plan | Show only handover notes. | P14 |
| F-WSP-134 | Email composer | rejected |  | A game must not send mail, and the set-up is shared by all workspaces. |  |
| F-WSP-135 | Formatter as a component | rejected |  | Our own formatter would need a custom component. The activity formatter is F-WSP-130. |  |
| F-WSP-136 | Record Tabs with a Glide Form resource | used | Shift desk | Edit a ready plan on the page. | P14 |
| F-WSP-137 | Custom modal on a record page | used | Shift plan | Asks before a plan gets a new seed. | P14 |
| F-WSP-138 | Presence on forms | used | Record | Shows who else reads this shift. | P14 |
| F-WSP-139 | Field configuration from the form | rejected |  | A role that lets users change form set-up in all workspaces. |  |
| F-WSP-140 | Editable tables in the Default view | rejected |  | One shared property. Our own view avoids the need. |  |
| F-WSP-141 | Sidebar discussion | rejected |  | It opens a real chat with real people through a shared setup. |  |
| F-WSP-142 | Record controller override | rejected |  | One property that changes record pages everywhere. |  |
| F-WSP-143 | Legacy record renderer | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-144 | Record tabs change by state | rejected |  | A behaviour of the major incident page. A shift plan hides a tab by a condition on that tab. |  |
| F-WSP-427 | Reference popover | used | Record | Preview the player from a shift. | P14 |
| F-WSP-428 | Personalize form | used | Record | Players hide facts they do not need. |  |
| F-WSP-429 | Legacy Configure page menu | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-430 | Playbook layouts and status tables | rejected |  | Shared stock tables with unknown fields. A playbook works without new rows here. |  |
| F-WSP-145 | Search data configuration | used | Search | The search page finds shifts and plans. Players open it from High scores. | P20 |
| F-WSP-146 | Search view configuration | used | Search | Sends results to our search page. | P20 |
| F-WSP-147 | Search view settings | rejected |  | The game names a stock search view and keeps its settings. |  |
| F-WSP-148 | Search application and sources | used | Search | Sources: shift plans, finished shifts. | P20 |
| F-WSP-149 | Search results page | used | Search | A results page inside the game. | P20 |
| F-WSP-150 | Search scope choice | used | Search | Search Ops Floor or everything. | P20 |
| F-WSP-151 | Exact match in type-ahead | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-152 | AI Search switch | rejected |  | Changes the search box for every user. |  |
| F-WSP-153 | Notifications in the header | used | Shell | Bell for game news. | P21 |
| F-WSP-154 | In-product notification | used | Shell | Tells a player that someone beat the top score. | P21 |
| F-WSP-155 | Mention notification | rejected |  | Its flow runs on every mention on the instance. |  |
| F-WSP-156 | Notification link to a record | used | Shell | The bell opens the shift that beat you. | P21 |
| F-WSP-157 | Inbox icon | rejected |  | Needs real work assignment to agents. |  |
| F-WSP-158 | Inbox and chat pages | rejected |  | Needs Advanced Work Assignment set up for the instance. |  |
| F-WSP-159 | Inbox experience priority | rejected |  | A shell row for all users. |  |
| F-WSP-160 | Work assignment set-up | rejected |  | Agent presence and queues are shared, and too slow for two-second tickets. |  |
| F-WSP-161 | Legacy inbox module | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-162 | Chat toolbar button | rejected |  | Shows only in agent chat. |  |
| F-WSP-163 | Create New Action wizard | rejected |  | A form tool. We write the same rows with Record(). |  |
| F-WSP-164 | Action modules | rejected |  | It is a path in the menu for authors. It ships nothing. |  |
| F-WSP-165 | Action label and name | used | Shift plan | Play this shift. |  |
| F-WSP-166 | Manage actions from UI Builder | rejected |  | Only a link for authors. |  |
| F-WSP-167 | Model: List | used | Logbook | Compare and Debrief buttons on the list. |  |
| F-WSP-168 | Model: Related List | rejected |  | The rows of the list open the score sheet, which has Play this mode. |  |
| F-WSP-169 | Model: Form, action bar | used | Shift plan | Play this shift on a plan. |  |
| F-WSP-170 | Model: Form, side bar | used | Shift plan | The model of the stock Attachments and Templates tabs. | P14 |
| F-WSP-171 | Model: Form, related item | rejected |  | The Prepare tab is a fixed tab of our own page, so it needs no action. |  |
| F-WSP-172 | Model: Field decorator | used | Shift plan | An icon beside the seed field makes a new seed. | P14 |
| F-WSP-173 | Model: Attachment | rejected |  | A plan has no cover picture. |  |
| F-WSP-174 | Model: Row Action | rejected |  | The score sheet has Play this mode, one press away from the row. |  |
| F-WSP-175 | Model: Evam (cards) | rejected |  | The plan cards of the Lobby are Template cards with their own buttons. |  |
| F-WSP-176 | Model: Playbook | used | Shift plan | Stock action: start the preparation again. | P23 |
| F-WSP-177 | Model: Playbook Stage | used | Shift plan | Stock action: do one stage again. | P23 |
| F-WSP-178 | Model: Playbook Card | rejected |  | A button of our own on a card needs its own action row and handler for one link. |  |
| F-WSP-179 | Model: Catalog variable | rejected |  | The game has no catalog item. |  |
| F-WSP-180 | Model: Catalog wizard | rejected |  | The game has no record producer wizard. |  |
| F-WSP-181 | Model: Board | rejected |  | It belongs to the Kanban board, which showed no lane in the browser test. |  |
| F-WSP-182 | Model: UXF | rejected |  | No source shows where it appears. |  |
| F-WSP-183 | Model: Guidance | rejected |  | Belongs to the Guidance app and needs its records. |  |
| F-WSP-184 | Model fields table | rejected |  | Stock rows shared by all actions. |  |
| F-WSP-185 | UXF Client Action | used | Shift plan | Play this shift raises a page event that opens the board. |  |
| F-WSP-186 | Client Action (older) | rejected |  | Old Agent Workspace form, replaced by F-WSP-185. |  |
| F-WSP-187 | Server Script action | used | Logbook | Retire selected plans. |  |
| F-WSP-188 | Client Script action | used | Shift plan | "Tip on this plan" shows a form message. |  |
| F-WSP-189 | UI Component action | rejected |  | The playbook stands in its own tab, so no button must open it. |  |
| F-WSP-190 | UI interaction action | used | Logbook | Mark ready on My plans: server script, notice, refresh the list. | P24 |
| F-WSP-191 | Empty implementation type | rejected |  | The form shows no button. |  |
| F-WSP-192 | Payload definition | used | Shift plan | Sends table and record id to the page. |  |
| F-WSP-193 | Payload fields made on save | used | Shift plan | The payload fields of the Play button. |  |
| F-WSP-194 | Payload mapping for a model | used | Shift plan | Ties the Play payload to the form. |  |
| F-WSP-195 | Payload override on one action | rejected |  | Play relaxed has a payload of its own, so the two buttons share none. |  |
| F-WSP-196 | Label with tokens | rejected |  | The button Compare works for one or two rows, and the list shows how many are ticked. |  |
| F-WSP-197 | Record selection required | used | Logbook | Compare works only with rows picked. |  |
| F-WSP-198 | Confirmation | used | Logbook | Asks before plans are retired. | P14 |
| F-WSP-199 | Server conditions | used | Logbook | Play shows only on a plan that is ready. |  |
| F-WSP-200 | Action roles | used | Logbook | Actions for the player role. | P14 |
| F-WSP-201 | Client conditions | used | Shift plan | The seed icon hides when the form is read only. | P14 |
| F-WSP-202 | Dynamic evaluation on lists | rejected |  | Access rules and the server script refuse a wrong change, and say why. |  |
| F-WSP-203 | Experience restricted | used | Logbook | The list buttons show only in Ops Floor. |  |
| F-WSP-204 | Action configuration | used | Shift plan | Holds all game actions. |  |
| F-WSP-205 | Enable for all experiences | rejected |  | Game buttons would show in every workspace that shows the record. |  |
| F-WSP-206 | Active and Enabled | used | Shift plan | Both true; admin can switch off one button. |  |
| F-WSP-207 | Table, view and workspace limits | used | Shift plan | Actions tied to our tables. |  |
| F-WSP-208 | Specificity | used | Shift plan | Makes our buttons show. |  |
| F-WSP-209 | Button style and place | used | Shift plan | Play is primary, Retire is negative. |  |
| F-WSP-210 | Group of actions | rejected |  | A plan has few actions, so a menu would hide them. |  |
| F-WSP-211 | Render mode | rejected |  | It belongs to a card button of our own, which is not built. |  |
| F-WSP-212 | Action exclusion | rejected |  | Nobody may create, change or delete a score, so the stock buttons do not show. |  |
| F-WSP-213 | Default New list button | used | Shift plan | New on the plan list. | P14 |
| F-WSP-214 | Field decorator by field type | used | Record | The stock icon opens the player record. | P14 |
| F-WSP-215 | Field decorator limit of three | used | Shift plan | One icon on the seed field. | P14 |
| F-WSP-216 | Field decorator for one workspace | used | Shift plan | The seed icon shows only in Ops Floor. | P14 |
| F-WSP-217 | Translations of an action | used | Shift plan | Button labels can be translated. | P14 |
| F-WSP-218 | Background loading for related list adds | rejected |  | The game has no many-to-many list and never adds 100 rows. |  |
| F-WSP-219 | Legacy page actions | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-220 | Legacy New exclusion | rejected |  | Old table. F-WSP-212 does the job. |  |
| F-WSP-431 | Pre-filled new record from a list button | rejected |  | New plan opens the record page of a new plan, and the templates fill it. |  |
| F-WSP-432 | Candidate filter for an add modal | rejected |  | Works only for many-to-many related lists. We have none. |  |
| F-WSP-221 | UX form action for a declarative action | used | Shift plan | Puts Play on the action bar. |  |
| F-WSP-222 | UX form action for a UI action | used | Shift plan | Puts Copy plan on the action bar. |  |
| F-WSP-223 | Form action layout | used | Shift plan | Action bar of a plan and of a shift. |  |
| F-WSP-224 | Layout item | used | Shift plan | Each game button. |  |
| F-WSP-225 | Item placement on a layout | used | Shift plan | Order and style of the buttons. |  |
| F-WSP-226 | Overflow menu | rejected |  | The menu More holds the two rare buttons. Nothing is left over. |  |
| F-WSP-227 | Menu group | used | Shift plan | The menu More: Copy plan and Retire. | P14 |
| F-WSP-228 | Split button | used | Shift plan | Play this shift, with Play relaxed in the arrow. | P14 |
| F-WSP-229 | Upgrade Group | rejected |  | It cannot be undone, and nothing on the instance shows it working. |  |
| F-WSP-230 | Only the listed items | used | Shift plan | Shows only game buttons and Save. |  |
| F-WSP-231 | Hide a form action on one page | used | Shift plan | Removes Delete from the plan bar. | P14 |
| F-WSP-232 | Layout on the Form controller | rejected |  | The platform finds the layout by the table of the record. So the page names none. |  |
| F-WSP-233 | Layout by audience | rejected |  | The access condition of the action shows Retire to leads only. |  |
| F-WSP-234 | Action bar component | used | Shift plan | Compare and Play this mode. | P14 |
| F-WSP-235 | UI action as a workspace button | used | Shift plan | Copy plan. |  |
| F-WSP-236 | UI action in the form menu | rejected |  | Copy plan stands in the menu More of the same page. |  |
| F-WSP-237 | Format for Configurable Workspace | used | Shift plan | Lets Copy plan show in a workspace. |  |
| F-WSP-238 | Workspace client script | used | Shift plan | Copy plan runs client code. |  |
| F-WSP-239 | Modals from a UI action | used | Shift plan | Asks for the name of the copy. | P14 |
| F-WSP-240 | Legacy client API | rejected |  | G_aw belongs to the old workspace. |  |
| F-WSP-241 | Legacy UI action layout | rejected |  | Replaced by the action layouts. |  |
| F-WSP-242 | Map an action to a page event | used | Shift plan | Play button to the page event that starts a run. |  |
| F-WSP-243 | Source element ID | used | Shift plan | Names the action bar and the Debrief list as the source. |  |
| F-WSP-244 | Target event | used | Shift plan | The event OPSFLOOR_RECORD#PLAY_REQUESTED. |  |
| F-WSP-245 | Target payload mapping | used | Shift plan | Passes the plan id to the board. |  |
| F-WSP-246 | Mapping to a controller | rejected |  | A list button calls the page, and the steps of Mark ready draw the list again. So no mapping goes to a controller. |  |
| F-WSP-247 | Custom page in the record page modal | rejected |  | The Rules tab of the score sheet shows the rules beside the record. |  |
| F-WSP-248 | List action to a page event | used | Debrief | Debrief opens the picked shift; Compare gets several. |  |
| F-WSP-249 | Card action to a page event | rejected |  | The plan cards are Template cards with an event of their own. No card of a Data set has a button. |  |
| F-WSP-250 | Mapping not active after save | rejected |  | A known problem, not a feature. |  |
| F-WSP-251 | Domain and override fields | used | Shift plan | Keeps the mapping in the global domain. |  |
| F-WSP-433 | Mappings copied with a page template | used | Debrief | New and Export work on our Debrief list. | P16 |
| F-WSP-252 | View rule configuration | used | Record | Holds the form rules of the game. |  |
| F-WSP-253 | Workspace view rule | used | Record | Runbook shifts and Live Queue shifts get different forms. |  |
| F-WSP-254 | View for a new record | used | Record | Short form for a new plan. | P14 |
| F-WSP-255 | Form options on a view rule | rejected |  | The forms are short, so their menu of sections does no harm. |  |
| F-WSP-256 | Experience restricted view rule | used | Record | Rules act only in Ops Floor. |  |
| F-WSP-257 | First form section | rejected |  | The form of a plan has one part, so there is nothing to choose. |  |
| F-WSP-258 | Four ways to pick the form view | used | Record | Page property for the default, view rules by mode. | P14 |
| F-WSP-259 | Workspace view record | used | Record | Views ops_floor, ops_floor_queue, ops_floor_new. |  |
| F-WSP-260 | Modal form view | rejected |  | A plan opens on its own page. A window with the same form would be a second place for one job. |  |
| F-WSP-261 | Classic view rule | rejected |  | It changes the classic form, which is outside the game. |  |
| F-WSP-262 | Legacy workspace view | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-263 | Next Experience on or off | rejected |  | Changes the shell for every user. |  |
| F-WSP-264 | No automatic turn-on at upgrade | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-265 | User switch for Next Experience | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-266 | Next Experience for one user | rejected |  | Never write a preference for a user. |  |
| F-WSP-267 | Rollout by role or group | rejected |  | Writes preferences for many users. |  |
| F-WSP-268 | All menu | used | Shell | An Ops Floor menu for players. |  |
| F-WSP-269 | Menu filter strictness | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-270 | Filter across menus | rejected |  | A user preference of the shell. Nothing for the game to do. |  |
| F-WSP-271 | Favorites menu | used | Shell | A star keeps the game one click away. | P21 |
| F-WSP-272 | Favorite groups | rejected |  | It belongs to each user or to the shell. An app must not set it. |  |
| F-WSP-273 | Automatic favorites | rejected |  | It belongs to each user or to the shell. An app must not set it. |  |
| F-WSP-274 | History menu | used | Shell | Go back to the last shift record. | P21 |
| F-WSP-275 | History recording mode | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-276 | History de-duplication | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-277 | History length | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-278 | Workspaces menu | used | Shell | Lists the game for players only. |  |
| F-WSP-279 | Custom header menu | rejected |  | The menu shows on every page of the shell, not only in the game. |  |
| F-WSP-280 | Custom menu item | rejected |  | It needs the header menu, which is rejected. |  |
| F-WSP-281 | Header menus on or off | rejected |  | Changes the shell for all. |  |
| F-WSP-282 | Hide application menus | rejected |  | Changes the shell for all. |  |
| F-WSP-283 | Pin a menu | rejected |  | User choice. A pinned menu also takes room from the board. |  |
| F-WSP-284 | Menu state | rejected |  | It belongs to each user or to the shell. An app must not set it. |  |
| F-WSP-285 | Contextual app pill | used | Shell | Shows Ops Floor in the header. | P21 |
| F-WSP-286 | Edit the All menu in place | rejected |  | An edit tool. The menu comes from source. |  |
| F-WSP-287 | Module with a UX route | used | Shell | The Play link in the All menu names the route. | P21 |
| F-WSP-288 | Classic page inside the shell | rejected |  | It is a classic page in a frame, which the owner ruled out. |  |
| F-WSP-289 | Client flags for the shell | rejected |  | For classic scripts. Our scripts run in UI Builder pages. |  |
| F-WSP-290 | Scope and update set pickers | rejected |  | Admin tool of the shell. |  |
| F-WSP-291 | Instance tools bar | rejected |  | Instance property with an unconfirmed name. |  |
| F-WSP-292 | Utility menu items | rejected |  | Adds an icon to the header of all users. |  |
| F-WSP-293 | Table-based utility menu | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-294 | User menu | rejected |  | Shell menu shared by all. It stays as it is. |  |
| F-WSP-295 | Impersonation | used | Lobby | Says whose name the score will carry, also for a person who impersonates a player. | P22 |
| F-WSP-296 | Header search on or off | rejected |  | Instance property. Already on, as our search needs. |  |
| F-WSP-297 | Display preferences | rejected |  | User choices. The pages must simply respect them. |  |
| F-WSP-298 | Landing page choice | rejected |  | A user may choose a landing page. An app must not write that choice. |  |
| F-WSP-299 | Shell landing page variants | rejected |  | Changes the home page of the shell. |  |
| F-WSP-441 | Default page after login | rejected |  | Sends every user to the game. |  |
| F-WSP-300 | Landing page header state | rejected |  | Belongs to the shell home page. |  |
| F-WSP-301 | Accessibility preferences | used | Handover | No animated mark when the user asks for less motion. | P16 |
| F-WSP-302 | Navigator keyboard shortcuts | rejected |  | It belongs to each user or to the shell. An app must not set it. |  |
| F-WSP-303 | Notification preferences UI | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-304 | Banner in the shell | rejected |  | The banner shows on every page of the shell, not only in the game. |  |
| F-WSP-305 | Feature to experience map | rejected |  | Shared shell row. featureRoutes on our experience does the job. |  |
| F-WSP-306 | Core UI list and form style | rejected |  | Instance properties for classic pages. |  |
| F-WSP-307 | Login page graphics | rejected |  | Changes the login page of the instance. |  |
| F-WSP-308 | Pages that get the new style | rejected |  | For classic pages. We have none in the signed-in game. |  |
| F-WSP-309 | Hide one workspace from navigation | rejected |  | Properties of two other products. |  |
| F-WSP-310 | Features without support | rejected |  | A list of limits, not a feature. |  |
| F-WSP-311 | Usage tracking | rejected |  | Shared switch, and the event tables are empty here. Our dashboard uses the score table. |  |
| F-WSP-312 | Base themes | used | Shell | The board looks right in the stock themes, because it uses their color names. | P21 |
| F-WSP-313 | Custom theme by records | used | Wallboard | Ops room theme for the Wallboard. |  |
| F-WSP-314 | Theme JSON on the theme record | used | Wallboard | Colours of the Wallboard. |  |
| F-WSP-315 | Core style | rejected |  | The Wallboard has one small theme, so it needs no second row for a part of it. |  |
| F-WSP-316 | Style categories | rejected |  | The theme has the stock theme as its parent, which brings the type and the shape. |  |
| F-WSP-317 | Override style with a higher order | rejected |  | The theme itself sets the square corners. |  |
| F-WSP-318 | Variant style | rejected |  | It adds a choice to the theme picker of every user. |  |
| F-WSP-319 | Dark mode variant | used | Shell | The game follows the user's dark mode. | P21 |
| F-WSP-320 | Dark themes switch | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-321 | No dark theme in the Core UI | rejected |  | Instance property for classic pages. |  |
| F-WSP-322 | Accessibility variants | used | Shell | High contrast and colour-blind looks for the board. | P21 |
| F-WSP-323 | User theme choice | used | Shell | The player's own theme applies. |  |
| F-WSP-324 | Instance theme by property | rejected |  | No effect here, and it would aim at the whole instance. |  |
| F-WSP-325 | Themes offered by the shell | rejected |  | Changes the shell for every user. |  |
| F-WSP-326 | Theme by audience | rejected |  | One look for everybody. A theme goes to an audience and not to a dark mode, and a wall has no mode of its own. |  |
| F-WSP-327 | Theme for one experience | used | Wallboard | Joins the theme to the Wallboard. |  |
| F-WSP-328 | Base theme of an app shell | rejected |  | The row is shared by every experience on the instance. |  |
| F-WSP-329 | Logo asset | used | Wallboard | Ops Floor logo on the Wallboard. |  |
| F-WSP-330 | Font asset on a theme | used | Wallboard | Source Sans 3 for the Wallboard, if the open font file may ship. | P19 |
| F-WSP-331 | Font asset on a style | rejected |  | The theme holds the font files directly. |  |
| F-WSP-332 | Asset URL | rejected |  | No page names a picture by an address. The Wallboard gets its logo and its font from the rows of its theme. |  |
| F-WSP-333 | Custom empty-state images | rejected |  | The Wallboard says No shifts yet in words. |  |
| F-WSP-334 | Theme hook catalogue | used | Shift | The list of color names for lit, right and wrong squares. | P2 |
| F-WSP-335 | Theme Builder: create a theme | rejected |  | A tool for shell themes. Ours comes from source. |  |
| F-WSP-336 | Theme Builder: global styles | rejected |  | It edits only themes that it made. |  |
| F-WSP-337 | Theme Builder: component styles | rejected |  | It is a part of Theme Builder, and no source shows its records. |  |
| F-WSP-338 | Theme Builder: navigation styling | rejected |  | Styles the header of all users. |  |
| F-WSP-339 | Theme Builder: publish | rejected |  | Publishes to the whole shell. |  |
| F-WSP-340 | Theme Builder: alternate palette | rejected |  | Only for Theme Builder themes. |  |
| F-WSP-341 | Theme Builder: contrast check | rejected |  | Works only inside that tool. Check contrast by hand. |  |
| F-WSP-342 | Theme Builder: logo override | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-343 | Theme customization record | rejected |  | No source shows what the record does. |  |
| F-WSP-344 | Classic theme bridge | rejected |  | For classic pages only. |  |
| F-WSP-345 | Theme hooks in page styles | used | Shift | Lit, HOLD, late and wrong squares. | P2 |
| F-WSP-346 | Theme switch UI action | rejected |  | Sets the instance theme property. |  |
| F-WSP-347 | Clone preservers for themes | rejected |  | Clone set-up of the instance. The game can be installed again. |  |
| F-WSP-348 | Themed field style | rejected |  | It colours the classic list, which is outside the game. |  |
| F-WSP-349 | UI Builder dark mode | rejected |  | A choice of the author in the editor. |  |
| F-WSP-350 | Legacy workspace branding | rejected |  | It works only in the old Agent Workspace, not in this shell. |  |
| F-WSP-434 | Header logo for one experience by records | used | Wallboard | Same Wallboard logo, position header_logo. |  |
| F-WSP-351 | Set up the component tool | rejected |  | The owner ruled out custom components. |  |
| F-WSP-352 | Older component tool | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-353 | Scaffold a component project | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-354 | Run the component locally | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-355 | Declare a component for UI Builder | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-356 | Declare component properties | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-357 | Declare component events | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-358 | Add dispatched events by hand | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-359 | Inner components | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-360 | Scope name and tag prefix | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-361 | Deploy a component | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-362 | Older deployed record set | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-363 | Deploy a component again | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-364 | Deploy to a named profile | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-365 | Use a custom component on a page | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-366 | Move a component as an update set | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-367 | Component on a legacy landing page | rejected |  | No custom components, and an old page type. |  |
| F-WSP-368 | Component cannot be read back | rejected |  | A limit of custom components, which we do not use. |  |
| F-WSP-369 | Static assets from a Fluent project | rejected |  | The pictures are small drawings, made in script from the drawings of the game and kept inside the page. The app ships no picture files for its pages. |  |
| F-WSP-435 | Forced deploy deletes rows | rejected |  | Dangerous: it would delete the game pages in this scope. |  |
| F-WSP-436 | Computed component sys_ids | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-437 | Update set from a component project | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-438 | Validation of now-ui.json | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-439 | Node.js version of the tool | rejected |  | It is for components that we build ourselves, and the owner wants none. |  |
| F-WSP-440 | UX asset rows without a component | rejected |  | These rows come from a UI Page build, which leaves the signed-in game. |  |
| F-WSP-370 | Workspace() | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-371 | Workspace.landingPath | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-372 | Workspace.active | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-373 | Workspace.order | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-374 | Workspace.listConfig | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-375 | Workspace.tables | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-376 | Seven page properties | used | Shell | The seven properties of a workspace, written as rows. |  |
| F-WSP-377 | Four pages | used | Ops review, Logbook, Record, Simple list | The four standard pages, written as rows. |  |
| F-WSP-378 | DefaultRecordOverrides | rejected |  | We write the same rows with Record(). A swap to this call would give the experience a new app configuration and delete the rows of the framed game before the native game has passed its test. |  |
| F-WSP-379 | Round trip of a workspace | rejected |  | A tool of the builders, not a part of the game. |  |
| F-WSP-380 | UxListMenuConfig() | used | Logbook | Logbook menu. |  |
| F-WSP-381 | UxListCategory | used | Logbook | Five list groups. |  |
| F-WSP-382 | UxList | used | Logbook | All score and plan lists. |  |
| F-WSP-383 | UxListApplicability | used | Logbook | Who sees which list. |  |
| F-WSP-384 | Word wrap key defect | rejected |  | A defect to avoid, not a feature. |  |
| F-WSP-385 | Applicability() | used | Shell | Audiences Players and Leads. |  |
| F-WSP-386 | Dashboard() | used | Ops review | Ops review dashboard. |  |
| F-WSP-387 | DashboardTab | used | Ops review | All play, Runbook, Live Queue and Problems. |  |
| F-WSP-388 | DashboardWidget | used | Ops review | Best score, shifts played, trend and end reasons. |  |
| F-WSP-389 | Widget families | used | Ops review | Score, donut, line, bar, heatmap, pivot, calendar, list, text and image. | P15 |
| F-WSP-390 | Dashboard.topLayout | used | Ops review | Total shifts and the filter above the tabs. | P15 |
| F-WSP-391 | DashboardVisibility | used | Ops review | Shows only in the game and the Wallboard. |  |
| F-WSP-392 | DashboardPermission | used | Ops review | Read for the player role. | P9 |
| F-WSP-393 | Acl() for a route | used | Shell | Game access; a second one for the Wallboard path. |  |
| F-WSP-394 | Acl() for a page or data broker | used | Shift | Players may start a run and save a score. | P8 |
| F-WSP-395 | UiAction() workspace fields | used | Shift plan | Copy plan button. | P14 |
| F-WSP-396 | Workspace button wiring with Record() | used | Shift plan | The rows behind the Play button. |  |
| F-WSP-397 | Button colour map | used | Shift plan | Right colours for Copy and Retire. | P14 |
| F-WSP-398 | Record() on UX tables | used | Shell | Every page, route, script and event of the game. |  |
| F-WSP-399 | List() and Form() | used | Record | Form layouts for shifts and plans. | P14 |
| F-WSP-400 | View and view rule records | used | Record | Three form views and two rules. | P14 |
| F-WSP-401 | ApplicationMenu() and modules | used | Shell | All menu: Play, High scores, Logbook, My shifts, Ops review, Wallboard. |  |
| F-WSP-402 | ATF Test() form UI | rejected |  | A test, not a part of the game, and test running is off on the instance. |  |
| F-WSP-403 | Scope rules in now.config.json | rejected |  | A setting of the project, not a part of the game. |  |
| F-WSP-404 | Command line of the SDK | rejected |  | A tool of the builders, not a part of the game. |  |
| F-WSP-405 | What Fluent cannot write | rejected |  | A limit, not a feature. It tells us which rows go in as Record(). |  |
| F-WSP-442 | Component names in Dashboard() | used | Ops review | The list of latest shifts on the dashboard. |  |
| F-WSP-443 | A UI Page inside a workspace | rejected |  | The owner wants no frame and no UI Page. |  |
| F-WSP-406 | ATF steps for a workspace | rejected |  | A test, not a part of the game, and test running is off on the instance. |  |
| F-WSP-407 | ATF page inspector | rejected |  | A test author tool. |  |
| F-WSP-408 | ATF support limits | rejected |  | A list of limits. It warns that nested parts cannot be tested. |  |
| F-WSP-409 | ATF marker on an experience | rejected |  | Marks the platform's own test copy of the shell. |  |
| F-WSP-410 | ATF in the Core UI | rejected |  | Tests classic forms. The game has none. |  |
| F-WSP-411 | Debugging preferences | rejected |  | Tool for the tester, no part of the game. |  |
| F-WSP-412 | Developer tool link | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-413 | Developer Tools: Inspector | rejected |  | A browser extension, nothing to ship. |  |
| F-WSP-414 | Developer Tools: Profiler | rejected |  | A browser extension. Worth running, as Live Queue changes state often. |  |
| F-WSP-415 | Health indicators | rejected |  | It is a part of a browser extension for authors. |  |
| F-WSP-416 | Client Interactions log | rejected |  | An admin log. Nothing to ship. |  |
| F-WSP-417 | Performance monitoring switches | rejected |  | It is a setting of the whole instance. It would act for every user. |  |
| F-WSP-418 | Clear the UI Builder cache | rejected |  | It is a screen or tool for authors. It leaves nothing on a page that a player opens. |  |
| F-WSP-419 | Browser tools | rejected |  | A debug method. No debugger line may ship. |  |
| F-WSP-420 | Frame protection for experience paths | rejected |  | Shared property, and the game will have no frame. |  |
| M3-444 | Side navigation item by role (availability.roles), ch09 9.4.4 | used | Shell | Set to the lead role on the entry of Shift desk. In the browser test the shell drew the icon for players too, so the entry also has `show` false. | P21 |
| M3-445 | Plus menu entry by role (condition.roles), ch09 9.4.5 | used | Shell | New shift entries for the player role. | P21 |
| M3-446 | Keyboard shortcut rows, ch11 11.16 | used | Shift | Three command keys with Alt, never the squares. | P18 |
| M3-447 | Notification tray route in the side panel, ch09 9.14.2 | rejected |  | The game shows its news in the Lobby and in messages of the page. The tray shows notices of the whole instance. |  |

### Keyboard, sound, live display

| Id | Feature | Result | Where | Its job, or why not | Probe |
|---|---|---|---|---|---|
| M4-001 | Plain letter key as a UX keyboard shortcut (Q alone presses square 0) | rejected |  | The save rule and the browser code both need Alt, Ctrl or Cmd. The key pad does the job. |  |
| M4-002 | sys_ux_keyboard_shortcut row with type page_level (modifier plus letter) | used | Shift | Three commands with Alt. Never a square. | P18 |
| M4-003 | sys_ux_macroponent.keyboard_shortcuts on the game page | used | Shift | Ties the three command keys to the Shift page. | P18 |
| M4-004 | sys_ux_keyboard_shortcut_definition | used | Shift | Three definitions, one for each command. Each names the stock Button. | P18 |
| M4-005 | Node triggers list of type SHORTCUT | rejected |  | A trigger only turns on an action that the component already registered. The game's buttons and cards register none. It cannot start a page script. Page-level shortcuts do not use it. |  |
| M4-006 | sys_ux_keyboard_shortcut_applicability | rejected |  | Each shortcut has one definition, in its own row. A second one is not needed. |  |
| M4-007 | sys_ux_keyboard_shortcut_deny_list and free keys | used | Shift | The check before any command key is chosen. | P18 |
| M4-008 | Input URL component as a key pad for plain letters | used | Shift | The main way to press squares by keyboard. | P4 |
| M4-009 | Input component as a key pad | rejected |  | It waits 250 ms before it sends a letter, too slow for Live Queue. It is the fallback of probe P4 for Runbook. |  |
| M4-010 | Button and clickable card as keyboard squares (Tab, Enter, Space) | used | Shift | Each square is a real button: Tab, Enter and Space work. | P3 |
| M4-011 | Grid Wrapper with keyboard navigation | rejected |  | The key map of the guide is a table of words, which needs no arrow keys. |  |
| M4-012 | Window key listener in a client script | rejected |  | It goes around UI Builder, which the owner ruled out. The key pad field does the same job with a native event. |  |
| M4-013 | Audio player: play a tone from an event | used | Shift | Plays the tone of a square. | P6 |
| M4-014 | Audio player events | used | How to play | A sound check: "The tone started." | P6 |
| M4-015 | Audio from a data address | used | Shift | Twelve short tones with no network wait. | P6 |
| M4-016 | Audio from db_audio (native audio files) | rejected |  | Not tried. A script makes the tones as data addresses, so there is no file to load and no wait before the first tone. |  |
| M4-017 | Audio from an attachment address | rejected |  | A player may have no right to read the record that holds the file. An app audio file has no such record. |  |
| M4-018 | helpers.timing | used | Shift | The one clock. | P1 |
| M4-019 | Progress bar | used | Shift | How many of the eight hours are done, on the Live Queue board. | P22 |
| M4-020 | Highlighted value | used | Handover, How to play | How far the shift came, and the kinds of tickets, as words with a color. | P22 |
| M4-021 | Badge | used | Lobby | Number of shifts played. | P22 |
| M4-022 | Card Base Container as a square | used | Shift | The square. | P3 |
| M4-023 | Button stateful as a square | used | Shift | Sound and Show each step, on or off, with the word beside them. | P22 |
| M4-024 | Heading for a large countdown | used | Shift | 3, 2, 1 after Resume. | P2 |
| M4-025 | Label value stacked | used | Shift, Score sheet, Debrief | The line above the board, and the facts of a shift. | P22 |
| M4-026 | Stepper | used | Briefing, Shift | The parts of a turn, and the six changes of a run. | P22 |
| M4-027 | CAB Meeting: Timer (native countdown) | rejected |  | It belongs to the change meeting product, ticks once a second and sends no event at zero. |  |
| M4-028 | Timer (sn-timer) | rejected |  | It is a second clock that a pause does not stop, so it would disagree with the game clock. |  |
| M4-029 | SLA timer | rejected |  | It needs a saved task with a real service level row. The game makes no tasks. |  |
| M4-030 | Activity Timer | rejected |  | It is tied to a table, a record and a user, and its state cannot be set from a game clock. The run record can hold the same time. |  |
| M4-031 | Loader Custom and Animation | used | Shift | Loader Custom says "Starting the shift". Animation plays the celebration pictures. | P22 |
| M4-032 | Data visualization (Single score, Dial, Gauge) | used | Ops review, High scores | Best score, shifts played and average, from saved rows. | P15 |
| M4-033 | One state value for each moving part (no full redraw) | used | Shift | A square changes only when its own text or css changes. | P2 |
