# Probe results, round 1

Run on the developer instance in desktop Chrome on 2026-12-24, with the app in `probes/` (49 rows, scope x_906694_ofprobe).

| Probe | Result | Numbers |
|---|---|---|
| P1 clock | Pass | 10 timers, each 1 to 3 ms late. 20 cleared timers, 0 fired. One update function runs once for each call. |
| P2 speed, fixed squares | Pass | 600 of 600 writes on screen within 50 ms: median 11, 95th percentile 16, longest 21 ms. 60 lights planned at 280 ms: 266 to 295 ms on screen. |
| P2 speed, Repeater | Pass | The same: median 10, 95th percentile 17, longest 22 ms. Lights 269 to 292 ms. The Repeater stands as a 4 by 3 grid. Use the Repeater. |
| P3 card as a square | Pass for mouse and keyboard | One event for each press, right elementId, also when the text is clicked. Tab, then Enter or Space, works. The card is the only Tab stop. The spoken name changes. Touch and a held key are not tested. |
| P4 key pad (Input URL) | Works, one fault | 15 of 15 letters, 5 to 23 ms after the key press. Focus goes to the field after Start and after a click on a square. FAULT: "URL is invalid" shows in red when the field loses focus, also with the error line setting of the probe turned off. Paste, a held key and a phone are not tested. |
| P5 leaving the page | Pass for a page change | isActive goes false and true, once each. State is kept and timers go on while away. The shell marks an unsaved page with a dot. The question before the browser tab closes is not tested. |
| P6 sound | Pass on timing | 24 tones, start event 8 to 23 ms after the change, no controls on screen. Sending the same address again plays nothing: give it a new address. Nobody has listened to it yet. |

What this means for the build

- `api.state` was old in 720 of 720 timer callbacks after a write. Always use the function form of `api.setState`.
- A click on a card does not give it focus. Enter works only after Tab.
- A page must declare a property named `screen` to hear `isActive`.
- The audio player plays its first source when the page loads. Start with no source.
- The side menu of the shell draws a moment after the page and moves it by 46 px. Do not start a run before the player presses Start.
- Idea for the P4 fault: start the field with a valid address, so that letters typed after it keep it valid. Not tested yet.

# First play of the native game, and round 2

Run on the developer instance in desktop Chrome on 2026-12-24.

## The native game

- Live Queue, full run by a script that reads the squares: 171 presses, 123 tickets closed, 5 problems fixed, 46,629 points, saved, facts_ok true. From a ticket on the board to its press shown: about 30 ms.
- Runbook, two full runs. One ended after three failed changes with 0 points. One closed 5 of 6 changes, backed out once for 25 points, 965 points, saved.
- Pause with P works, the board hides, Resume counts 3 seconds, focus goes to the right button each time. Choice buttons ignore a press in the first moment, as the engine says.
- A press on a Repeater square gives its number (P3 second run: pass). The key pad settings stop the red line (P4 second run: pass for normal typing).
- The start_run and save_score brokers answer (P8: pass in the game).

### Faults to fix

1. "More about this shift" on the Live Queue Handover says "No content available". The Log page sits under two parent pages through a second screen row, and that does not work. Runbook, the first parent, works.
2. The counters stand under each other (Label value tabbed) and push the board down. On a 1512 x 806 window the page scrolls, and Close the change, Add a step and Start are below the fold. The whole board, the status line, the counters and the choice buttons must fit in 650 px of height.
3. The dot of an unsaved page stays on the tab after the score is saved. In probe P5 "Mark as saved" did not clear it either, and the browser asked before leaving. Find the right call.
4. Both tabs are called "Ops Floor Shift". The name must be Runbook or Live Queue. `helpers.screen.updateStatus({ title })` sets it.
5. During the first server calls the platform wrote cross scope privilege rows for Ops Floor by itself (RESTAPIRequest, RESTAPIRequestBody, Glide API: string utilities, GlideRecord.setValue and more). A new instance or a player without admin may be refused. The package must carry these rows.
6. The squares look plain. A ticket kind is small text. It must be easy to see at a glance, still with no color as the only sign.
7. A long key pad text stays in the field after a run (the letter p).

## Round 2

| Probe | Result |
|---|---|
| P7 two saves | One row for each run id, second answer duplicate. The server ran two calls of one session one after the other, so this was not a real race. The unique index refused a direct second insert in an earlier test. |
| P10 windows | Custom window, floating window and notice work. Esc closes a window, with an animation of about one second. A sub page in a viewport window says "No content available". Not opened: yes or no, leave, one button, popover, loader. |
| P12 collections | Pass: tabs from a page collection, fixed tabs, tabs from a Repeater, embedded page with an input after its route is set by the button. |
| P13 layout parts | FAIL: the page stays white, with no console error. At least one part stops the whole page. Do not use conditional renderer, style class, left panel, bottom bar or the SUM and array conditions until each one is tested alone. |
| P16 data | Pass: create, bulk update, Form bundle, List, list menu and Record list bundle draw with rows. The text lines of the data page stayed empty, because an object in a joined text gives nothing. The second, display only form shows "This form has not been configured for Workspace" above its fields. |
| P17 controller | The heading and the lesson show from our own controller and preset. "Next score" was not pressed. |
| P22 texts | All draw: Label value (3 kinds), Highlighted value, Display value block, Badge, Pill, Text link, Message, Confirmation message, Empty state, Alert. Pill list: nothing seen. |
| P22 pictures | All draw: Image, Icon, Animated icon, Illustration, Avatar, Progress bar, Stepper, Star rating, Loader, Loader custom, Skeleton. |
| P22 boxes | All draw: Stylized container, Card, Template card, Accordion, Collapse, Resizable panes, Carousel, Side by side panel, Contact card, Read more, Nested comments. Related content: nothing seen. |
| P22 buttons | All show text or a control. |
| P22 fields | All show a field. |
| P22 lists | Draw: List simple, Pagination, Content tree, List selector, Condition builder, Predicate builder, Quick filter, Tab filter, Comparator. FAIL: Presentational list ("One or more property values are invalid"). Nothing seen: Search facets, Kanban board. |
| P22 charts | Draw: Pivot table, Node map, Timeline. FAIL: vertical bar, column, horizontal bar, line and donut show only the title and no chart. Compare with a stock chart that works. |

