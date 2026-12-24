# Ops Floor: UI Builder features left out, and why

The feature map has 1,336 rows. The game uses 680. None waits for a next round. 656 are left out. Many rows of the 656 are not real features: they are editor buttons, limits and known defects. Every row with its reason is in section "Feature table" of DESIGN-NATIVE.md.

## Could still be used

| Feature | Why it is not in yet |
|---|---|
| Kanban board | It showed no lanes in the browser test. The cause is open. Shift desk uses four columns of cards. |
| Related content, Search facets | They showed nothing in the browser test. A Quick filter does the job of the facets. |
| Buttons on playbook cards | One link would need its own action row and handler. |
| Icon and Animated Icon in a square, Style class, Background image, native audio files | Nobody has tried them on the present pages. What stands there now works, so each needs a test first. |

## Left out on purpose

| Group | Examples | Reason |
|---|---|---|
| Editor tools | Undo, preview, drag and drop, wizards, Theme Builder | They leave nothing on a page that a player opens. |
| You ruled them out | Custom components, frames, UI Pages, raw HTML parts | "As native as possible". |
| They change the whole instance | Header menus, default page after login, notification and search properties, auto reflow rules | They would act for every user, not only for players. |
| They touch real work or real people | Create change, Catalog item, Email composer, chat, Call dialer, Digital signature | A game must not create or send real things. |
| They handle secrets | Login, MFA setup, Input password | A game must never ask for them. |
| They need another product or licence | Now Assist, Agent assist, Process Mining, CAB Meeting, Inbox | The product data or set-up is not there. |
| Old parts | Agent Workspace, legacy templates, slot layout | Replaced by the parts that the game uses. |
| No effect found | Audience order, linked routes, some app settings | Tests or code showed that they do nothing. |
| A second part for the same job | Dropdown, Breadcrumbs, Spreadsheet, Geomap | Another native part already does it, or the game has no such data. |

## Native, but not what you may expect

- Plain letters are not real shortcuts. UI Builder wants Alt, Ctrl or Cmd with a letter, so letters work only while the key pad field has the focus. Alt+P, Alt+1 and Alt+2 are real shortcuts and work anywhere on the board.
- The squares are stock cards with a stock text part inside, but we draw them. The letter, the picture, the sign, the dots and the bar of time are css of our own, in the css setting of that text part. One write then changes a whole square, and that keeps the board fast. A platform upgrade could break the drawing.
- The small pictures after a save play in the stock Animation part. Our own code draws them, and a REST route of the app sends them to the page. The shift of the day comes over a REST route too, through a native data broker.
- The first version of the game is still installed for one more release, as the way back: one page with a frame, and two UI Pages (`x_906694_opsfloor_game.do` and `x_906694_opsfloor_public.do`). No native page uses them.
- The words that scripts write, such as everything on the board, are only in English. The fixed words of the pages can be translated.
- The clock is one self-renewing timer in a client script. No native countdown can be paused or sends an event at zero.
