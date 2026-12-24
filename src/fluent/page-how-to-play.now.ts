import '@servicenow/sdk/global'
import { Record } from '@servicenow/sdk/core'

// How to play: headings and text only.
// Page JSON is text: keep every key, and run the page checks in README.md after an edit.

Record({
    $id: Now.ID['31606873d2424864b28aa8009a221b75'],
    table: 'sys_ux_screen_type',
    data: {
        name: 'Ops Floor How to play',
    },
})

Record({
    $id: Now.ID['6b89ec8820424f4fa8adb89e72ba1a20'],
    table: 'sys_ux_app_route',
    data: {
        app_config: '80c58fa5df5447f1b3cba28068862cd7',
        interoperable: false,
        name: 'Ops Floor How to play',
        optional_parameters: 'tab',
        order: 0,
        parent_macroponent: 'c276387cc331101080d6d3658940ddd2',
        route_type: 'how-to-play',
        screen_type: '7e78f9d8c362104b342b4ed72cecab18',
    },
})

Record({
    $id: Now.ID['0dbe237b30814afc9c9826576f73d592'],
    table: 'sys_ux_macroponent',
    data: {
        bundles: `[]`,
        category: 'page',
        composition: `[
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_ops_floor",
        "elementLabel": "Heading: Ops Floor",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Ops Floor"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "1"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_ops_floor",
        "elementLabel": "Text: Ops Floor",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Twelve services, one shift. For fun only: scores are worked out in your browser."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    },
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_runbook",
        "elementLabel": "Heading: Runbook",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Runbook"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "2"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_runbook",
        "elementLabel": "Text: Runbook",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more. A wrong press fails the change. Then back out to save half: leave out the newest step and press the others, last one first. You have 6 changes. Two of them have a rule of their own, and the board says how. Three failed changes end the run."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    },
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_live_queue",
        "elementLabel": "Heading: Live Queue",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Live Queue"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "2"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_live_queue",
        "elementLabel": "Text: Live Queue",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Press each ticket once for each dot, before its time runs out. INCIDENT: 1 press. MAJOR: 3 presses. PROBLEM: 5 presses, and then the queue goes quiet for 2 seconds. A PROBLEM you leave becomes a MAJOR that earns no points. HOLD is planned maintenance: do not press. You have 5 marks of error budget. An hour with no loss gives one back."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    },
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_keys",
        "elementLabel": "Heading: Keys",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Keys"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "2"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_keys",
        "elementLabel": "Text: Keys",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Q W E R, A S D F and Z X C V match the squares. Or use the arrow keys and Space. In Runbook, 1 closes the change and 2 adds a step. Esc pauses. You may pause at any time, also to think. M turns the sound on or off. Click Start first, so that the game gets your keys."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    },
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_pace",
        "elementLabel": "Heading: Pace",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Pace"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "2"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_pace",
        "elementLabel": "Text: Pace",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Relaxed makes all times half as long again. It has its own score lists."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    },
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_access",
        "elementLabel": "Heading: Access",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Access"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "2"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_access",
        "elementLabel": "Text: Access",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "Live Queue needs quick sight and hands. With a screen reader, play Runbook in Relaxed pace."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    },
    {
        "definition": {
            "id": "1f6e0643eca7a637e36bd7833549ec9e",
            "type": "MACROPONENT"
        },
        "elementId": "heading_what_is_true_and_what_is_not",
        "elementLabel": "Heading: What is true, and what is not",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "label": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "What is true, and what is not"
                }
            },
            "level": {
                "type": "JSON_LITERAL",
                "value": "2"
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "4335ba6dca80378f7ba7a67cd6667bec",
            "type": "MACROPONENT"
        },
        "elementId": "text_what_is_true_and_what_is_not",
        "elementLabel": "Text: What is true, and what is not",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "tag": {
                "type": "JSON_LITERAL",
                "value": "p"
            },
            "text": {
                "type": "TRANSLATION_LITERAL",
                "value": {
                    "code": null,
                    "comment": "",
                    "message": "True: a change is safer when it is small. A back out runs in reverse. A problem is the cause behind incidents, and fixing it brings fewer of them. Planned maintenance is not an incident. Not true: real problems need analysis, not five presses. Real priority comes from impact and urgency. Error budgets come from site reliability engineering, not from classic ITSM."
                }
            }
        },
        "slot": null,
        "styles": {
            "default": {
                "max-width": "640px"
            }
        }
    }
]`,
        data: `[]`,
        disable_auto_reflow: false,
        extends: '19be392623033300f4b4c50947bf65ba',
        form_factors: `{
    "custom_ff_1": {
        "max-width": 640,
        "reference": "macroponent"
    }
}`,
        internal_event_mappings: `{}`,
        keyboard_shortcuts: `{}`,
        layout: `{
    "default": {
        "children": null,
        "items": [
            {
                "element_id": "heading_ops_floor",
                "styles": {}
            },
            {
                "element_id": "text_ops_floor",
                "styles": {}
            },
            {
                "element_id": "heading_runbook",
                "styles": {}
            },
            {
                "element_id": "text_runbook",
                "styles": {}
            },
            {
                "element_id": "heading_live_queue",
                "styles": {}
            },
            {
                "element_id": "text_live_queue",
                "styles": {}
            },
            {
                "element_id": "heading_keys",
                "styles": {}
            },
            {
                "element_id": "text_keys",
                "styles": {}
            },
            {
                "element_id": "heading_pace",
                "styles": {}
            },
            {
                "element_id": "text_pace",
                "styles": {}
            },
            {
                "element_id": "heading_access",
                "styles": {}
            },
            {
                "element_id": "text_access",
                "styles": {}
            },
            {
                "element_id": "heading_what_is_true_and_what_is_not",
                "styles": {}
            },
            {
                "element_id": "text_what_is_true_and_what_is_not",
                "styles": {}
            }
        ],
        "root": null,
        "rules": null,
        "styles": {
            "flex-direction": "column",
            "gap": "8px",
            "padding": "24px"
        },
        "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
        "type": "flex"
    },
    "version": "3.1.0",
    "queries": [
        {
            "layout": {
                "items": [],
                "styles": {
                    "flex-direction": "column",
                    "height": "auto",
                    "min-width": null,
                    "gap": "8px",
                    "padding": "16px"
                },
                "type": "flex"
            },
            "queryId": "custom_ff_1"
        }
    ]
}`,
        name: 'Ops Floor How to play default',
        props: `[]`,
        required_translations: `[
    {
        "message": "Access",
        "comment": ""
    },
    {
        "message": "Keys",
        "comment": ""
    },
    {
        "message": "Live Queue",
        "comment": ""
    },
    {
        "message": "Live Queue needs quick sight and hands. With a screen reader, play Runbook in Relaxed pace.",
        "comment": ""
    },
    {
        "message": "Ops Floor",
        "comment": ""
    },
    {
        "message": "Pace",
        "comment": ""
    },
    {
        "message": "Press each ticket once for each dot, before its time runs out. INCIDENT: 1 press. MAJOR: 3 presses. PROBLEM: 5 presses, and then the queue goes quiet for 2 seconds. A PROBLEM you leave becomes a MAJOR that earns no points. HOLD is planned maintenance: do not press. You have 5 marks of error budget. An hour with no loss gives one back.",
        "comment": ""
    },
    {
        "message": "Q W E R, A S D F and Z X C V match the squares. Or use the arrow keys and Space. In Runbook, 1 closes the change and 2 adds a step. Esc pauses. You may pause at any time, also to think. M turns the sound on or off. Click Start first, so that the game gets your keys.",
        "comment": ""
    },
    {
        "message": "Relaxed makes all times half as long again. It has its own score lists.",
        "comment": ""
    },
    {
        "message": "Runbook",
        "comment": ""
    },
    {
        "message": "True: a change is safer when it is small. A back out runs in reverse. A problem is the cause behind incidents, and fixing it brings fewer of them. Planned maintenance is not an incident. Not true: real problems need analysis, not five presses. Real priority comes from impact and urgency. Error budgets come from site reliability engineering, not from classic ITSM.",
        "comment": ""
    },
    {
        "message": "Twelve services, one shift. For fun only: scores are worked out in your browser.",
        "comment": ""
    },
    {
        "message": "Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more. A wrong press fails the change. Then back out to save half: leave out the newest step and press the others, last one first. You have 6 changes. Two of them have a rule of their own, and the board says how. Three failed changes end the run.",
        "comment": ""
    },
    {
        "message": "What is true, and what is not",
        "comment": ""
    }
]`,
        schema_version: '1.0.0',
        state_properties: `[]`,
        style_config: `{}`,
    },
})

