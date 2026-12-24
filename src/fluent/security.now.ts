import '@servicenow/sdk/global'
import { Acl, Role } from '@servicenow/sdk/core'

// A player may open the experience, play, save own scores and read all scores.
export const player = Role({
    name: 'x_906694_opsfloor.player',
    description: 'May open Ops Floor, play, save own scores and read all scores.',
    // canvas_user and template_read_global, by their fixed platform sys_ids, so that the install cannot link a role of the
    // same name. The second one is the platform's own role for people who use form templates, as on the tab Templates of a plan.
    containsRoles: ['8536f54bc713330072b211d4d8c26080', '1bc156f3771000101ecaff046910619e'],
})

// A lead is a player who may also open the Shift desk and retire shift plans.
export const lead = Role({
    name: 'x_906694_opsfloor.lead',
    description: 'May do all that a player may do, read all shift plans and retire them, and open the Shift desk.',
    containsRoles: [player],
})

// The experience. The name form for this scope is x.<company code>.<path>.*
Acl({
    $id: Now.ID['5c142b6d39964bf9be3448b4f9be9dca'],
    type: 'ux_route',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x.906694.ops-floor.*',
    roles: [player],
})

// The game page, x_906694_opsfloor_game.do
Acl({
    $id: Now.ID['0596186963b84e1e8e0137cacdcaedcb'],
    type: 'ui_page',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x_906694_opsfloor_game',
    roles: [player],
})

// The score API. api.now.ts enforces it on the API and on both routes.
export const apiAcl = Acl({
    $id: Now.ID['ae0adc08fdb146968b070158f9c1a206'],
    type: 'rest_endpoint',
    operation: 'execute',
    localOrExisting: 'Existing',
    name: 'x_906694_opsfloor_api',
    roles: [player],
})

