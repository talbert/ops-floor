import '@servicenow/sdk/global'
import { Record } from '@servicenow/sdk/core'

// The experience: app config, address, Workspaces menu entry and shell settings.

Record({
    $id: Now.ID['80c58fa5df5447f1b3cba28068862cd7'],
    table: 'sys_ux_app_config',
    data: {
        active: true,
        description: 'A browser game about IT service management',
        disable_auto_reflow: false,
        encode_query_string: false,
        landing_path: 'play',
        name: 'Ops Floor',
    },
})

Record({
    $id: Now.ID['5400b0df4a9d479d88ab8e0693b95599'],
    table: 'sys_ux_page_registry',
    data: {
        active: true,
        admin_panel: '80c58fa5df5447f1b3cba28068862cd7',
        admin_panel_table: 'sys_ux_app_config',
        parent_app: 'c86a62e2c7022010099a308dc7c26022',
        path: 'ops-floor',
        root_macroponent: 'c276387cc331101080d6d3658940ddd2',
        title: 'Ops Floor',
    },
})

Record({
    $id: Now.ID['270710cfda1c420a840041b8b7819f82'],
    table: 'sys_ux_registry_m2m_category',
    data: {
        experience_category: 'afb4e3e173322010f0ca1e666bf6a726',
        order: 1000,
        page_registry: '5400b0df4a9d479d88ab8e0693b95599',
    },
})

Record({
    $id: Now.ID['e0945688f7274f2fa2d613bf67c34066'],
    table: 'sys_ux_page_property',
    data: {
        name: 'chrome_header',
        order: 1000,
        page: '5400b0df4a9d479d88ab8e0693b95599',
        required_translations: `[]`,
        sys_domain: 'global',
        sys_domain_path: '/',
        type: 'json',
        unique_name: 'x_906694_opsfloor.5400b0df4a9d479d88ab8e0693b95599.root.global.chrome_header',
        value: `{
    "privatePage": {
        "userPrefsEnabled": false,
        "searchEnabled": true,
        "notificationsEnabled": true,
        "currentScreenLinkConfiguration": {},
        "globalTools": {
            "collapsingMenuId": 0,
            "primaryItems": [],
            "secondaryItems": []
        }
    },
    "publicPage": {
        "menuEnabled": false,
        "searchEnabled": false,
        "logoRoute": {},
        "actionButtons": []
    }
}`,
    },
})

Record({
    $id: Now.ID['e06d19cee8b040c4a211762516e9e563'],
    table: 'sys_ux_page_property',
    data: {
        name: 'chrome_footer',
        order: 1000,
        page: '5400b0df4a9d479d88ab8e0693b95599',
        required_translations: `[]`,
        sys_domain: 'global',
        sys_domain_path: '/',
        type: 'json',
        unique_name: 'x_906694_opsfloor.5400b0df4a9d479d88ab8e0693b95599.root.global.chrome_footer',
        value: `{
    "public_page": {
        "enable_footer_topbar": false,
        "footer_topbar_options": {},
        "enable_footer_bar": false,
        "footer_bar_options": {}
    }
}`,
    },
})