Record({
    $id: Now.ID['3d66ffdda6784ca1bc88f7e43fb33960'],
    table: 'sys_ux_screen',
    data: {
        active: true,
        app_config: '80c58fa5df5447f1b3cba28068862cd7',
        disable_auto_reflow: true,
        disable_interoperable: false,
        event_mappings: `[]`,
        macroponent: '0dbe237b30814afc9c9826576f73d592',
        macroponent_config: `{
    "bare": {
        "type": "JSON_LITERAL",
        "value": true
    },
    "headerLevel": {
        "type": "JSON_LITERAL",
        "value": "1"
    },
    "headingOnlyVisibleToScreenReaders": {
        "type": "JSON_LITERAL",
        "value": false
    },
    "interceptNotifications": {
        "type": "JSON_LITERAL",
        "value": false
    },
    "label": {
        "type": "JSON_LITERAL",
        "value": ""
    },
    "propagateNotifications": {
        "type": "JSON_LITERAL",
        "value": false
    },
    "scrollable": {
        "type": "JSON_LITERAL",
        "value": "y"
    }
}`,
        name: 'Ops Floor How to play default',
        order: 0,
        parent_macroponent: 'c276387cc331101080d6d3658940ddd2',
        required_translations: `[]`,
        screen_type: '31606873d2424864b28aa8009a221b75',
        sys_domain: 'global',
        sys_domain_path: '/',
    },
})
