import '@servicenow/sdk/global'
import { Acl, Record, ScriptInclude } from '@servicenow/sdk/core'
import { player } from '../security.now'

// The data brokers of the native pages: start_run, save_score, my_numbers, daily, daily_note, compare_shifts and plan_cards.
// Call the first two with EXECUTE, and the others with REFRESH. compare_shifts and plan_cards also run by themselves when an
// input changes.
//
// Answer of start_run and save_score, in event.payload.data.output of the event "operation succeeded":
//   { ok: true, round, data } or { ok: false, round, code, message }
// The refusal practice_plan of start_run also has the seed of the plan.
// Answer of my_numbers, in the output of the resource: { result: { shifts, shifts_this_week, modes } }
// Answer of compare_shifts, in the output of the resource: { data: { GlideRecord_Query: { x_906694_opsfloor_score: { _results } } } }
// Answer of plan_cards, in "cards" of the resource: a list of { sys_id, name, number, mode, pace, seed, state }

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

    noteDaily(input) {
        const { noteDailyForPage } = require('x_906694_opsfloor/ops-floor/1.0.0/src/server/score-api.ts');
        return noteDailyForPage(input);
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
    { "name": "plan", "label": "Shift plan", "description": "The sys_id of a shift plan without a seed, daily-2026-12-24 for the shift of that day, or empty", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" },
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

Record({
    $id: Now.ID['c28ddaf9793a6947fa47719787e24030'],
    table: 'sys_ux_data_broker_transform',
    data: {
        name: 'Ops Floor Daily note',
        api_name: 'x_906694_opsfloor.Ops Floor Daily note',
        description: 'Says that the board of a ranked try has opened, or ends the try without a score.',
        schema_version: '1.0.0',
        private: false,
        mutates_server_data: true,
        required_translations: `[]`,
        props: `[
    { "name": "run_id", "label": "Run id", "description": "From the answer of Ops Floor Start run. Empty means the try of today", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" },
    { "name": "note", "label": "Note", "description": "opened or left", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "" },
    { "name": "round", "label": "Round", "description": "Comes back in the answer", "readOnly": false, "fieldType": "number", "mandatory": true, "defaultValue": 0 }
]`,
        script: `function transform(input) {
    return new OpsFloorServer().noteDaily(input);
}`,
    },
})

Record({
    $id: Now.ID['7538e761a56c1f13a067f6a1193368b8'],
    table: 'sys_ux_data_broker_rest',
    data: {
        name: 'Ops Floor Daily shift',
        api_name: 'x_906694_opsfloor.Ops Floor Daily shift',
        description: 'The shift of the day, its results, and the own try of the player.',
        schema_version: '1.0.0',
        private: false,
        mutates_server_data: false,
        required_translations: `[]`,
        props: `[]`,
        api_url: '/api/x_906694_opsfloor/game/daily',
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

Acl({
    $id: Now.ID['f1e7bf67a7e23bec8e23225c9b4171e3'],
    type: 'ux_data_broker',
    operation: 'execute',
    localOrExisting: 'Existing',
    dataBroker: 'c28ddaf9793a6947fa47719787e24030',
    roles: [player],
})

Acl({
    $id: Now.ID['d4a665de3830d9b2bda717c0c2250d50'],
    type: 'ux_data_broker',
    operation: 'execute',
    localOrExisting: 'Existing',
    dataBroker: '7538e761a56c1f13a067f6a1193368b8',
    roles: [player],
})

// ---- reads of the pages ----

// The table rules protect the data of a GraphQL broker. An execute rule on it would do nothing.
Record({
    $id: Now.ID['cdc9f748e80d9e9c9225e22818e907b6'],
    table: 'sys_ux_data_broker_graphql',
    data: {
        name: 'Ops Floor Compare shifts',
        api_name: 'x_906694_opsfloor.Ops Floor Compare shifts',
        description: 'Two scores with their player, plan and facts, in one call.',
        schema_version: '1.0.0',
        type: 'query',
        private: false,
        use_record_domain: false,
        mutates_server_data: false,
        required_translations: `[]`,
        props: `[
    { "name": "queryConditions", "label": "Which scores", "description": "An encoded query of two sys_ids", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "sys_id=-1" }
]`,
        query: `query($queryConditions: String!) {
    GlideRecord_Query {
        x_906694_opsfloor_score(queryConditions: $queryConditions, pagination: {limit: 2}) {
            _results {
                sys_id { value }
                number { value displayValue }
                player { value displayValue }
                plan { value displayValue }
                score { value displayValue }
                end_reason { value displayValue }
                mode { value displayValue }
                pace { value displayValue }
                best_length { value displayValue }
                changes_closed { value displayValue }
                changes_failed { value displayValue }
                lost_by_adding { value displayValue }
                backouts_saved { value displayValue }
                hours_finished { value displayValue }
                budget_left { value displayValue }
                tickets_closed { value displayValue }
                tickets_lapsed { value displayValue }
                holds_pressed { value displayValue }
                problems_fixed { value displayValue }
                problems_escalated { value displayValue }
                best_streak { value displayValue }
                worst_service { value displayValue }
            }
        }
    }
}`,
        script: `(function buildQuery(query, inputs) {
    var qb = new GraphQLQueryBuilder(query, inputs);
    return qb;
})(query, inputs);`,
    },
})

Record({
    $id: Now.ID['d4a482a46246632069b39178072049ab'],
    table: 'sys_ux_data_broker_graphql',
    data: {
        name: 'Ops Floor Plan rows',
        api_name: 'x_906694_opsfloor.Ops Floor Plan rows',
        description: 'The newest shift plans that fit a query. It is a step of Ops Floor Plan cards.',
        schema_version: '1.0.0',
        type: 'query',
        private: false,
        use_record_domain: false,
        mutates_server_data: false,
        required_translations: `[]`,
        props: `[
    { "name": "queryConditions", "label": "Which plans", "description": "An encoded query", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "state=ready" }
]`,
        query: `query($queryConditions: String!) {
    GlideRecord_Query {
        x_906694_opsfloor_plan(queryConditions: $queryConditions, pagination: {limit: 10}) {
            _results {
                sys_id { value }
                name { value }
                number { value }
                mode { value }
                pace { value }
                seed { value }
                state { value }
            }
        }
    }
}`,
        script: `(function buildQuery(query, inputs) {
    var qb = new GraphQLQueryBuilder(query, inputs);
    return qb;
})(query, inputs);`,
    },
})

// A Scriptlet is plain script with no Glide. It only gives a value another shape.
Record({
    $id: Now.ID['d843978a841b5fda9314050214c186fc'],
    table: 'sys_ux_data_broker_scriptlet',
    data: {
        name: 'Ops Floor Plan filter',
        api_name: 'x_906694_opsfloor.Ops Floor Plan filter',
        description: 'Takes the plans out of a GraphQL answer. The plans of the chosen mode and pace come first.',
        schema_version: '1.0.0',
        private: false,
        mutates_server_data: false,
        required_translations: `[]`,
        props: `[
    { "name": "plans", "label": "Plans", "description": "The answer of Ops Floor Plan rows", "readOnly": false, "fieldType": "json", "mandatory": true, "defaultValue": "" },
    { "name": "mode", "label": "Mode", "description": "runbook or live_queue", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" },
    { "name": "pace", "label": "Pace", "description": "standard or relaxed", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" }
]`,
        script: `function transform(input) {
    var answer = input.plans || {};
    var tables = (answer.data || answer).GlideRecord_Query || {};
    var found = (tables.x_906694_opsfloor_plan || {})._results || [];
    var NAMES = ['sys_id', 'name', 'number', 'mode', 'pace', 'seed', 'state'];
    var plans = found.map(function (row, place) {
        var plan = {};
        NAMES.forEach(function (name) { plan[name] = (row[name] && row[name].value) || ''; });
        return { plan: plan, place: place, fit: (plan.mode === input.mode ? 2 : 0) + (plan.pace === input.pace ? 1 : 0) };
    });
    plans.sort(function (a, b) { return b.fit - a.fit || a.place - b.place; });
    return plans.map(function (one) { return one.plan; });
}`,
    },
})

// Two steps in one resource: read the plans, then put the ones that fit the choice first.
Record({
    $id: Now.ID['4e125b17086e9186dfeae379160421dd'],
    table: 'sys_ux_data_broker_composite',
    data: {
        name: 'Ops Floor Plan cards',
        api_name: 'x_906694_opsfloor.Ops Floor Plan cards',
        description: 'The shift plans that a player can pick, for the mode and the pace of the choice.',
        schema_version: '1.0.0',
        private: false,
        required_translations: `[]`,
        operations: `[]`,
        props: `[
    { "name": "query", "label": "Which plans", "description": "An encoded query", "readOnly": false, "fieldType": "string", "mandatory": true, "defaultValue": "state=ready" },
    { "name": "mode", "label": "Mode", "description": "runbook or live_queue", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" },
    { "name": "pace", "label": "Pace", "description": "standard or relaxed", "readOnly": false, "fieldType": "string", "mandatory": false, "defaultValue": "" }
]`,
        data_drivers: `{
    "planRows": {
        "definition": { "id": "d4a482a46246632069b39178072049ab", "type": "GRAPHQL" },
        "elementId": "planRows",
        "elementLabel": "Plan rows",
        "inputValues": { "queryConditions": { "type": "BROKER_INTERNAL_INPUT_BINDING", "binding": { "address": ["query"] } } }
    },
    "cards": {
        "definition": { "id": "d843978a841b5fda9314050214c186fc", "type": "SCRIPTLET" },
        "elementId": "cards",
        "elementLabel": "Plan filter",
        "inputValues": {
            "plans": { "type": "BROKER_INTERNAL_STATE_BINDING", "binding": { "address": ["planRows", "output"] } },
            "mode": { "type": "BROKER_INTERNAL_INPUT_BINDING", "binding": { "address": ["mode"] } },
            "pace": { "type": "BROKER_INTERNAL_INPUT_BINDING", "binding": { "address": ["pace"] } }
        }
    }
}`,
        output_properties: `[
    { "name": "cards", "label": "Cards", "description": "The plans, best fit first", "origin": { "type": "data", "id": "cards" } }
]`,
    },
})
