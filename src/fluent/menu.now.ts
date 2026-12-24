import '@servicenow/sdk/global'
import { ApplicationMenu, Record } from '@servicenow/sdk/core'
import { player } from './security.now'

// The Ops Floor menu in the All menu of the header. The ids are spare ids of H_integrator in src/native/ids.json.
// A link holds its address, which every client can open, and also names the native route or list itself.
const menu = ApplicationMenu({
    $id: Now.ID['3b023c95854190f8c68349fa0fc4ade3'],
    title: 'Ops Floor',
    name: 'ops_floor',
    hint: 'A game about running IT services',
    description: 'Play Ops Floor and read the scores.',
    order: 9000,
    active: true,
    roles: [player],
})

Record({
    $id: Now.ID['a1b5dac9aa96927ac5444eaaadb11e72'],
    table: 'sys_app_module',
    data: {
        title: 'Play',
        hint: 'Open the Lobby',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/play',
        route: '201c3ba391a541b3bf29af59ecbb5380',
        order: 100,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['05fae1d57ebcdf55d79dfae7a8cb3fe1'],
    table: 'sys_app_module',
    data: {
        title: 'High scores',
        hint: 'The best shifts',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/scores',
        route: 'f74f65b5bce84e45815db6dc122230f2',
        order: 200,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['17d8035e4e111a6fd185bf9c23367bcb'],
    table: 'sys_app_module',
    data: {
        title: 'Logbook',
        hint: 'All shifts and plans',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/list',
        route: '2cc73c819db08eecb4c353e373751016',
        order: 300,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['c6a2dd4019aee224cdd38980c2fdbe7d'],
    table: 'sys_app_module',
    data: {
        title: 'My shifts',
        hint: 'The shifts that you played',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/list/params/list-id/670e3a9ae99f8c69e74b9d71214a0f39',
        ux_list: '670e3a9ae99f8c69e74b9d71214a0f39',
        order: 400,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['21489c5bc8dd50ed7288d3b2feba314c'],
    table: 'sys_app_module',
    data: {
        title: 'Ops review',
        hint: 'The dashboard',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/home',
        route: 'c5699d678e9fd39523d441213a87dc6e',
        order: 500,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['9b19c31077f601338ab223a7e30da675'],
    table: 'sys_app_module',
    data: {
        title: 'Shift desk',
        hint: 'Plans for the team',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/shift-desk',
        route: '4282cd35bdc58462625f7c004f011239',
        roles: ['x_906694_opsfloor.lead'],
        order: 600,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['ae746fb60a8e3e4a04087d65d2df983c'],
    table: 'sys_app_module',
    data: {
        title: 'Wallboard',
        hint: 'The big screen',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor-wallboard/wall',
        route: '9b5e13c587b2678748c726c7069467ce',
        window_name: '_blank',
        order: 700,
        active: true,
        device_type: 'browser',
    },
})

Record({
    $id: Now.ID['309de21158cb76aad82a75591b5ad869'],
    table: 'sys_app_module',
    data: {
        title: 'How to play',
        hint: 'The rules',
        application: menu,
        link_type: 'DIRECT',
        query: '/x/906694/ops-floor/how-to-play',
        route: '6b89ec8820424f4fa8adb89e72ba1a20',
        order: 800,
        active: true,
        device_type: 'browser',
    },
})
