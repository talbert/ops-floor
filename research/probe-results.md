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
