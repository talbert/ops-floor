import '@servicenow/sdk/global'
import { Record } from '@servicenow/sdk/core'

// Play: the game page in a frame.
// Page JSON is text: keep every key, and run the page checks in README.md after an edit.

Record({
    $id: Now.ID['5665f442b1564d2ab74363f9e3b6e206'],
    table: 'sys_ux_screen_type',
    data: {
        name: 'Ops Floor Play',
    },
})

Record({
    $id: Now.ID['201c3ba391a541b3bf29af59ecbb5380'],
    table: 'sys_ux_app_route',
    data: {
        app_config: '80c58fa5df5447f1b3cba28068862cd7',
        interoperable: false,
        name: 'Ops Floor Play',
        order: 0,
        parent_macroponent: 'c276387cc331101080d6d3658940ddd2',
        route_type: 'play',
        screen_type: '87504548114f24850d647f3d670b12ca',
    },
})

Record({
    $id: Now.ID['a523173cb1aa4c3d8c061aa39a0df640'],
    table: 'sys_ux_macroponent',
    data: {
        bundles: `[]`,
        category: 'page',
        composition: `[
    {
        "definition": {
            "id": "f0df29af8cbd7a633f5989a7d00bf192",
            "type": "MACROPONENT"
        },
        "elementId": "game_frame",
        "elementLabel": "Game frame",
        "eventMappings": [],
        "isHidden": {
            "type": "JSON_LITERAL",
            "value": null
        },
        "preset": null,
        "propertyValues": {
            "src": {
                "type": "JSON_LITERAL",
                "value": "/x_906694_opsfloor_game.do"
            },
            "headerLabel": {
                "type": "JSON_LITERAL",
                "value": "Ops Floor"
            },
            "disableSandbox": {
                "type": "JSON_LITERAL",
                "value": true
            }
        },
        "slot": null,
        "styles": null
    }
]`,
        data: `[]`,
        disable_auto_reflow: false,
        extends: '19be392623033300f4b4c50947bf65ba',
        form_factors: `{}`,
        internal_event_mappings: `{}`,
        keyboard_shortcuts: `{}`,
        layout: `{
    "default": {
        "children": null,
        "items": [
            {
                "element_id": "game_frame",
                "styles": {
                    "height": "660px",
                    "width": "100%"
                }
            }
        ],
        "root": null,
        "rules": null,
        "styles": {
            "flex-direction": "column"
        },
        "templateId": "5832fd4d53c31010e6bcddeeff7b12db",
        "type": "flex"
    },
    "version": "3.1.0"
}`,
        name: 'Ops Floor Play default',
        props: `[]`,
        required_translations: `[]`,
        schema_version: '1.0.0',
        state_properties: `[]`,
        style_config: `{}`,
    },
})

Record({
    $id: Now.ID['7868a71a231a4344ba95f9d665354ec8'],
    table: 'sys_ux_screen',
    data: {
        active: true,
        app_config: '80c58fa5df5447f1b3cba28068862cd7',
        disable_auto_reflow: true,
        disable_interoperable: false,
        event_mappings: `[]`,
        macroponent: 'a523173cb1aa4c3d8c061aa39a0df640',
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
        name: 'Ops Floor Play default',
        order: 0,
        parent_macroponent: 'c276387cc331101080d6d3658940ddd2',
        required_translations: `[]`,
        screen_type: '5665f442b1564d2ab74363f9e3b6e206',
        sys_domain: 'global',
        sys_domain_path: '/',
    },
})
