import '@servicenow/sdk/global'
import { UiPage } from '@servicenow/sdk/core'
import gamePage from '../client/game/index.html'

// The playable game. The Play page of the experience shows it in a frame.
export const opsFloorGame = UiPage({
    $id: Now.ID['09f5e2af60974d3d84dd46f1555bf671'],
    endpoint: 'x_906694_opsfloor_game.do',
    description: 'Ops Floor, the playable game',
    category: 'general',
    direct: true,
    html: gamePage,
})