// Players read scores. Only the score core on the server writes them.
Acl({
    $id: Now.ID['74059f7eefb546c69278704980557bd6'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_score',
    roles: [player],
})

Acl({
    $id: Now.ID['c0b3b6dc520f4339a5065a01088a720f'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_score',
    field: '*',
    roles: [player],
})

Acl({
    $id: Now.ID['925212972e71480eb09ac0290600fa5a'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_score',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['a44b34b72e5e4bc0b056e4c347e5f62f'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_score',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['a11801481610498c856d2830c5afc8dd'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_score',
    roles: ['admin'],
})

// Run rows are for admins and the score core only.
Acl({
    $id: Now.ID['6bb10c678f384d648298a046d523af27'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_run',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['b99c68688c484dacab7e778a47b070f1'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_run',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['bdaf1fef14be4f52bf76e3e8c356dedf'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_run',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['d4c5d1debc7441c9941965bc813bf91d'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_run',
    roles: ['admin'],
})

// ---- The native game ----

// Two pages are for leads only. The rule of one route replaces the wide rule above.
Acl({
    $id: Now.ID['0398c7c5b93e5ffb0e2960997ec878f6'],
    type: 'ux_route',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x.906694.ops-floor.shift-desk',
    roles: [lead],
})

Acl({
    $id: Now.ID['5d21bc5c0eac9d3f6ccbdb158cdfcb52'],
    type: 'ux_route',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x.906694.ops-floor.theme-check',
    roles: [lead],
})

// The Wallboard, an experience of its own.
Acl({
    $id: Now.ID['c084e1b4dc7a4e4ea817d16df63c391f'],
    type: 'ux_route',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x.906694.ops-floor-wallboard.*',
    roles: [player],
})

// Shift plans: a player reads ready and played plans and own plans, and changes only an own draft.
// A lead may write each plan, but the business rule on the table lets a lead only retire the plans of others.
Acl({
    $id: Now.ID['9931bc461c3a5932409752932c7c0bb3'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    condition: 'stateINready,played^ORownerDYNAMIC90d1921e5f510100a9ad2572f2b477fe^EQ',
    roles: [player],
})

Acl({
    $id: Now.ID['83ce2942aeea43d049005ed2de856540'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    roles: [lead],
})

Acl({
    $id: Now.ID['02422bcd741f5818876b8a9f6a49dd5e'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['a8675b698f604f7ee916c3c0633a4baa'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    roles: [player],
})

Acl({
    $id: Now.ID['252138b613d2e0d9cc415e3b05286c29'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    condition: 'state=draft^ownerDYNAMIC90d1921e5f510100a9ad2572f2b477fe^EQ',
    roles: [player],
})

Acl({
    $id: Now.ID['e126074b724a89f1dc811b57b0dcdae3'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    roles: [lead],
})

Acl({
    $id: Now.ID['c28bb67d57233b5085859d51e2e9a1ee'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['a14fefd1584b3a06e1161fc360dfcf29'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    condition: 'state=draft^ownerDYNAMIC90d1921e5f510100a9ad2572f2b477fe^EQ',
    roles: [player],
})

Acl({
    $id: Now.ID['7f7bc4f787c7a639ce642d74fd047a0a'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    roles: ['admin'],
})

// The fields of a plan. The business rule on the table sets the number and the owner of a new plan.
Acl({
    $id: Now.ID['970ecc8ca9e48969a2f059f855405e8d'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: '*',
    roles: [player],
})

Acl({
    $id: Now.ID['8e5091a7615203ac15d4a077e14f9598'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: '*',
    roles: [player],
})

Acl({
    $id: Now.ID['63118e0fbd7df4052fe97ac4eb15e7d8'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: '*',
    roles: [player],
})

Acl({
    $id: Now.ID['4bd8bb1a339e31b27af1d683209f5853'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'state',
    roles: [player],
})

Acl({
    $id: Now.ID['b7d884e037d1845302cd16b3fd87b2a4'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'owner',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['774e032d8031f80fef5452c73b39df06'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'number',
    roles: ['admin'],
})

// Sorting a plan list, and filters such as "contains". The read rule of a player has a condition, so the wide rule of the
// platform does not let a player sort by a column such as Mode or Pace. The rows that a player sees do not change.
// There is one rule for each column that a list, the Lobby or the Shift desk sorts or filters by. The name and the handover
// notes have none: they hold free text, and the count of a filter on them would tell what stands in the draft of somebody else.
// So a player cannot sort by Name. A lead reads every plan with no condition, so for a lead the wide rule is enough.
Acl({
    $id: Now.ID['1682f266593027c6d7b768dce56f8eec'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'mode',
    roles: [player],
})

Acl({
    $id: Now.ID['70791138054cc33e9da12a6f91963c98'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'pace',
    roles: [player],
})

Acl({
    $id: Now.ID['0ad93aad4d3310ad58219359acacde94'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'state',
    roles: [player],
})

Acl({
    $id: Now.ID['577c4b45a14f7c5097d011b06c1cfe08'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'seed',
    roles: [player],
})

Acl({
    $id: Now.ID['9d035855bdb5fb49d713bf6ac925917f'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'owner',
    roles: [player],
})

Acl({
    $id: Now.ID['d1bcca62fe8c31af8dd4ef61c7b94ce2'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'sys_created_on',
    roles: [player],
})

Acl({
    $id: Now.ID['fbeba7b79b8fffd7c465cd0b885421ce'],
    type: 'record',
    operation: 'query_range',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_plan',
    field: 'sys_updated_on',
    roles: [player],
})

// The ranked tries of the shift of the day are for admins and the server code, like the runs. With a read rule for players, the
// count of a filter such as "ended, and this player" would tell about a try that has no score.
Acl({
    $id: Now.ID['c774a38c3b8e781a8bec2540923adeb1'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_daily',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['97b842359b54c0aada63d1b8978d9b29'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_daily',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['c5d65059354b3a2776e70d1adeabfe84'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_daily',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['3f8552f3cf88064c9a8856089539a6e1'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_opsfloor_daily',
    roles: ['admin'],
})

// The search page of the game. The stock search part first asks a stock data broker for its list of sources, and the platform
// lets only agents run that broker. The knowledge app of the platform has the same two rules for its own roles.
Acl({
    $id: Now.ID['9bd8baf7eb19259656c2cd828acaf1f2'],
    type: 'ux_data_broker',
    operation: 'execute',
    localOrExisting: 'Existing',
    dataBroker: '7e7ece495fd9921087a2067660731365',
    roles: [player],
})

// Only the search setup of the game, and not the setups of other apps.
Acl({
    $id: Now.ID['2dd149b421c1f5b1c7e7ff0abd3a2ee8'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'sys_search_context_config',
    condition: 'sys_id=5e06092f1e2fd68c3a244c83d37ff4ed^EQ',
    roles: [player],
})
