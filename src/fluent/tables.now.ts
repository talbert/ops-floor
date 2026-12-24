import '@servicenow/sdk/global'
import { ChoiceColumn, DateTimeColumn, IntegerColumn, ReferenceColumn, StringColumn, Table } from '@servicenow/sdk/core'

// One row for each run id that the server issues. Only the REST scripts use this table.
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
    },
})
