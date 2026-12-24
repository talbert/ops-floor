import '@servicenow/sdk/global'
import { Acl, Role } from '@servicenow/sdk/core'

// The one role of the game: open the experience, play, save own scores, read all scores.
export const player = Role({
    name: 'x_906694_opsfloor.player',
    description: 'May open Ops Floor, play, save own scores and read all scores.',
    // canvas_user, by its fixed platform sys_id, so that the install cannot link a role of the same name.
    containsRoles: ['8536f54bc713330072b211d4d8c26080'],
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

// Players read scores. Only the REST scripts write them.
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

// Run rows are for admins and the REST scripts only.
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
