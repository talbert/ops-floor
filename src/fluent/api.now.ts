import '@servicenow/sdk/global'
import { RestApi } from '@servicenow/sdk/core'
import { animation } from '../server/animation-api'
import { dailyShift, myNumbers, saveScore, startRun } from '../server/score-api'
import { apiAcl } from './security.now'

// POST /api/x_906694_opsfloor/game/runs
// POST /api/x_906694_opsfloor/game/runs/{run_id}/score
// GET /api/x_906694_opsfloor/game/numbers, for the data broker my_numbers of the native pages
// GET /api/x_906694_opsfloor/game/daily, for the data broker daily of the native pages
// GET /api/x_906694_opsfloor/game/animations/{name}, for the part Animation of the native pages
RestApi({
    $id: Now.ID['5011baa0105e42f7904d9aaa44d13b53'],
    name: 'Ops Floor API',
    serviceId: 'game',
    shortDescription: 'Starts Ops Floor runs and saves their scores.',
    active: true,
    consumes: 'application/json',
    produces: 'application/json',
    enforceAcl: [apiAcl],
    routes: [
        {
            $id: Now.ID['727b2fb52bbe4329a9b448020f159ae4'],
            name: 'Start a run',
            method: 'POST',
            path: '/runs',
            script: startRun,
            active: true,
            authentication: true,
            authorization: true,
            consumes: 'application/json',
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'Issues a run id and a seed for one run.',
            requestExample: '{ "mode": "runbook", "pace": "standard" }',
        },
        {
            $id: Now.ID['e24765b9dccb466a9791b2aedab0b9fc'],
            name: 'Save a score',
            method: 'POST',
            path: '/runs/{run_id}/score',
            script: saveScore,
            active: true,
            authentication: true,
            authorization: true,
            consumes: 'application/json',
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'Saves the score of a finished run. A repeat returns the stored row.',
            requestExample:
                '{ "score": 850, "duration_ms": 94000, "end_reason": "three_failed", "best_length": 7, "hours_finished": 0, "budget_left": 0, "engine_version": 2 }',
        },
        {
            $id: Now.ID['a8061207b340519a9a6a2e1cd7443839'],
            name: 'My numbers',
            method: 'GET',
            path: '/numbers',
            script: myNumbers,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: "The player's own shifts, best and latest scores.",
        },
        {
            $id: Now.ID['583303aa9680bdd558d21b5942f209ac'],
            name: 'Shift of the day',
            method: 'GET',
            path: '/daily',
            script: dailyShift,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'The shift of the day, its results, and the own try of the player.',
        },
        {
            $id: Now.ID['80fb343a696a282bd355b004e0dbe85d'],
            name: 'Celebration animation',
            method: 'GET',
            path: '/animations/{name}',
            script: animation,
            active: true,
            authentication: true,
            authorization: true,
            produces: 'application/json',
            enforceAcl: [apiAcl],
            shortDescription: 'One Lottie file: grade, best, shift_done or daily.',
        },
    ],
})
