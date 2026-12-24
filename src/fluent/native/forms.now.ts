import { Form, List, Record } from '@servicenow/sdk/core'

// How a score and a shift plan look: three views, the headers, the colours, and the rules that choose a view.
const SCORE = 'x_906694_opsfloor_score'
const PLAN = 'x_906694_opsfloor_plan'

// ---- views ----

const runbookView = Record({
    $id: Now.ID['b6ed2dc43724e9489c6a0fe22db3ddf9'],
    table: 'sys_ui_view',
    data: { name: 'ops_floor', title: 'Ops Floor' },
})
const queueView = Record({
    $id: Now.ID['a4b81a5b42f4d8b99663f13407cb71bd'],
    table: 'sys_ui_view',
    data: { name: 'ops_floor_queue', title: 'Ops Floor Live Queue' },
})
const newPlanView = Record({
    $id: Now.ID['16712e38691d02399298f6e9e2a05347'],
    table: 'sys_ui_view',
    data: { name: 'ops_floor_new', title: 'Ops Floor new plan' },
})

Form({
    table: SCORE,
    view: runbookView,
    sections: [
        {
            caption: 'Result',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'score', type: 'table_field' },
                        { field: 'end_reason', type: 'table_field' },
                        { field: 'player', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'mode', type: 'table_field' },
                        { field: 'pace', type: 'table_field' },
                        { field: 'plan', type: 'table_field' },
                    ],
                },
            ],
        },
        {
            caption: 'Changes',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'best_length', type: 'table_field' },
                        { field: 'changes_closed', type: 'table_field' },
                        { field: 'changes_failed', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'lost_by_adding', type: 'table_field' },
                        { field: 'backouts_saved', type: 'table_field' },
                    ],
                },
            ],
        },
        {
            caption: 'About this record',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'number', type: 'table_field' },
                        { field: 'sys_created_on', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'duration_ms', type: 'table_field' },
                        { field: 'facts_ok', type: 'table_field' },
                    ],
                },
            ],
        },
    ],
})

Form({
    table: SCORE,
    view: queueView,
    sections: [
        {
            caption: 'Result',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'score', type: 'table_field' },
                        { field: 'end_reason', type: 'table_field' },
                        { field: 'player', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'mode', type: 'table_field' },
                        { field: 'pace', type: 'table_field' },
                        { field: 'plan', type: 'table_field' },
                    ],
                },
            ],
        },
        {
            caption: 'Tickets',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'hours_finished', type: 'table_field' },
                        { field: 'budget_left', type: 'table_field' },
                        { field: 'tickets_closed', type: 'table_field' },
                        { field: 'tickets_lapsed', type: 'table_field' },
                        { field: 'worst_service', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'problems_fixed', type: 'table_field' },
                        { field: 'problems_escalated', type: 'table_field' },
                        { field: 'holds_pressed', type: 'table_field' },
                        { field: 'best_streak', type: 'table_field' },
                    ],
                },
            ],
        },
        {
            caption: 'About this record',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'number', type: 'table_field' },
                        { field: 'sys_created_on', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'duration_ms', type: 'table_field' },
                        { field: 'facts_ok', type: 'table_field' },
                    ],
                },
            ],
        },
    ],
})

Form({
    table: PLAN,
    view: runbookView,
    sections: [
        {
            caption: 'Shift plan',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'name', type: 'table_field' },
                        { field: 'mode', type: 'table_field' },
                        { field: 'pace', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'state', type: 'table_field' },
                        { field: 'owner', type: 'table_field' },
                        { field: 'seed', type: 'table_field' },
                    ],
                },
                {
                    layout: 'one-column',
                    elements: [
                        { field: 'handover', type: 'table_field' },
                        { type: 'formatter', formatterRef: 'Activities_Filtered' },
                    ],
                },
            ],
        },
    ],
})

// A new plan asks only for what a player must choose.
Form({
    table: PLAN,
    view: newPlanView,
    sections: [
        {
            caption: 'New shift plan',
            content: [
                {
                    layout: 'one-column',
                    elements: [
                        { field: 'name', type: 'table_field' },
                        { field: 'mode', type: 'table_field' },
                        { field: 'pace', type: 'table_field' },
                        { field: 'seed', type: 'table_field' },
                    ],
                },
            ],
        },
    ],
})

