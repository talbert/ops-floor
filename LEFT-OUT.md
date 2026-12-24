# Ops Floor: UI Builder features left out, and why

The feature map has 1,336 rows. The game uses 714. Six wait for the next round. 616 are left out. Many rows of the 616 are not real features: they are editor buttons, limits and known defects. Every row with its reason is in section "Feature table" of DESIGN-NATIVE.md.

## Could still be used

| Feature | Why it is not in yet |
|---|---|
| Kanban board | It showed no lanes in the browser test. The cause is open. Shift desk uses four columns of cards. |
| Related content, Search facets | They showed nothing in the browser test. A Quick filter does the job of the facets. |
| Buttons on playbook cards | One link would need its own action row and handler. |
| Alt shortcut keys (6 rows) | Next. A bad shortcut row could stop shortcuts for every user, so they go in last, one at a time, with a signed-in browser open. |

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

- Plain letters are not real shortcuts. UI Builder wants Alt, Ctrl or Cmd with a letter, so letters work only while the key pad field has the focus.
- The clock is one self-renewing timer in a client script. No native countdown can be paused or sends an event at zero.