Record({
    $id: Now.ID['d4a339404cd242cfba05154a2465dd65'],
    table: 'sys_ux_page_property',
    data: {
        name: 'chrome_toolbar',
        order: 1000,
        page: '5400b0df4a9d479d88ab8e0693b95599',
        required_translations: `[
    {
        "message": "Play",
        "code": "",
        "comment": ""
    },
    {
        "message": "High scores",
        "code": "",
        "comment": ""
    },
    {
        "message": "Logbook",
        "code": "",
        "comment": ""
    },
    {
        "message": "Debrief",
        "code": "",
        "comment": ""
    },
    {
        "message": "Ops review",
        "code": "",
        "comment": ""
    },
    {
        "message": "How to play",
        "code": "",
        "comment": ""
    },
    {
        "message": "Shift desk",
        "code": "",
        "comment": ""
    },
    {
        "message": "Runbook",
        "code": "",
        "comment": ""
    },
    {
        "message": "Live Queue",
        "code": "",
        "comment": ""
    }
]`,
        sys_domain: 'global',
        sys_domain_path: '/',
        type: 'json',
        unique_name: 'x_906694_opsfloor.5400b0df4a9d479d88ab8e0693b95599.root.global.chrome_toolbar',
        value: `[
    {
        "id": "floor",
        "label": {
            "translatable": true,
            "message": "Play"
        },
        "icon": "board-flexible-outline",
        "routeInfo": {
            "route": "play"
        },
        "group": "top",
        "order": 100,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "scores",
        "label": {
            "translatable": true,
            "message": "High scores"
        },
        "icon": "list-outline",
        "routeInfo": {
            "route": "scores"
        },
        "group": "top",
        "order": 200,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "list",
        "label": {
            "translatable": true,
            "message": "Logbook"
        },
        "icon": "table-outline",
        "routeInfo": {
            "route": "list"
        },
        "group": "top",
        "order": 300,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "debrief",
        "label": {
            "translatable": true,
            "message": "Debrief"
        },
        "icon": "clipboard-lines-outline",
        "routeInfo": {
            "route": "debrief"
        },
        "group": "top",
        "order": 400,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "home",
        "label": {
            "translatable": true,
            "message": "Ops review"
        },
        "icon": "chart-speedometer-outline",
        "routeInfo": {
            "route": "home"
        },
        "group": "top",
        "order": 500,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "howToPlay",
        "label": {
            "translatable": true,
            "message": "How to play"
        },
        "icon": "document-outline",
        "routeInfo": {
            "route": "how-to-play"
        },
        "group": "bottom",
        "order": 100,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "shiftDesk",
        "label": {
            "translatable": true,
            "message": "Shift desk"
        },
        "icon": "headset-outline",
        "routeInfo": {
            "route": "shift-desk"
        },
        "group": "bottom",
        "order": 200,
        "show": false,
        "badge": {},
        "presence": {},
        "availability": {
            "roles": [
                "x_906694_opsfloor.lead"
            ]
        },
        "viewportInfo": {}
    },
    {
        "id": "runbook",
        "label": {
            "translatable": true,
            "message": "Runbook"
        },
        "icon": "change-outline",
        "routeInfo": {
            "route": "shift",
            "fields": {
                "mode": "runbook"
            }
        },
        "group": "bottom",
        "order": 300,
        "show": false,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    },
    {
        "id": "liveQueue",
        "label": {
            "translatable": true,
            "message": "Live Queue"
        },
        "icon": "headset-outline",
        "routeInfo": {
            "route": "shift",
            "fields": {
                "mode": "live_queue"
            }
        },
        "group": "bottom",
        "order": 400,
        "show": false,
        "badge": {},
        "presence": {},
        "availability": {},
        "viewportInfo": {}
    }
]`,
    },
})

Record({
    $id: Now.ID['cee0f2f34b3446138917778a8d5aa9f7'],
    table: 'sys_ux_page_property',
    data: {
        name: 'chrome_tab',
        order: 1000,
        page: '5400b0df4a9d479d88ab8e0693b95599',
        required_translations: `[
    {
        "message": "New Runbook shift",
        "code": "",
        "comment": ""
    },
    {
        "message": "New Live Queue shift",
        "code": "",
        "comment": ""
    },
    {
        "message": "New shift plan",
        "code": "",
        "comment": ""
    }
]`,
        sys_domain: 'global',
        sys_domain_path: '/',
        type: 'json',
        unique_name: 'x_906694_opsfloor.5400b0df4a9d479d88ab8e0693b95599.root.global.chrome_tab',
        value: `{
    "contextual": [
        "record"
    ],
    "newTabMenu": [
        {
            "label": {
                "translatable": true,
                "message": "New Runbook shift"
            },
            "routeInfo": {
                "route": "shift",
                "fields": {
                    "mode": "runbook"
                },
                "multiInstField": "",
                "params": {}
            },
            "condition": {}
        },
        {
            "label": {
                "translatable": true,
                "message": "New Live Queue shift"
            },
            "routeInfo": {
                "route": "shift",
                "fields": {
                    "mode": "live_queue"
                },
                "multiInstField": "",
                "params": {}
            },
            "condition": {}
        },
        {
            "label": {
                "translatable": true,
                "message": "New shift plan"
            },
            "routeInfo": {
                "route": "record",
                "fields": {
                    "table": "x_906694_opsfloor_plan",
                    "sysId": "-1"
                },
                "multiInstField": "sysId",
                "params": {}
            },
            "condition": {}
        }
    ],
    "maxMainTabLimit": 10,
    "maxTotalSubTabLimit": 30
}`,
    },
})