// ---- the shifts from a plan, as a tab of the plan page ----

List({
    table: SCORE,
    view: runbookView,
    columns: ['number', 'player', 'sys_created_on', 'mode', 'pace', 'score', 'end_reason'],
})
const planLists = Record({
    $id: Now.ID['e51574263b8f3c873c8b5733d6f1d90f'],
    table: 'sys_ui_related_list',
    data: { name: PLAN, view: runbookView },
})
Record({
    $id: Now.ID['46afb4b0438ad89ae75dfb3908e1580b'],
    table: 'sys_ui_related_list_entry',
    data: { list_id: planLists, related_list: 'x_906694_opsfloor_score.plan', position: 0 },
})

// ---- which view opens. These rules work only where a page names this configuration ----

const viewRules = Record({
    $id: Now.ID['9920a96d8933819b5a0e7f997d116c6b'],
    table: 'sys_ux_view_rules_configuration',
    data: { name: 'Ops Floor views', description: 'The view of a score follows its mode.' },
})
const byRunbook = Record({
    $id: Now.ID['0854680c6c5329971c4393c00b59a117'],
    table: 'sysrule_view_workspace',
    data: {
        name: 'Ops Floor: a Runbook score',
        table: SCORE,
        view: runbookView,
        condition: 'mode=runbook^EQ',
        order: 100,
        experience_restricted: true,
        active: true,
    },
})
const byQueue = Record({
    $id: Now.ID['0ab14f51496d15c52f0db5d934536222'],
    table: 'sysrule_view_workspace',
    data: {
        name: 'Ops Floor: a Live Queue score',
        table: SCORE,
        view: queueView,
        condition: 'mode=live_queue^EQ',
        order: 200,
        experience_restricted: true,
        active: true,
    },
})
Record({
    $id: Now.ID['a34b653cd2a6a9c2a7b9027efd68e225'],
    table: 'sys_ux_m2m_workspace_view_rule_ux_view_rule_config',
    data: { view_rules_configuration: viewRules, workspace_view_rule: byRunbook },
})
Record({
    $id: Now.ID['70430cc777458965f3da6fb2674c4311'],
    table: 'sys_ux_m2m_workspace_view_rule_ux_view_rule_config',
    data: { view_rules_configuration: viewRules, workspace_view_rule: byQueue },
})

// ---- headers ----

const headers = Record({
    $id: Now.ID['819d31a42b62053a900f790914c20390'],
    table: 'sys_ux_header_config',
    data: { name: 'Ops Floor headers' },
})
const scoreHeader = Record({
    $id: Now.ID['33c2dae8323edbae0e24e2113a359108'],
    table: 'sys_aw_form_header',
    data: {
        table: SCORE,
        primary_field: 'number',
        secondary_fields: 'player,mode,pace,score,end_reason',
        hide_tags: false,
        show_view_switcher: false,
        show_live_presence: true,
        order: 100,
        active: true,
    },
})
const planHeader = Record({
    $id: Now.ID['77e8dcf42ae22b0f0d907323e9083110'],
    table: 'sys_aw_form_header',
    data: {
        table: PLAN,
        primary_field: 'name',
        secondary_fields: 'number,mode,pace,state,owner',
        hide_tags: false,
        show_view_switcher: false,
        show_live_presence: true,
        order: 100,
        active: true,
    },
})
Record({
    $id: Now.ID['610b0a823e54d548c8a33b7435f7a7c2'],
    table: 'sys_ux_m2m_workspace_header_ux_header_config',
    data: { header_config: headers, workspace_form_header: scoreHeader },
})
Record({
    $id: Now.ID['7234629f9f9737c3b1929dcbd976fa54'],
    table: 'sys_ux_m2m_workspace_header_ux_header_config',
    data: { header_config: headers, workspace_form_header: planHeader },
})

// ---- colours of the end reason and of the plan state. The words stay, so no fact is in colour only ----

