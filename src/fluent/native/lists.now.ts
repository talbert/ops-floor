import { UxListMenuConfig } from '@servicenow/sdk/core'

// The Logbook lists. The Logbook page and the Debrief page show them. Each list has one audience, from the shell.
const SCORE = 'x_906694_opsfloor_score'
const PLAN = 'x_906694_opsfloor_plan'
const PLAYERS = '43dcc5176f04e31b53048608ca4efa0a'
const LEADS = '67cec8362fc37e676d2e8f94ab25b71a'
/** "Is the current user", as the condition builder writes it. */
const ME = 'DYNAMIC90d1921e5f510100a9ad2572f2b477fe'
/** A best score stands only beside scores of the same season. The pages take the same text from player-parts.js, and a test compares them. */
const SEASON = '^engine_version=2'

const SHIFTS = 'number,sys_created_on,mode,pace,score,end_reason,plan'
const EVERY_SHIFT = 'number,player,sys_created_on,mode,pace,score,end_reason'
const BEST_RUNBOOK = 'score,player,number,best_length,end_reason,sys_created_on'
const BEST_LIVE_QUEUE = 'score,player,number,hours_finished,end_reason,sys_created_on'
const PLANS = 'name,mode,pace,seed,state,sys_updated_on'
const EVERY_PLAN = 'name,owner,mode,pace,seed,state,sys_updated_on'

