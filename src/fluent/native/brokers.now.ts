import '@servicenow/sdk/global'
import { Acl, Record, ScriptInclude } from '@servicenow/sdk/core'
import { player } from '../security.now'

// The data brokers of the native pages: start_run, save_score and my_numbers.
// Call the first two with EXECUTE, and my_numbers with REFRESH.
//
// Answer of start_run and save_score, in event.payload.data.output of the event "operation succeeded":
//   { ok: true, round, data } or { ok: false, round, code, message }
// The refusal practice_plan of start_run also has the seed of the plan.
// Answer of my_numbers, in the output of the resource: { result: { shifts, shifts_this_week, modes } }

// The bridge from a broker to the shared code in src/server. No stock Transform broker loads a module itself, and
// stock script includes do. The path holds the name and version of package.json. A test checks that they agree.
ScriptInclude({
    $id: Now.ID['be2f8f145b292ae9afdf8b783aa9dd8f'],
    name: 'OpsFloorServer',
    apiName: 'x_906694_opsfloor.OpsFloorServer',
    description: 'Lets the data brokers of Ops Floor call the score code.',
    active: true,
    accessibleFrom: 'package_private',
    clientCallable: false,
    script: `class OpsFloorServer {
    startRun(input) {
        const { startRunForPage } = require('x_906694_opsfloor/ops-floor/1.0.0/src/server/score-api.ts');
        return startRunForPage(input);
    }

    saveScore(input) {
        const { saveScoreForPage } = require('x_906694_opsfloor/ops-floor/1.0.0/src/server/score-api.ts');
        return saveScoreForPage(input);
    }
}`,
})

Record({
    $id: Now.ID['bcc6aa3ede2503cd4cd3268554454b03'],
    table: 'sys_ux_data_broker_transform',
    data: {
        name: 'Ops Floor Start run',
        api_name: 'x_906694_opsfloor.Ops Floor Start run',
        description: 'Issues a run id and a seed for one run of the signed in player.',
        schema_version: '1.0.0',
        private: false,
        mutates_server_data: true,
        required_translations: `[]`,
        props: `[
    { "name": "mode", "label": "Mode", "description": "runbook or live_queue", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "" },
    { "name": "pace", "label": "Pace", "description": "standard or relaxed", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "" },
    { "name": "plan", "label": "Shift plan", "description": "The sys_id of a shift plan without a seed, or empty", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" },
    { "name": "round", "label": "Round", "description": "Comes back in the answer", "readOnly": false, "fieldType": "number", "mandatory": true, "defaultValue": 0 }
]`,
        script: `function transform(input) {
    return new OpsFloorServer().startRun(input);
}`,
    },
})

Record({
    $id: Now.ID['e1822f10f614aa70ec58382224d4869b'],
    table: 'sys_ux_data_broker_transform',
    data: {
        name: 'Ops Floor Save score',
        api_name: 'x_906694_opsfloor.Ops Floor Save score',
        description: 'Saves the score of a finished run, once. A repeat returns the stored score.',
        schema_version: '1.0.0',
        private: false,
        mutates_server_data: true,
        required_translations: `[]`,
        props: `[
    { "name": "run_id", "label": "Run id", "description": "From the answer of Ops Floor Start run", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "" },
    { "name": "score", "label": "Score", "description": "The seven fields of the score", "readOnly": false, "fieldType": "json", "mandatory": true, "defaultValue": "" },
    { "name": "facts", "label": "Facts", "description": "The eleven facts of the run, for charts, or empty", "readOnly": false, "fieldType": "json", "mandatory": false, "defaultValue": "" },
    { "name": "round", "label": "Round", "description": "Comes back in the answer", "readOnly": false, "fieldType": "number", "mandatory": true, "defaultValue": 0 }
]`,
        script: `function transform(input) {
    return new OpsFloorServer().saveScore(input);
}`,
    },
})

Record({
    $id: Now.ID['b6d2b624841c7268e2b1095a856cb4b9'],
    table: 'sys_ux_data_broker_rest',
    data: {
        name: 'Ops Floor My numbers',
        api_name: 'x_906694_opsfloor.Ops Floor My numbers',
        description: 'Shifts, best and latest scores of the signed in player.',
        schema_version: '1.0.0',
        private: false,
        mutates_server_data: false,
        required_translations: `[]`,
        props: `[]`,
        api_url: '/api/x_906694_opsfloor/game/numbers',
        http_method: 'GET',
    },
})

// A Transform or REST broker runs for nobody without an execute rule whose name is the sys_id of the broker.
Acl({
    $id: Now.ID['6627fc51955b92d1851d956449b4332f'],
    type: 'ux_data_broker',
    operation: 'execute',
    localOrExisting: 'Existing',
    dataBroker: 'bcc6aa3ede2503cd4cd3268554454b03',
    roles: [player],
})

Acl({
    $id: Now.ID['0f305842032fa1f7798cde324c34e3bd'],
    type: 'ux_data_broker',
    operation: 'execute',
    localOrExisting: 'Existing',
    dataBroker: 'e1822f10f614aa70ec58382224d4869b',
    roles: [player],
})

Acl({
    $id: Now.ID['c5a7c36522f1f0bc3d767b03a7f4b516'],
    type: 'ux_data_broker',
    operation: 'execute',
    localOrExisting: 'Existing',
    dataBroker: 'b6d2b624841c7268e2b1095a856cb4b9',
    roles: [player],
})
