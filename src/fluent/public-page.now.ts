import '@servicenow/sdk/global'
import { UiPage } from '@servicenow/sdk/core'
import publicPage from '../client/public/index.html'

// The same game with scores in the visitor's browser. It makes no call to the instance.
// It needs a login until an admin adds a sys_public row for x_906694_opsfloor_public.
export const opsFloorPublic = UiPage({
    $id: Now.ID['3e8b6b0f0c5d4a7f9a1c62d7b84f5e21'],
    endpoint: 'x_906694_opsfloor_public.do',
    description: 'Ops Floor, for visitors. Scores stay in the browser.',
    category: 'general',
    direct: true,
    html: publicPage,
})
