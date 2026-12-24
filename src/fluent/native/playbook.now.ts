import { ActivityDefinitions, PlaybookDefinition, PlaybookTriggerTypes, wfa } from '@servicenow/sdk/automation'
import { Record } from '@servicenow/sdk/core'
import { x_906694_opsfloor_plan } from '../tables.now'

// "Prepare a shift": five cards for a new draft plan, on the Prepare tab of the plan page.
// An install brings it as a draft. A person must open it in Workflow Studio and publish it.
const PLAN = 'x_906694_opsfloor_plan'
const ONCE = 'RUN_ONLY_ONCE'

// The way the page shows the cards.
Record({
    $id: Now.ID['9c12afc01e6c337feff2283523db7824'],
    table: 'sys_playbook_experience',
    data: { name: 'Ops Floor: prepare a shift' },
})
// All cards show from the start with their state, and the first open one is unfolded.
Record({
    $id: Now.ID['45c4b81b875a0c179da8cf8ec38e88ee'],
    table: 'sys_playbook_experience_configuration',
    data: {
        playbook_experience: '9c12afc01e6c337feff2283523db7824',
        assigned_to_field: 'owner',
        pending_activity_display: 'SHOW_ALL',
        max_form_fields_on_card: 4,
        expand_first_prioritized_card: true,
        stage_visibility: 'HIDE_STAGES_WITH_NO_ACTIVITIES',
        show_activity_state: true,
        show_automated_manual_indicator: false,
        inaccessible_data_visibility: 'HIDE_INACCESSIBLE_DATA',
        order: 100,
        active: true,
    },
})

PlaybookDefinition(
    {
        $id: Now.ID['99cfdb987d54786ef4fe3643e75003fc'],
        label: 'Ops Floor: prepare a shift',
        name: 'ops_floor_prepare_a_shift',
        description: 'Five cards that make a draft plan ready.',
        parentTable: PLAN,
    },
    {
        triggers: [
            wfa.playbook.trigger(
                PlaybookTriggerTypes.RecordCreate,
                { $id: Now.ID['cbade8bd66bd7cee7df648d0847d0257'], label: 'A new draft plan' },
                { table: PLAN, condition: 'state=draft' }
            ),
        ],
    },
    {
        lanes: (params) => ({
            prepare: wfa.playbook.lane({
                config: {
                    $id: Now.ID['fcd5719a8a0eeed1cc8efe0e151b8602'],
                    label: 'Prepare',
                    order: 1,
                    startRule: wfa.playbook.run.Immediately(),
                    restartRule: ONCE,
                },
                activities: () => {
                    const look = wfa.playbook.activity(
                        ActivityDefinitions.Core.Instruction,
                        {
                            $id: Now.ID['3bd039262134f5c11efe75e084da63ef'],
                            label: 'Read about the mode and the pace',
                            order: 1,
                            startRule: wfa.playbook.run.Immediately(),
                            restartRule: ONCE,
                        },
                        {
                            message:
                                'Runbook tests memory. Live Queue tests speed. In a relaxed shift, all times are half as long again.',
                            wait: 'yes',
                        }
                    )
                    const choose = wfa.playbook.activity(
                        ActivityDefinitions.Core.RecordForm,
                        {
                            $id: Now.ID['97e5553af0d48b8f02f3b71bc1e71f62'],
                            label: 'Choose the mode and the pace',
                            order: 2,
                            startRule: wfa.playbook.run.After(look),
                            restartRule: ONCE,
                        },
                        {},
                        {
                            title: 'Mode and pace',
                            description: 'Choose here and press Save.',
                            associated_table: PLAN,
                            associated_record: wfa.playbook.dataPill(params.parentRecord),
                            form_fields: 'mode,pace',
                            show_sla: false,
                            show_checklist: false,
                        }
                    )
                    const note = wfa.playbook.activity(
                        ActivityDefinitions.Core.Instruction,
                        {
                            $id: Now.ID['b6d9501519a13685890d181160e38cdc'],
                            label: 'Write a handover note',
                            order: 3,
                            startRule: wfa.playbook.run.After(choose),
                            restartRule: ONCE,
                        },
                        {
                            message: 'Say what the next player should know. Write it in Handover notes, on the Details tab.',
                            wait: 'yes',
                        }
                    )
                    const practice = wfa.playbook.activity(
                        ActivityDefinitions.Core.RecordForm,
                        {
                            $id: Now.ID['543d3a2c2f8e6a2bb43ab16fb0c00077'],
                            label: 'Practice or a real shift',
                            order: 4,
                            startRule: wfa.playbook.run.After(note),
                            restartRule: ONCE,
                        },
                        {},
                        {
                            title: 'Practice seed',
                            description: 'With a seed, each run of the plan is the same and no score is saved. Leave it empty for a shift that counts.',
                            associated_table: PLAN,
                            associated_record: wfa.playbook.dataPill(params.parentRecord),
                            form_fields: 'seed',
                            show_sla: false,
                            show_checklist: false,
                        }
                    )
                    const ready = wfa.playbook.activity(
                        ActivityDefinitions.Core.UpdateRecord,
                        {
                            $id: Now.ID['e114f5aaa799653056f99bd6f8f84da8'],
                            label: 'Make the plan ready',
                            order: 5,
                            startRule: wfa.playbook.run.After(practice),
                            restartRule: ONCE,
                        },
                        {
                            table_name: x_906694_opsfloor_plan.name,
                            record: wfa.playbook.dataPill(params.parentRecord),
                            values: TemplateValue({ state: 'ready' }),
                        }
                    )
                    return { look: look, choose: choose, note: note, practice: practice, ready: ready }
                },
            }),
        }),
    }
)