The pages were looked at, not used by keyboard, screen reader, phone or dark mode.

# Second play of the native game, all pages (2026-12-24, developer instance, desktop Chrome, 1456 x 830)

Passed: the board, briefing and buttons fit without scrolling; tab names; the unsaved dot clears after a save; Live Queue full run (180 presses, 48,129 points, 5 stars, saved); Runbook full run (one planned mistake, back out saved 25, 965 points, saved); the shift log and timeline under the second Handover; pause window; Shift desk; Theme check; How to play; Logbook; Debrief; My shifts; Wallboard.

The visible status line is right at every moment. The screen reader region holds the last two lines for a while, by design.

## Charts: the earlier FAIL is withdrawn

Bar, column, horizontal bar and donut draw. They showed only a title because the local storage of this browser for the instance was full (5 MB, of which 4.1 MB is ServiceNow's own headerMenuItems, 35 copies). The chart component writes to local storage when it connects, gets QuotaExceededError, and stops. With that error ignored in the tab, all charts drew. This is a fact for the monograph: an empty chart with only a title can be a full local storage. Look for "Chart component threw exception" at the warning level.

## Faults to fix

1. All choice fields show the value (live_queue, shift_complete, standard, draft) in lists, forms, charts and cards. sys_dictionary.choice is empty for them. The labels exist in sys_choice.
2. Record page (score sheet and shift plan): "Component is not configured" in the header (now-display-value-block secondary_items), and the two warning headings "Security constraints prevent access to requested page" and "Record not found" show beside a record that did load (warning_messages_container). The side tabs are cut to "L..." and "R...". The Player ribbon card has a large empty foot.
3. High scores: the toggle groups Pace, Show as and Mode stand vertically and are uneven; the inner tabs are cut to "Run..." and "More". The three filters must stand in one tidy row.
4. Lobby: the twelve service icons stand in one tall column at the foot of the page. Make one row, with names, or put them to use. "Signed in as System" must be the full display name.
5. Charts: scores show two decimals (48129.00). The gauge "average score" has a top of 1000 but the average mixes both modes (12099). An area or line chart with one week or one day draws nothing: use columns or show a mark for each point. The legend covers the axis on the two day charts. Stats boxes Best score and Shifts this week have a large empty foot, and Best score needs a scroll bar.
6. Ops review: the fold button covers the label "Mode" of the filter.
7. Search from the header finds the shift but shows "No Title". It opens the shell's own search page, not ours. An address search/ops-floor/<word> typed by hand gave "Page not found"; check the route and what stock does.
8. One exception at load of the Shift page only: nds-bundle, "Cannot read properties of undefined (reading 'default')", from SEISMIC_COMPONENT_RENDER_REQUESTED. Probably a name (icon or illustration) that does not exist.
9. Lists: Created shows the full date and time; End reason is wide. Fine as it is.

# Third play (2026-12-24), after the fixes

All eight faults of the second play are gone in the browser: labels, record page, High scores filters, Lobby services row, chart numbers, dashboard filter, search title, and the exception on the Shift page. A full Live Queue run saved 50,133 points. The Lobby settings Sound and Show each step reach the shift and survive a reload. The first load of a record page just after an install stayed white for more than 10 seconds, and was normal after that.
Not tested: a user with only the player role, phone width, dark mode, sound by ear, touch, held key, screen reader, the playbook (still a draft), saving a plan, the native landing page switch.

# The switch and the All menu (2026-12-24)

The native pages took over: `landing_path` is `floor`, and `play`, `scores` and `how-to-play` open the native pages (read back from the instance). Then nine rows for the All menu went in. Read-back found one fault: a Role object in `roles` of a `Record()` on `sys_app_module` is stored as `[object Object]`, with no build error. Write the role name as text. In `ApplicationMenu()` the Role object works.
Seen in Chrome later that day: the bare address opens the native Lobby, all eight links show, and My shifts opens the right filtered list. The other seven links were not clicked.

# The shortcut keys (2026-12-24)

Alt+P (pause), Alt+1 (close the change) and Alt+2 (add a step) work in Chrome on a Mac. Rows: `sys_ux_keyboard_shortcut` with type `page_level`, a definition that names the stock Button, and `keyboard_shortcuts` on the page.

- The 61 stock rows still come back from the server with our 3, each with a component tag. The help list went from 19 to 22 entries. Cmd+Option+G still opens the search.
- **A script that only `keyboard_shortcuts` names is not in the page code that the browser gets.** The key is taken, the event `PAGE_LEVEL_SHORTCUT_<sys_id>` goes to the page, and nothing happens, with no error. The first Alt+1 and Alt+2 failed like this. A page event with a handler works, and so does a script that a button also names.
- No letter lands in the key pad. At a wrong moment (Watch, or a pause) nothing changes. Resume and Alt+P at once: the window is open and Resume has the focus.
- On a page of the game with no such shortcut, Alt+P does nothing, and a field still gets the letter.

Not tested: Windows, a held key, another user than the admin, two boards open at once (the address opened only one).
