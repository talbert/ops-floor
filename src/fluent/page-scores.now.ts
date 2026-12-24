import '@servicenow/sdk/global'
import { Record } from '@servicenow/sdk/core'

// High scores: four native lists, one for each mode and pace.
// Page JSON is text: keep every key, and run the page checks in README.md after an edit.

Record({
    $id: Now.ID['a76692da39c74597bfcd977bbe5d536e'],
    table: 'sys_ux_screen_type',
    data: {
        name: 'Ops Floor High scores',
    },
})

Record({
    $id: Now.ID['f74f65b5bce84e45815db6dc122230f2'],
    table: 'sys_ux_app_route',
    data: {
        app_config: '80c58fa5df5447f1b3cba28068862cd7',
        interoperable: false,
        name: 'Ops Floor High scores',
        optional_parameters: 'mode,pace,tab',
        order: 0,
        parent_macroponent: 'c276387cc331101080d6d3658940ddd2',
        route_type: 'scores',
        screen_type: '12addaaa3ff7c5f1116ca7a71e9ebb1a',
    },
})

Record({
    $id: Now.ID['278bc5721f6442f5b1cb74c7945ba110'],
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
        "elementId": "page_heading",
        "elementLabel": "Page heading",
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
                    "message": "High scores"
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
            "id": "d37ce8abca89d02905fed903c8e34d8e",
            "type": "MACROPONENT"
        },
        "elementId": "refresh_button",
        "elementLabel": "Refresh button",
        "eventMappings": [
            {
                "eventMappingId": "refresh_button_clicked",
                "isConfiguration": false,
                "offRowStorageId": null,
                "sourceEventApiName": "sn_button.NOW_BUTTON#CLICKED",
                "sourceEventCorrelationId": null,
                "sourceEventDefinition": {
                    "apiName": "sn_button.NOW_BUTTON#CLICKED",
                    "id": null,
                    "type": "UXEVENT"
                },
                "sourceEventSysId": null,
                "targets": [
                    {
                        "broker": null,
                        "clientScript": null,
                        "conditional": null,
                        "declarativeAction": null,
                        "event": null,
                        "operation": {
                            "dataBrokerId": "b997a84053021010cbc2ddeeff7b1228",
                            "operationName": "REFRESH",
                            "parentResourceId": "scores_runbook",
                            "payload": {
                                "type": "JSON_LITERAL",
                                "value": {}
                            }
                        },
                        "targetId": "refresh_runbook",
                        "type": "DATABROKER_OP"
                    },
                    {
                        "broker": null,
                        "clientScript": null,
                        "conditional": null,
                        "declarativeAction": null,
                        "event": null,
                        "operation": {
                            "dataBrokerId": "b997a84053021010cbc2ddeeff7b1228",
                            "operationName": "REFRESH",
                            "parentResourceId": "scores_live_queue",
                            "payload": {
                                "type": "JSON_LITERAL",
                                "value": {}
                            }
                        },
                        "targetId": "refresh_live_queue",
                        "type": "DATABROKER_OP"
                    },
                    {
                        "broker": null,
                        "clientScript": null,
                        "conditional": null,
                        "declarativeAction": null,
                        "event": null,
                        "operation": {
                            "dataBrokerId": "b997a84053021010cbc2ddeeff7b1228",
                            "operationName": "REFRESH",
                            "parentResourceId": "scores_runbook_relaxed",
                            "payload": {
                                "type": "JSON_LITERAL",
                                "value": {}
                            }
                        },
                        "targetId": "refresh_runbook_relaxed",
                        "type": "DATABROKER_OP"
                    },
                    {
                        "broker": null,
                        "clientScript": null,
                        "conditional": null,
                        "declarativeAction": null,
                        "event": null,
                        "operation": {
                            "dataBrokerId": "b997a84053021010cbc2ddeeff7b1228",
                            "operationName": "REFRESH",
                            "parentResourceId": "scores_live_queue_relaxed",
                            "payload": {
                                "type": "JSON_LITERAL",
                                "value": {}
                            }
                        },
                        "targetId": "refresh_live_queue_relaxed",
                        "type": "DATABROKER_OP"
                    }
                ]
            }
        ],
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
                    "message": "Refresh"
                }
            }
        },
        "slot": null,
        "styles": null
    },
    {
        "definition": {
            "id": "d356d14b6e293a3020a244b63d278d8f",
            "type": "MACROPONENT"
        },
        "elementId": "block_runbook",
        "elementLabel": "Block: Runbook",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {},
        "slot": null,
        "styles": {
            "default": {
                "max-width": "880px",
                "width": "100%"
            }
        },
        "overrides": {
            "composition": [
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
                        "id": "d356d14b6e293a3020a244b63d278d8f",
                        "type": "MACROPONENT"
                    },
                    "elementId": "header_runbook",
                    "elementLabel": "Header row: Runbook",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "slot": null,
                    "styles": {
                        "default": {
                            "border-bottom": "1px solid currentColor",
                            "padding": "4px 0px",
                            "width": "100%"
                        }
                    },
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_player_runbook",
                                "elementLabel": "Header Player",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Player"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_score_runbook",
                                "elementLabel": "Header Score",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Score"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_result_runbook",
                                "elementLabel": "Header Longest runbook",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Longest runbook"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_date_runbook",
                                "elementLabel": "Header Date",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Date"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            }
                        ],
                        "layout": {
                            "default": {
                                "children": null,
                                "items": [
                                    {
                                        "element_id": "header_player_runbook",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_score_runbook",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_result_runbook",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_date_runbook",
                                        "styles": {}
                                    }
                                ],
                                "root": null,
                                "rules": null,
                                "styles": {
                                    "grid-template-columns": "2fr 1fr 1fr 2fr",
                                    "column-gap": "16px",
                                    "align-items": "baseline"
                                },
                                "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                "type": "grid"
                            },
                            "version": "3.1.0"
                        }
                    }
                },
                {
                    "definition": {
                        "id": "REPEATER",
                        "type": "REPEATER"
                    },
                    "elementId": "repeater_runbook",
                    "elementLabel": "Repeater: Runbook",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "repeatWith": {
                        "type": "DATA_OUTPUT_BINDING",
                        "binding": {
                            "address": [
                                "scores_runbook",
                                "results"
                            ]
                        }
                    },
                    "slot": null,
                    "styles": null,
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "d356d14b6e293a3020a244b63d278d8f",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "row_runbook",
                                "elementLabel": "Score row: Runbook",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {},
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "border-bottom": "1px solid #B0B0B0",
                                        "padding": "4px 0px",
                                        "width": "100%"
                                    }
                                },
                                "overrides": {
                                    "composition": [
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_player_runbook",
                                            "elementLabel": "Cell Player",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "player",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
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
                                            "elementId": "cell_score_runbook",
                                            "elementLabel": "Cell Score",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "score",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_result_runbook",
                                            "elementLabel": "Cell Longest runbook",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "best_length",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_date_runbook",
                                            "elementLabel": "Cell Date",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "sys_created_on",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": null
                                        }
                                    ],
                                    "layout": {
                                        "default": {
                                            "children": null,
                                            "items": [
                                                {
                                                    "element_id": "cell_player_runbook",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_score_runbook",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_result_runbook",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_date_runbook",
                                                    "styles": {}
                                                }
                                            ],
                                            "root": null,
                                            "rules": null,
                                            "styles": {
                                                "grid-template-columns": "2fr 1fr 1fr 2fr",
                                                "column-gap": "16px",
                                                "align-items": "baseline"
                                            },
                                            "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                            "type": "grid"
                                        },
                                        "version": "3.1.0"
                                    }
                                }
                            }
                        ],
                        "layout": null
                    }
                },
                {
                    "definition": {
                        "id": "4335ba6dca80378f7ba7a67cd6667bec",
                        "type": "MACROPONENT"
                    },
                    "elementId": "empty_runbook",
                    "elementLabel": "No scores: Runbook",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "BINARY",
                        "operation": {
                            "left": {
                                "type": "DATA_OUTPUT_BINDING",
                                "binding": {
                                    "address": [
                                        "scores_runbook",
                                        "results",
                                        "length"
                                    ]
                                }
                            },
                            "operator": "NOT_EQUAL",
                            "right": {
                                "type": "JSON_LITERAL",
                                "value": 0
                            }
                        }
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
                                "message": "No scores yet. Be the first."
                            }
                        }
                    },
                    "slot": null,
                    "styles": null
                }
            ],
            "layout": {
                "default": {
                    "children": null,
                    "items": [
                        {
                            "element_id": "heading_runbook",
                            "styles": {}
                        },
                        {
                            "element_id": "header_runbook",
                            "styles": {}
                        },
                        {
                            "element_id": "repeater_runbook",
                            "styles": {}
                        },
                        {
                            "element_id": "empty_runbook",
                            "styles": {}
                        }
                    ],
                    "root": null,
                    "rules": null,
                    "styles": {
                        "flex-direction": "column",
                        "gap": "4px"
                    },
                    "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                    "type": "flex"
                },
                "version": "3.1.0"
            }
        }
    },
    {
        "definition": {
            "id": "d356d14b6e293a3020a244b63d278d8f",
            "type": "MACROPONENT"
        },
        "elementId": "block_live_queue",
        "elementLabel": "Block: Live Queue",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {},
        "slot": null,
        "styles": {
            "default": {
                "max-width": "880px",
                "width": "100%"
            }
        },
        "overrides": {
            "composition": [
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
                        "id": "d356d14b6e293a3020a244b63d278d8f",
                        "type": "MACROPONENT"
                    },
                    "elementId": "header_live_queue",
                    "elementLabel": "Header row: Live Queue",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "slot": null,
                    "styles": {
                        "default": {
                            "border-bottom": "1px solid currentColor",
                            "padding": "4px 0px",
                            "width": "100%"
                        }
                    },
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_player_live_queue",
                                "elementLabel": "Header Player",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Player"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_score_live_queue",
                                "elementLabel": "Header Score",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Score"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_result_live_queue",
                                "elementLabel": "Header Hours finished",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Hours finished"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_date_live_queue",
                                "elementLabel": "Header Date",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Date"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            }
                        ],
                        "layout": {
                            "default": {
                                "children": null,
                                "items": [
                                    {
                                        "element_id": "header_player_live_queue",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_score_live_queue",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_result_live_queue",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_date_live_queue",
                                        "styles": {}
                                    }
                                ],
                                "root": null,
                                "rules": null,
                                "styles": {
                                    "grid-template-columns": "2fr 1fr 1fr 2fr",
                                    "column-gap": "16px",
                                    "align-items": "baseline"
                                },
                                "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                "type": "grid"
                            },
                            "version": "3.1.0"
                        }
                    }
                },
                {
                    "definition": {
                        "id": "REPEATER",
                        "type": "REPEATER"
                    },
                    "elementId": "repeater_live_queue",
                    "elementLabel": "Repeater: Live Queue",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "repeatWith": {
                        "type": "DATA_OUTPUT_BINDING",
                        "binding": {
                            "address": [
                                "scores_live_queue",
                                "results"
                            ]
                        }
                    },
                    "slot": null,
                    "styles": null,
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "d356d14b6e293a3020a244b63d278d8f",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "row_live_queue",
                                "elementLabel": "Score row: Live Queue",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {},
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "border-bottom": "1px solid #B0B0B0",
                                        "padding": "4px 0px",
                                        "width": "100%"
                                    }
                                },
                                "overrides": {
                                    "composition": [
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_player_live_queue",
                                            "elementLabel": "Cell Player",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "player",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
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
                                            "elementId": "cell_score_live_queue",
                                            "elementLabel": "Cell Score",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "score",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_result_live_queue",
                                            "elementLabel": "Cell Hours finished",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "hours_finished",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_date_live_queue",
                                            "elementLabel": "Cell Date",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "sys_created_on",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": null
                                        }
                                    ],
                                    "layout": {
                                        "default": {
                                            "children": null,
                                            "items": [
                                                {
                                                    "element_id": "cell_player_live_queue",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_score_live_queue",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_result_live_queue",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_date_live_queue",
                                                    "styles": {}
                                                }
                                            ],
                                            "root": null,
                                            "rules": null,
                                            "styles": {
                                                "grid-template-columns": "2fr 1fr 1fr 2fr",
                                                "column-gap": "16px",
                                                "align-items": "baseline"
                                            },
                                            "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                            "type": "grid"
                                        },
                                        "version": "3.1.0"
                                    }
                                }
                            }
                        ],
                        "layout": null
                    }
                },
                {
                    "definition": {
                        "id": "4335ba6dca80378f7ba7a67cd6667bec",
                        "type": "MACROPONENT"
                    },
                    "elementId": "empty_live_queue",
                    "elementLabel": "No scores: Live Queue",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "BINARY",
                        "operation": {
                            "left": {
                                "type": "DATA_OUTPUT_BINDING",
                                "binding": {
                                    "address": [
                                        "scores_live_queue",
                                        "results",
                                        "length"
                                    ]
                                }
                            },
                            "operator": "NOT_EQUAL",
                            "right": {
                                "type": "JSON_LITERAL",
                                "value": 0
                            }
                        }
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
                                "message": "No scores yet. Be the first."
                            }
                        }
                    },
                    "slot": null,
                    "styles": null
                }
            ],
            "layout": {
                "default": {
                    "children": null,
                    "items": [
                        {
                            "element_id": "heading_live_queue",
                            "styles": {}
                        },
                        {
                            "element_id": "header_live_queue",
                            "styles": {}
                        },
                        {
                            "element_id": "repeater_live_queue",
                            "styles": {}
                        },
                        {
                            "element_id": "empty_live_queue",
                            "styles": {}
                        }
                    ],
                    "root": null,
                    "rules": null,
                    "styles": {
                        "flex-direction": "column",
                        "gap": "4px"
                    },
                    "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                    "type": "flex"
                },
                "version": "3.1.0"
            }
        }
    },
    {
        "definition": {
            "id": "d356d14b6e293a3020a244b63d278d8f",
            "type": "MACROPONENT"
        },
        "elementId": "block_runbook_relaxed",
        "elementLabel": "Block: Runbook, relaxed pace",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {},
        "slot": null,
        "styles": {
            "default": {
                "max-width": "880px",
                "width": "100%"
            }
        },
        "overrides": {
            "composition": [
                {
                    "definition": {
                        "id": "1f6e0643eca7a637e36bd7833549ec9e",
                        "type": "MACROPONENT"
                    },
                    "elementId": "heading_runbook_relaxed",
                    "elementLabel": "Heading: Runbook, relaxed pace",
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
                                "message": "Runbook, relaxed pace"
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
                        "id": "d356d14b6e293a3020a244b63d278d8f",
                        "type": "MACROPONENT"
                    },
                    "elementId": "header_runbook_relaxed",
                    "elementLabel": "Header row: Runbook, relaxed pace",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "slot": null,
                    "styles": {
                        "default": {
                            "border-bottom": "1px solid currentColor",
                            "padding": "4px 0px",
                            "width": "100%"
                        }
                    },
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_player_runbook_relaxed",
                                "elementLabel": "Header Player",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Player"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_score_runbook_relaxed",
                                "elementLabel": "Header Score",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Score"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_result_runbook_relaxed",
                                "elementLabel": "Header Longest runbook",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Longest runbook"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_date_runbook_relaxed",
                                "elementLabel": "Header Date",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Date"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            }
                        ],
                        "layout": {
                            "default": {
                                "children": null,
                                "items": [
                                    {
                                        "element_id": "header_player_runbook_relaxed",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_score_runbook_relaxed",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_result_runbook_relaxed",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_date_runbook_relaxed",
                                        "styles": {}
                                    }
                                ],
                                "root": null,
                                "rules": null,
                                "styles": {
                                    "grid-template-columns": "2fr 1fr 1fr 2fr",
                                    "column-gap": "16px",
                                    "align-items": "baseline"
                                },
                                "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                "type": "grid"
                            },
                            "version": "3.1.0"
                        }
                    }
                },
                {
                    "definition": {
                        "id": "REPEATER",
                        "type": "REPEATER"
                    },
                    "elementId": "repeater_runbook_relaxed",
                    "elementLabel": "Repeater: Runbook, relaxed pace",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "repeatWith": {
                        "type": "DATA_OUTPUT_BINDING",
                        "binding": {
                            "address": [
                                "scores_runbook_relaxed",
                                "results"
                            ]
                        }
                    },
                    "slot": null,
                    "styles": null,
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "d356d14b6e293a3020a244b63d278d8f",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "row_runbook_relaxed",
                                "elementLabel": "Score row: Runbook, relaxed pace",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {},
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "border-bottom": "1px solid #B0B0B0",
                                        "padding": "4px 0px",
                                        "width": "100%"
                                    }
                                },
                                "overrides": {
                                    "composition": [
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_player_runbook_relaxed",
                                            "elementLabel": "Cell Player",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "player",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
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
                                            "elementId": "cell_score_runbook_relaxed",
                                            "elementLabel": "Cell Score",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "score",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_result_runbook_relaxed",
                                            "elementLabel": "Cell Longest runbook",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "best_length",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_date_runbook_relaxed",
                                            "elementLabel": "Cell Date",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "sys_created_on",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": null
                                        }
                                    ],
                                    "layout": {
                                        "default": {
                                            "children": null,
                                            "items": [
                                                {
                                                    "element_id": "cell_player_runbook_relaxed",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_score_runbook_relaxed",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_result_runbook_relaxed",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_date_runbook_relaxed",
                                                    "styles": {}
                                                }
                                            ],
                                            "root": null,
                                            "rules": null,
                                            "styles": {
                                                "grid-template-columns": "2fr 1fr 1fr 2fr",
                                                "column-gap": "16px",
                                                "align-items": "baseline"
                                            },
                                            "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                            "type": "grid"
                                        },
                                        "version": "3.1.0"
                                    }
                                }
                            }
                        ],
                        "layout": null
                    }
                },
                {
                    "definition": {
                        "id": "4335ba6dca80378f7ba7a67cd6667bec",
                        "type": "MACROPONENT"
                    },
                    "elementId": "empty_runbook_relaxed",
                    "elementLabel": "No scores: Runbook, relaxed pace",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "BINARY",
                        "operation": {
                            "left": {
                                "type": "DATA_OUTPUT_BINDING",
                                "binding": {
                                    "address": [
                                        "scores_runbook_relaxed",
                                        "results",
                                        "length"
                                    ]
                                }
                            },
                            "operator": "NOT_EQUAL",
                            "right": {
                                "type": "JSON_LITERAL",
                                "value": 0
                            }
                        }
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
                                "message": "No scores yet. Be the first."
                            }
                        }
                    },
                    "slot": null,
                    "styles": null
                }
            ],
            "layout": {
                "default": {
                    "children": null,
                    "items": [
                        {
                            "element_id": "heading_runbook_relaxed",
                            "styles": {}
                        },
                        {
                            "element_id": "header_runbook_relaxed",
                            "styles": {}
                        },
                        {
                            "element_id": "repeater_runbook_relaxed",
                            "styles": {}
                        },
                        {
                            "element_id": "empty_runbook_relaxed",
                            "styles": {}
                        }
                    ],
                    "root": null,
                    "rules": null,
                    "styles": {
                        "flex-direction": "column",
                        "gap": "4px"
                    },
                    "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                    "type": "flex"
                },
                "version": "3.1.0"
            }
        }
    },
    {
        "definition": {
            "id": "d356d14b6e293a3020a244b63d278d8f",
            "type": "MACROPONENT"
        },
        "elementId": "block_live_queue_relaxed",
        "elementLabel": "Block: Live Queue, relaxed pace",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {},
        "slot": null,
        "styles": {
            "default": {
                "max-width": "880px",
                "width": "100%"
            }
        },
        "overrides": {
            "composition": [
                {
                    "definition": {
                        "id": "1f6e0643eca7a637e36bd7833549ec9e",
                        "type": "MACROPONENT"
                    },
                    "elementId": "heading_live_queue_relaxed",
                    "elementLabel": "Heading: Live Queue, relaxed pace",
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
                                "message": "Live Queue, relaxed pace"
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
                        "id": "d356d14b6e293a3020a244b63d278d8f",
                        "type": "MACROPONENT"
                    },
                    "elementId": "header_live_queue_relaxed",
                    "elementLabel": "Header row: Live Queue, relaxed pace",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "slot": null,
                    "styles": {
                        "default": {
                            "border-bottom": "1px solid currentColor",
                            "padding": "4px 0px",
                            "width": "100%"
                        }
                    },
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_player_live_queue_relaxed",
                                "elementLabel": "Header Player",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Player"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_score_live_queue_relaxed",
                                "elementLabel": "Header Score",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Score"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_result_live_queue_relaxed",
                                "elementLabel": "Header Hours finished",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Hours finished"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700",
                                        "text-align": "right",
                                        "font-variant-numeric": "tabular-nums"
                                    }
                                }
                            },
                            {
                                "definition": {
                                    "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "header_date_live_queue_relaxed",
                                "elementLabel": "Header Date",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {
                                    "tag": {
                                        "type": "JSON_LITERAL",
                                        "value": "span"
                                    },
                                    "text": {
                                        "type": "TRANSLATION_LITERAL",
                                        "value": {
                                            "code": null,
                                            "comment": "",
                                            "message": "Date"
                                        }
                                    }
                                },
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "font-weight": "700"
                                    }
                                }
                            }
                        ],
                        "layout": {
                            "default": {
                                "children": null,
                                "items": [
                                    {
                                        "element_id": "header_player_live_queue_relaxed",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_score_live_queue_relaxed",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_result_live_queue_relaxed",
                                        "styles": {}
                                    },
                                    {
                                        "element_id": "header_date_live_queue_relaxed",
                                        "styles": {}
                                    }
                                ],
                                "root": null,
                                "rules": null,
                                "styles": {
                                    "grid-template-columns": "2fr 1fr 1fr 2fr",
                                    "column-gap": "16px",
                                    "align-items": "baseline"
                                },
                                "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                "type": "grid"
                            },
                            "version": "3.1.0"
                        }
                    }
                },
                {
                    "definition": {
                        "id": "REPEATER",
                        "type": "REPEATER"
                    },
                    "elementId": "repeater_live_queue_relaxed",
                    "elementLabel": "Repeater: Live Queue, relaxed pace",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "JSON_LITERAL",
                        "value": null
                    },
                    "preset": null,
                    "propertyValues": {},
                    "repeatWith": {
                        "type": "DATA_OUTPUT_BINDING",
                        "binding": {
                            "address": [
                                "scores_live_queue_relaxed",
                                "results"
                            ]
                        }
                    },
                    "slot": null,
                    "styles": null,
                    "overrides": {
                        "composition": [
                            {
                                "definition": {
                                    "id": "d356d14b6e293a3020a244b63d278d8f",
                                    "type": "MACROPONENT"
                                },
                                "elementId": "row_live_queue_relaxed",
                                "elementLabel": "Score row: Live Queue, relaxed pace",
                                "eventMappings": [],
                                "isHidden": {
                                    "type": "JSON_LITERAL",
                                    "value": null
                                },
                                "preset": null,
                                "propertyValues": {},
                                "slot": null,
                                "styles": {
                                    "default": {
                                        "border-bottom": "1px solid #B0B0B0",
                                        "padding": "4px 0px",
                                        "width": "100%"
                                    }
                                },
                                "overrides": {
                                    "composition": [
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_player_live_queue_relaxed",
                                            "elementLabel": "Cell Player",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "player",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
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
                                            "elementId": "cell_score_live_queue_relaxed",
                                            "elementLabel": "Cell Score",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "score",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_result_live_queue_relaxed",
                                            "elementLabel": "Cell Hours finished",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "hours_finished",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": {
                                                "default": {
                                                    "text-align": "right",
                                                    "font-variant-numeric": "tabular-nums"
                                                }
                                            }
                                        },
                                        {
                                            "definition": {
                                                "id": "4335ba6dca80378f7ba7a67cd6667bec",
                                                "type": "MACROPONENT"
                                            },
                                            "elementId": "cell_date_live_queue_relaxed",
                                            "elementLabel": "Cell Date",
                                            "eventMappings": [],
                                            "isHidden": {
                                                "type": "JSON_LITERAL",
                                                "value": null
                                            },
                                            "preset": null,
                                            "propertyValues": {
                                                "tag": {
                                                    "type": "JSON_LITERAL",
                                                    "value": "span"
                                                },
                                                "text": {
                                                    "type": "REPEATER_ITEM_BINDING",
                                                    "binding": {
                                                        "address": [
                                                            "sys_created_on",
                                                            "displayValue"
                                                        ],
                                                        "category": "value"
                                                    }
                                                }
                                            },
                                            "slot": null,
                                            "styles": null
                                        }
                                    ],
                                    "layout": {
                                        "default": {
                                            "children": null,
                                            "items": [
                                                {
                                                    "element_id": "cell_player_live_queue_relaxed",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_score_live_queue_relaxed",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_result_live_queue_relaxed",
                                                    "styles": {}
                                                },
                                                {
                                                    "element_id": "cell_date_live_queue_relaxed",
                                                    "styles": {}
                                                }
                                            ],
                                            "root": null,
                                            "rules": null,
                                            "styles": {
                                                "grid-template-columns": "2fr 1fr 1fr 2fr",
                                                "column-gap": "16px",
                                                "align-items": "baseline"
                                            },
                                            "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                                            "type": "grid"
                                        },
                                        "version": "3.1.0"
                                    }
                                }
                            }
                        ],
                        "layout": null
                    }
                },
                {
                    "definition": {
                        "id": "4335ba6dca80378f7ba7a67cd6667bec",
                        "type": "MACROPONENT"
                    },
                    "elementId": "empty_live_queue_relaxed",
                    "elementLabel": "No scores: Live Queue, relaxed pace",
                    "eventMappings": [],
                    "isHidden": {
                        "type": "BINARY",
                        "operation": {
                            "left": {
                                "type": "DATA_OUTPUT_BINDING",
                                "binding": {
                                    "address": [
                                        "scores_live_queue_relaxed",
                                        "results",
                                        "length"
                                    ]
                                }
                            },
                            "operator": "NOT_EQUAL",
                            "right": {
                                "type": "JSON_LITERAL",
                                "value": 0
                            }
                        }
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
                                "message": "No scores yet. Be the first."
                            }
                        }
                    },
                    "slot": null,
                    "styles": null
                }
            ],
            "layout": {
                "default": {
                    "children": null,
                    "items": [
                        {
                            "element_id": "heading_live_queue_relaxed",
                            "styles": {}
                        },
                        {
                            "element_id": "header_live_queue_relaxed",
                            "styles": {}
                        },
                        {
                            "element_id": "repeater_live_queue_relaxed",
                            "styles": {}
                        },
                        {
                            "element_id": "empty_live_queue_relaxed",
                            "styles": {}
                        }
                    ],
                    "root": null,
                    "rules": null,
                    "styles": {
                        "flex-direction": "column",
                        "gap": "4px"
                    },
                    "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
                    "type": "flex"
                },
                "version": "3.1.0"
            }
        }
    }
]`,
        data: `[
    {
        "definition": {
            "id": "b997a84053021010cbc2ddeeff7b1228",
            "type": "COMPOSITE"
        },
        "elementId": "scores_runbook",
        "elementLabel": "Scores: Runbook",
        "eventMappings": [],
        "inputValues": {
            "encodedQuery": {
                "type": "JSON_LITERAL",
                "value": "mode=runbook^pace=standard^engine_version=2"
            },
            "limit": {
                "type": "JSON_LITERAL",
                "value": "10"
            },
            "offset": {
                "type": "JSON_LITERAL",
                "value": null
            },
            "orderBy": {
                "type": "JSON_LITERAL",
                "value": "score"
            },
            "queryCategory": {
                "type": "JSON_LITERAL",
                "value": ""
            },
            "returnFieldMetadata": {
                "type": "JSON_LITERAL",
                "value": false
            },
            "returnFields": {
                "type": "JSON_LITERAL",
                "value": "player,score,best_length,hours_finished,sys_created_on"
            },
            "sortType": {
                "type": "JSON_LITERAL",
                "value": "desc"
            },
            "table": {
                "type": "JSON_LITERAL",
                "value": "x_906694_opsfloor_score"
            }
        },
        "readEvaluationMode": "EAGER"
    },
    {
        "definition": {
            "id": "b997a84053021010cbc2ddeeff7b1228",
            "type": "COMPOSITE"
        },
        "elementId": "scores_live_queue",
        "elementLabel": "Scores: Live Queue",
        "eventMappings": [],
        "inputValues": {
            "encodedQuery": {
                "type": "JSON_LITERAL",
                "value": "mode=live_queue^pace=standard^engine_version=2"
            },
            "limit": {
                "type": "JSON_LITERAL",
                "value": "10"
            },
            "offset": {
                "type": "JSON_LITERAL",
                "value": null
            },
            "orderBy": {
                "type": "JSON_LITERAL",
                "value": "score"
            },
            "queryCategory": {
                "type": "JSON_LITERAL",
                "value": ""
            },
            "returnFieldMetadata": {
                "type": "JSON_LITERAL",
                "value": false
            },
            "returnFields": {
                "type": "JSON_LITERAL",
                "value": "player,score,best_length,hours_finished,sys_created_on"
            },
            "sortType": {
                "type": "JSON_LITERAL",
                "value": "desc"
            },
            "table": {
                "type": "JSON_LITERAL",
                "value": "x_906694_opsfloor_score"
            }
        },
        "readEvaluationMode": "EAGER"
    },
    {
        "definition": {
            "id": "b997a84053021010cbc2ddeeff7b1228",
            "type": "COMPOSITE"
        },
        "elementId": "scores_runbook_relaxed",
        "elementLabel": "Scores: Runbook, relaxed pace",
        "eventMappings": [],
        "inputValues": {
            "encodedQuery": {
                "type": "JSON_LITERAL",
                "value": "mode=runbook^pace=relaxed^engine_version=2"
            },
            "limit": {
                "type": "JSON_LITERAL",
                "value": "10"
            },
            "offset": {
                "type": "JSON_LITERAL",
                "value": null
            },
            "orderBy": {
                "type": "JSON_LITERAL",
                "value": "score"
            },
            "queryCategory": {
                "type": "JSON_LITERAL",
                "value": ""
            },
            "returnFieldMetadata": {
                "type": "JSON_LITERAL",
                "value": false
            },
            "returnFields": {
                "type": "JSON_LITERAL",
                "value": "player,score,best_length,hours_finished,sys_created_on"
            },
            "sortType": {
                "type": "JSON_LITERAL",
                "value": "desc"
            },
            "table": {
                "type": "JSON_LITERAL",
                "value": "x_906694_opsfloor_score"
            }
        },
        "readEvaluationMode": "EAGER"
    },
    {
        "definition": {
            "id": "b997a84053021010cbc2ddeeff7b1228",
            "type": "COMPOSITE"
        },
        "elementId": "scores_live_queue_relaxed",
        "elementLabel": "Scores: Live Queue, relaxed pace",
        "eventMappings": [],
        "inputValues": {
            "encodedQuery": {
                "type": "JSON_LITERAL",
                "value": "mode=live_queue^pace=relaxed^engine_version=2"
            },
            "limit": {
                "type": "JSON_LITERAL",
                "value": "10"
            },
            "offset": {
                "type": "JSON_LITERAL",
                "value": null
            },
            "orderBy": {
                "type": "JSON_LITERAL",
                "value": "score"
            },
            "queryCategory": {
                "type": "JSON_LITERAL",
                "value": ""
            },
            "returnFieldMetadata": {
                "type": "JSON_LITERAL",
                "value": false
            },
            "returnFields": {
                "type": "JSON_LITERAL",
                "value": "player,score,best_length,hours_finished,sys_created_on"
            },
            "sortType": {
                "type": "JSON_LITERAL",
                "value": "desc"
            },
            "table": {
                "type": "JSON_LITERAL",
                "value": "x_906694_opsfloor_score"
            }
        },
        "readEvaluationMode": "EAGER"
    }
]`,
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
                "element_id": "page_heading",
                "styles": {}
            },
            {
                "element_id": "refresh_button",
                "styles": {
                    "align-self": "flex-start"
                }
            },
            {
                "element_id": "block_runbook",
                "styles": {}
            },
            {
                "element_id": "block_live_queue",
                "styles": {}
            },
            {
                "element_id": "block_runbook_relaxed",
                "styles": {}
            },
            {
                "element_id": "block_live_queue_relaxed",
                "styles": {}
            }
        ],
        "root": null,
        "rules": null,
        "styles": {
            "flex-direction": "column",
            "gap": "24px",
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
                    "gap": "24px",
                    "padding": "16px"
                },
                "type": "flex"
            },
            "queryId": "custom_ff_1"
        }
    ]
}`,
        name: 'Ops Floor High scores default',
        props: `[]`,
        required_translations: `[
    {
        "message": "Date",
        "comment": ""
    },
    {
        "message": "High scores",
        "comment": ""
    },
    {
        "message": "Hours finished",
        "comment": ""
    },
    {
        "message": "Live Queue",
        "comment": ""
    },
    {
        "message": "Live Queue, relaxed pace",
        "comment": ""
    },
    {
        "message": "Longest runbook",
        "comment": ""
    },
    {
        "message": "No scores yet. Be the first.",
        "comment": ""
    },
    {
        "message": "Player",
        "comment": ""
    },
    {
        "message": "Refresh",
        "comment": ""
    },
    {
        "message": "Runbook",
        "comment": ""
    },
    {
        "message": "Runbook, relaxed pace",
        "comment": ""
    },
    {
        "message": "Score",
        "comment": ""
    }
]`,
        schema_version: '1.0.0',
        state_properties: `[]`,
        style_config: `{}`,
    },
})

Record({
    $id: Now.ID['828349a35e464b3a9582a9d238ddba27'],
    table: 'sys_ux_screen',
    data: {
        active: true,
        app_config: '80c58fa5df5447f1b3cba28068862cd7',
        disable_auto_reflow: true,
        disable_interoperable: false,
        event_mappings: `[]`,
        macroponent: '278bc5721f6442f5b1cb74c7945ba110',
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
        name: 'Ops Floor High scores default',
        order: 0,
        parent_macroponent: 'c276387cc331101080d6d3658940ddd2',
        required_translations: `[]`,
        screen_type: 'a76692da39c74597bfcd977bbe5d536e',
        sys_domain: 'global',
        sys_domain_path: '/',
    },
})
