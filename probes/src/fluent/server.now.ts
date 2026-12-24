import '@servicenow/sdk/global'
import { Acl, IntegerColumn, RestApi, ScriptInclude, StringColumn, ChoiceColumn, Table } from '@servicenow/sdk/core'
import { itemsRoute, saveRoute } from '../server/probe-core'

// The server side of round 2: two tables, their rights, one script include and one REST API. Only an admin may use them.
// scripts/server-ids.mjs makes the ids and prints them.

// P7. The unique index on run_id refuses a second row for the same run.
export const x_906694_ofprobe_save = Table({
    name: 'x_906694_ofprobe_save',
    label: 'Probe Save',
    display: 'number',
    accessibleFrom: 'package_private',
    actions: { read: false, create: false, update: false, delete: false },
    allowWebServiceAccess: false,
    createAccessControls: false,
    autoNumber: { prefix: 'OPS', number: 1000, numberOfDigits: 7 },
    schema: {
        number: StringColumn({ label: 'Number', maxLength: 40, readOnly: true, default: 'javascript:global.getNextObjNumberPadded();' }),
        run_id: StringColumn({ label: 'Run id', maxLength: 32, mandatory: true, readOnly: true, unique: true }),
        door: StringColumn({ label: 'Door', maxLength: 40 }),
    },
})

// P16. The page makes, changes and deletes its own rows. No row comes with the app.
export const x_906694_ofprobe_item = Table({
    name: 'x_906694_ofprobe_item',
    label: 'Probe Item',
    display: 'number',
    accessibleFrom: 'public',
    actions: { read: true, create: true, update: true, delete: true },
    allowWebServiceAccess: true,
    createAccessControls: false,
    autoNumber: { prefix: 'OPI', number: 1000, numberOfDigits: 7 },
    schema: {
        number: StringColumn({ label: 'Number', maxLength: 40, readOnly: true, default: 'javascript:global.getNextObjNumberPadded();' }),
        title: StringColumn({ label: 'Title', maxLength: 100 }),
        state: ChoiceColumn({
            label: 'State',
            choices: { draft: { label: 'Draft', sequence: 0 }, ready: { label: 'Ready', sequence: 1 } },
            default: 'draft',
        }),
        points: IntegerColumn({ label: 'Points' }),
    },
})

Acl({
    $id: Now.ID['36753d70d52ac1033a1dba74e484ebf6'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_save',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['5dff02f053a7b76af6ac00cfb4c9e27d'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_save',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['76ebac935ffa6450cccc3fea8e148f20'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_save',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['37bf8f64e89e77bedbf546689ff95426'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_save',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['40a2f32686f9cb73d2b1f97653f11b8c'],
    type: 'record',
    operation: 'read',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_item',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['54f14e4486c1d120e7b868ce56702aed'],
    type: 'record',
    operation: 'create',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_item',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['5d103a69edd7f0f59117f422afc153b5'],
    type: 'record',
    operation: 'write',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_item',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['d3b2a5088e16cd78b9449cf503d4f2b3'],
    type: 'record',
    operation: 'delete',
    localOrExisting: 'Existing',
    table: 'x_906694_ofprobe_item',
    roles: ['admin'],
})

export const probeApiAcl = Acl({
    $id: Now.ID['613bd586deceabb851922b8089fcf5a6'],
    type: 'rest_endpoint',
    operation: 'execute',
    localOrExisting: 'Existing',
    name: 'x_906694_ofprobe_api',
    roles: ['admin'],
})

// P8 and P7. The bridge from a broker to the module in src/server.
ScriptInclude({
    $id: Now.ID['a5c79c1914530ee16be5b706bb89811b'],
    name: 'OpsFloorProbeServer',
    apiName: 'x_906694_ofprobe.OpsFloorProbeServer',
    description: 'Lets the data brokers of the probes call the server code.',
    active: true,
    accessibleFrom: 'package_private',
    clientCallable: false,
    script: Now.include('../native/probe_core_include.js'),
})

// POST /api/x_906694_ofprobe/probe/saves/{run_id} and GET /api/x_906694_ofprobe/probe/items
RestApi({
    $id: Now.ID['35713a776fbe4a1666864558b83188e7'],
    name: 'Ops Floor Probe API',
    serviceId: 'probe',
    shortDescription: 'The REST door of probes P7 and P16.',
    active: true,
    consumes: 'application/json',
    produces: 'application/json',
    enforceAcl: [probeApiAcl],
    routes: [
        {
            $id: Now.ID['e900e013995893b7bd32bf678c97a9bd'],
            name: 'Save a run id',
            method: 'POST',
            path: '/saves/{run_id}',
            script: saveRoute,
            active: true,
            authentication: true,
            authorization: true,
            consumes: 'application/json',
            produces: 'application/json',
            enforceAcl: [probeApiAcl],
        },
        {
            $id: Now.ID['abcaa5c5c48f8a6c21451845a78ea97c'],
            name: 'First items',
            method: 'GET',
            path: '/items',
            script: itemsRoute,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [probeApiAcl],
        },
    ],
})
