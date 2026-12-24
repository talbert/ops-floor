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
