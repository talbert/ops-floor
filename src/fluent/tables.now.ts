import '@servicenow/sdk/global'
import {
    BooleanColumn,
    BusinessRule,
    ChoiceColumn,
    DateTimeColumn,
    GenericColumn,
    IntegerColumn,
    ReferenceColumn,
    StringColumn,
    Table,
} from '@servicenow/sdk/core'
import { guardPlan } from '../server/plan-rules'

// One row for each run id that the server issues. Only the score core on the server uses this table.
export const x_906694_opsfloor_run = Table({
    name: 'x_906694_opsfloor_run',
    label: 'Ops Floor Run',
    display: 'number',
    accessibleFrom: 'package_private',
    actions: { read: false, create: false, update: false, delete: false },
    allowWebServiceAccess: false,
    createAccessControls: false,
    autoNumber: { prefix: 'OFR', number: 1000, numberOfDigits: 7 },
    schema: {
        number: StringColumn({
            label: 'Number',
            maxLength: 40,
            readOnly: true,
            default: 'javascript:global.getNextObjNumberPadded();',
        }),
        run_id: StringColumn({ label: 'Run id', maxLength: 32, mandatory: true, readOnly: true, unique: true }),
        player: ReferenceColumn({ label: 'Player', referenceTable: 'sys_user', mandatory: true, readOnly: true }),
        mode: ChoiceColumn({
            label: 'Mode',
            choices: { runbook: { label: 'Runbook', sequence: 0 }, live_queue: { label: 'Live Queue', sequence: 1 } },
        }),
        pace: ChoiceColumn({
            label: 'Pace',
            choices: { standard: { label: 'Standard', sequence: 0 }, relaxed: { label: 'Relaxed', sequence: 1 } },
        }),
        seed: IntegerColumn({ label: 'Seed' }),
        started_at: DateTimeColumn({ label: 'Started at' }),
        plan: ReferenceColumn({ label: 'Shift plan', referenceTable: 'x_906694_opsfloor_plan' }),
    },
})

// One row for each finished run. The unique index on run_id refuses a second row for the same run.
export const x_906694_opsfloor_score = Table({
    name: 'x_906694_opsfloor_score',
    label: 'Ops Floor Score',
    display: 'number',
    accessibleFrom: 'public',
    actions: { read: true, create: false, update: false, delete: false },
    allowWebServiceAccess: true,
    createAccessControls: false,
    autoNumber: { prefix: 'OFS', number: 1000, numberOfDigits: 7 },
    schema: {
        number: StringColumn({
            label: 'Number',
            maxLength: 40,
            readOnly: true,
            default: 'javascript:global.getNextObjNumberPadded();',
        }),
        run_id: StringColumn({ label: 'Run id', maxLength: 32, mandatory: true, readOnly: true, unique: true }),
        player: ReferenceColumn({ label: 'Player', referenceTable: 'sys_user', readOnly: true }),
        mode: ChoiceColumn({
            label: 'Mode',
            choices: { runbook: { label: 'Runbook', sequence: 0 }, live_queue: { label: 'Live Queue', sequence: 1 } },
        }),
        pace: ChoiceColumn({
            label: 'Pace',
            choices: { standard: { label: 'Standard', sequence: 0 }, relaxed: { label: 'Relaxed', sequence: 1 } },
        }),
        score: IntegerColumn({ label: 'Score' }),
        best_length: IntegerColumn({ label: 'Longest runbook' }),
        hours_finished: IntegerColumn({ label: 'Hours finished' }),
        budget_left: IntegerColumn({ label: 'Budget left' }),
        end_reason: ChoiceColumn({
            label: 'End reason',
            choices: {
                all_changes_used: { label: 'All changes used', sequence: 0 },
                three_failed: { label: 'Three failed changes', sequence: 1 },
                shift_complete: { label: 'Shift complete', sequence: 2 },
                budget_spent: { label: 'Error budget spent', sequence: 3 },
            },
        }),
        duration_ms: IntegerColumn({ label: 'Play time (ms)' }),
        engine_version: IntegerColumn({ label: 'Engine version' }),
        plan: ReferenceColumn({ label: 'Shift plan', referenceTable: 'x_906694_opsfloor_plan' }),
        // The facts of the run. They are empty on old rows and on rows of the framed game, so a chart of facts
        // must ask for facts_ok=true.
        facts_ok: BooleanColumn({ label: 'Facts fit the score' }),
        changes_closed: IntegerColumn({ label: 'Changes closed' }),
        changes_failed: IntegerColumn({ label: 'Changes failed' }),
        lost_by_adding: IntegerColumn({ label: 'Points lost by adding steps' }),
        backouts_saved: IntegerColumn({ label: 'Points saved by backing out' }),
        tickets_closed: IntegerColumn({ label: 'Tickets closed' }),
        tickets_lapsed: IntegerColumn({ label: 'Tickets lapsed' }),
        holds_pressed: IntegerColumn({ label: 'Holds pressed' }),
        problems_fixed: IntegerColumn({ label: 'Problems fixed' }),
        problems_escalated: IntegerColumn({ label: 'Problems that became major' }),
        best_streak: IntegerColumn({ label: 'Best streak' }),
        worst_service: ChoiceColumn({
            label: 'Worst service',
            choices: {
                website: { label: 'Website', sequence: 0 },
                email: { label: 'Email', sequence: 1 },
                payroll: { label: 'Payroll', sequence: 2 },
                service_desk: { label: 'Service Desk', sequence: 3 },
                server: { label: 'Web Server', sequence: 4 },
                dns: { label: 'DNS', sequence: 5 },
                database: { label: 'Database', sequence: 6 },
                sign_in: { label: 'Sign-in', sequence: 7 },
                power: { label: 'Power', sequence: 8 },
                network: { label: 'Network', sequence: 9 },
                storage: { label: 'Storage', sequence: 10 },
                directory: { label: 'Directory', sequence: 11 },
            },
        }),
    },
})