UxListMenuConfig({
    $id: Now.ID['12c0e5816229d690dd8bddf853c7a46b'],
    name: 'Ops Floor logbook',
    description: 'The shifts and the shift plans of the game.',
    active: true,
    categories: [
        {
            $id: Now.ID['3e0a2f00e6c6add73d650151f9236ce3'],
            title: 'Shifts',
            order: 100,
            active: true,
            lists: [
                {
                    $id: Now.ID['670e3a9ae99f8c69e74b9d71214a0f39'],
                    title: 'My shifts',
                    order: 100,
                    active: true,
                    table: SCORE,
                    columns: SHIFTS,
                    fixedQuery: `player${ME}`,
                    condition: 'ORDERBYDESCsys_created_on',
                    enableInfiniteScroll: true,
                    hideInlineEditing: true,
                    applicabilities: [
                        {
                            $id: Now.ID['801ef3fe7c58ecefebef47b8183cee06'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
                {
                    $id: Now.ID['76097c62b30363f31ffb4f381d8148b4'],
                    title: 'Latest shifts',
                    order: 200,
                    active: true,
                    table: SCORE,
                    columns: EVERY_SHIFT,
                    condition: 'ORDERBYDESCsys_created_on',
                    groupByColumn: 'end_reason',
                    hideInlineEditing: true,
                    applicabilities: [
                        {
                            $id: Now.ID['a127b6bcdc5ecc435b6cf2df66022f4a'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
            ],
        },
        {
            $id: Now.ID['9e49e1f49f59de3a2a2692556aaa6894'],
            title: 'Best Runbook',
            order: 200,
            active: true,
            lists: [
                {
                    $id: Now.ID['1de848a7a416fe61dfe5250462e287b1'],
                    title: 'Runbook, best standard',
                    order: 100,
                    active: true,
                    table: SCORE,
                    columns: BEST_RUNBOOK,
                    fixedQuery: `mode=runbook^pace=standard${SEASON}`,
                    condition: 'ORDERBYDESCscore',
                    // A plain table of the best scores: nothing to tick, no count and no colors.
                    hideRowSelector: true,
                    hideSelectAll: true,
                    hideRowCount: true,
                    hideRecordCountBadge: true,
                    hideHighlightedValues: true,
                    hideListActions: true,
                    hideInlineEditing: true,
                    applicabilities: [
                        {
                            $id: Now.ID['4581b2b0299c29f387a16ce023b5f75f'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
                {
                    $id: Now.ID['5ce7e2d44336f3edec84a38298256f71'],
                    title: 'Runbook, best relaxed',
                    order: 200,
                    active: true,
                    table: SCORE,
                    columns: BEST_RUNBOOK,
                    fixedQuery: `mode=runbook^pace=relaxed${SEASON}`,
                    condition: 'ORDERBYDESCscore',
                    // A plain table of the best scores: nothing to tick, no count and no colors.
                    hideRowSelector: true,
                    hideSelectAll: true,
                    hideRowCount: true,
                    hideRecordCountBadge: true,
                    hideHighlightedValues: true,
                    hideListActions: true,
                    hideInlineEditing: true,
                    applicabilities: [
                        {
                            $id: Now.ID['b8d725c29830039fd22edc6c02c2186f'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
            ],
        },
        {
            $id: Now.ID['dd3d59d02aa13af573651e2f0c37f403'],
            title: 'Best Live Queue',
            order: 300,
            active: true,
            lists: [
                {
                    $id: Now.ID['76707cb62bb8b3cde5215e79d72dba37'],
                    title: 'Live Queue, best standard',
                    order: 100,
                    active: true,
                    table: SCORE,
                    columns: BEST_LIVE_QUEUE,
                    fixedQuery: `mode=live_queue^pace=standard${SEASON}`,
                    condition: 'ORDERBYDESCscore',
                    // A plain table of the best scores: nothing to tick, no count and no colors.
                    hideRowSelector: true,
                    hideSelectAll: true,
                    hideRowCount: true,
                    hideRecordCountBadge: true,
                    hideHighlightedValues: true,
                    hideListActions: true,
                    hideInlineEditing: true,
                    applicabilities: [
                        {
                            $id: Now.ID['4ae3723804bfa537dabc154bfeb57a6e'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
                {
                    $id: Now.ID['44da70a07cda70d6751ecac8d38e78f0'],
                    title: 'Live Queue, best relaxed',
                    order: 200,
                    active: true,
                    table: SCORE,
                    columns: BEST_LIVE_QUEUE,
                    fixedQuery: `mode=live_queue^pace=relaxed${SEASON}`,
                    condition: 'ORDERBYDESCscore',
                    // A plain table of the best scores: nothing to tick, no count and no colors.
                    hideRowSelector: true,
                    hideSelectAll: true,
                    hideRowCount: true,
                    hideRecordCountBadge: true,
                    hideHighlightedValues: true,
                    hideListActions: true,
                    hideInlineEditing: true,
                    applicabilities: [
                        {
                            $id: Now.ID['93c02347fae20af6edcf7eaa09acd27d'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
            ],
        },
        {
            $id: Now.ID['6bf06ee6fe49ec2528f6ce63a75f8507'],
            title: 'Plans',
            order: 400,
            active: true,
            lists: [
                {
                    $id: Now.ID['2790772876e2afb0fc0cbd053ec3c84a'],
                    title: 'My plans',
                    order: 100,
                    active: true,
                    table: PLAN,
                    columns: PLANS,
                    fixedQuery: `owner${ME}`,
                    condition: 'ORDERBYDESCsys_updated_on',
                    wordWrap: true,
                    highlightContentPattern: 'DNS',
                    applicabilities: [
                        {
                            $id: Now.ID['7059fd0ca5d180b67d13d26405c9c650'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
                {
                    $id: Now.ID['42d1adfda41f6fc407b3077ec6b4530d'],
                    title: 'Ready plans',
                    order: 200,
                    active: true,
                    table: PLAN,
                    columns: EVERY_PLAN,
                    fixedQuery: 'state=ready',
                    condition: 'ORDERBYDESCsys_updated_on',
                    wordWrap: true,
                    highlightContentPattern: 'DNS',
                    applicabilities: [
                        {
                            $id: Now.ID['a4f982537ae3dc27d45bb015f94323b3'],
                            active: true,
                            applicability: PLAYERS,
                        },
                    ],
                },
            ],
        },
        {
            $id: Now.ID['92f889daf8d7ab916cf69e1698be4412'],
            title: 'Lead',
            order: 500,
            active: true,
            lists: [
                {
                    $id: Now.ID['0376e5cbf3a0927f3a1103d3ebb1de63'],
                    title: 'All plans',
                    order: 100,
                    active: true,
                    table: PLAN,
                    columns: EVERY_PLAN,
                    condition: 'ORDERBYDESCsys_updated_on',
                    wordWrap: true,
                    highlightContentPattern: 'DNS',
                    hideOptionToSaveAs: true,
                    hideSharingButton: true,
                    applicabilities: [
                        {
                            $id: Now.ID['82244f3641cc466674aa5959325d3be6'],
                            active: true,
                            applicability: LEADS,
                        },
                    ],
                },
            ],
        },
    ],
})