const colours = Record({
    $id: Now.ID['d08be4685dd2c65865c48fc8ab2910b9'],
    table: 'sys_ux_highlighted_value_config',
    data: { name: 'Ops Floor colours' },
})
const endReason = Record({
    $id: Now.ID['5e0c40aaa2fd45c835a38b411794d80d'],
    table: 'sys_highlighted_value',
    data: { table: SCORE, field: 'end_reason' },
})
const planState = Record({
    $id: Now.ID['3e35ca5cc67b4df00b69f73fb6b9fcbf'],
    table: 'sys_highlighted_value',
    data: { table: PLAN, field: 'state' },
})
Record({
    $id: Now.ID['39121b756778b620f9b68eb71c0a3084'],
    table: 'sys_ux_m2m_highlighted_value_config',
    data: { highlighted_value_config: colours, highlighted_value: endReason, order: 100 },
})
Record({
    $id: Now.ID['2b28df716e5cf0687cc214a4887c2a04'],
    table: 'sys_ux_m2m_highlighted_value_config',
    data: { highlighted_value_config: colours, highlighted_value: planState, order: 200 },
})
Record({
    $id: Now.ID['cee66d5b79332834f2ed178509b127f4'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: endReason,
        conditions: 'end_reason=all_changes_used^EQ',
        color: 'positive',
        status: 'positive',
        variant: 'secondary',
        show_icon: true,
        order: 100,
    },
})
Record({
    $id: Now.ID['b11ad140fe5865fe98b35d5ea492ac4c'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: endReason,
        conditions: 'end_reason=three_failed^EQ',
        color: 'critical',
        status: 'critical',
        variant: 'secondary',
        show_icon: true,
        order: 200,
    },
})
Record({
    $id: Now.ID['b0d0dca56f86529f9eb737514972fa52'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: endReason,
        conditions: 'end_reason=shift_complete^EQ',
        color: 'positive',
        status: 'positive',
        variant: 'secondary',
        show_icon: true,
        order: 300,
    },
})
Record({
    $id: Now.ID['4a4cde3f8138dbbc6a86b3d7f2669a80'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: endReason,
        conditions: 'end_reason=budget_spent^EQ',
        color: 'critical',
        status: 'critical',
        variant: 'secondary',
        show_icon: true,
        order: 400,
    },
})
Record({
    $id: Now.ID['cc43391952e8f329974a8db55ebef293'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: planState,
        conditions: 'state=draft^EQ',
        color: 'low',
        status: 'low',
        variant: 'secondary',
        show_icon: true,
        order: 100,
    },
})
Record({
    $id: Now.ID['e259ae2910448529944b6a842ce12d50'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: planState,
        conditions: 'state=ready^EQ',
        color: 'positive',
        status: 'positive',
        variant: 'secondary',
        show_icon: true,
        order: 200,
    },
})
Record({
    $id: Now.ID['471ffc1ad4ea77653ef078c705ba01dd'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: planState,
        conditions: 'state=played^EQ',
        color: 'info',
        status: 'info',
        variant: 'secondary',
        show_icon: true,
        order: 300,
    },
})
Record({
    $id: Now.ID['513c42ecf0275943d44045924ee6996e'],
    table: 'sys_highlighted_value_condition',
    data: {
        highlighted_value: planState,
        conditions: 'state=retired^EQ',
        color: 'moderate',
        status: 'moderate',
        variant: 'secondary',
        show_icon: true,
        order: 400,
    },
})

// ---- templates of a shift plan, for the tab Templates of the Shift plan page ----
// The stock read rule asks for a template that is for everybody, and for its role.

Record({
    $id: Now.ID['a410ed4fdf181327aa9403dd0c380bb6'],
    table: 'sys_template',
    data: {
        name: 'Monday morning',
        short_description: 'A quiet start of the week: Runbook, with more time.',
        table: PLAN,
        template: 'name=Monday morning^mode=runbook^pace=relaxed^handover=Start slowly. Say the names of the services in your head.^EQ',
        roles: 'x_906694_opsfloor.player',
        user: '',
        groups: '',
        global: true,
        active: true,
        show_on_template_bar: true,
    },
})

Record({
    $id: Now.ID['c570852df86993ffe0fdb8bb673878d9'],
    table: 'sys_template',
    data: {
        name: 'Patch night',
        short_description: 'A busy night: Live Queue, at the normal pace.',
        table: PLAN,
        template: 'name=Patch night^mode=live_queue^pace=standard^handover=Leave the squares with HOLD alone. That work is planned.^EQ',
        roles: 'x_906694_opsfloor.player',
        user: '',
        groups: '',
        global: true,
        active: true,
        show_on_template_bar: true,
    },
})