// A mode and pace that a player can name, share and play again. A plan with a seed is for practice only.
// The pages write plans with the rights of the player, so the access rules in security.now.ts protect them.
export const x_906694_opsfloor_plan = Table({
    name: 'x_906694_opsfloor_plan',
    label: 'Ops Floor Shift Plan',
    display: 'name',
    audit: true,
    accessibleFrom: 'public',
    actions: { read: true, create: true, update: true, delete: true },
    allowWebServiceAccess: true,
    createAccessControls: false,
    autoNumber: { prefix: 'OFP', number: 1000, numberOfDigits: 7 },
    schema: {
        number: StringColumn({
            label: 'Number',
            maxLength: 40,
            readOnly: true,
            default: 'javascript:global.getNextObjNumberPadded();',
        }),
        name: StringColumn({ label: 'Name', maxLength: 100, mandatory: true }),
        mode: ChoiceColumn({
            label: 'Mode',
            mandatory: true,
            default: 'runbook',
            choices: { runbook: { label: 'Runbook', sequence: 0 }, live_queue: { label: 'Live Queue', sequence: 1 } },
        }),
        pace: ChoiceColumn({
            label: 'Pace',
            mandatory: true,
            default: 'standard',
            choices: { standard: { label: 'Standard', sequence: 0 }, relaxed: { label: 'Relaxed', sequence: 1 } },
        }),
        seed: IntegerColumn({ label: 'Practice seed' }),
        state: ChoiceColumn({
            label: 'State',
            default: 'draft',
            choices: {
                draft: { label: 'Draft', sequence: 0 },
                ready: { label: 'Ready', sequence: 1 },
                played: { label: 'Played', sequence: 2 },
                retired: { label: 'Retired', sequence: 3 },
            },
        }),
        owner: ReferenceColumn({ label: 'Owner', referenceTable: 'sys_user', readOnly: true }),
        handover: GenericColumn({ label: 'Handover notes', columnType: 'journal_input', maxLength: 4000 }),
    },
})

// An access rule cannot see the new value of a field. This rule sets the owner and the number, and keeps a plan as its owner made it.
BusinessRule({
    $id: Now.ID['eccdead1799c7d6d8bd8b362f3f98778'],
    name: 'Ops Floor: check a shift plan',
    table: 'x_906694_opsfloor_plan',
    when: 'before',
    action: ['insert', 'update'],
    order: 100,
    active: true,
    script: guardPlan,
    description: 'Sets the owner of a new plan from the session, and its number. Only a lead may retire a plan. Only the owner may change a draft, and nobody but an admin changes a plan after that.',
})
