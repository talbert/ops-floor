import { gs, GlideRecord } from '@servicenow/glide'

const MAX_SEED = 2147483646
/** What a plan is. The other fields are its state and its handover notes. */
export const PLAN_FIELDS = ['number', 'name', 'mode', 'pace', 'seed', 'owner']

/** Runs before a shift plan is written. */
export function guardPlan(current: any, previous: any): void {
    if (current.isNewRecord()) {
        current.setValue('owner', gs.getUserID())
        if (!gs.hasRole('admin')) {
            current.setValue('number', nextNumber())
        }
        if (current.getValue('state') !== 'ready') {
            current.setValue('state', 'draft')
        }
    } else {
        const refusal = refuseChange(current, previous)
        if (refusal) {
            gs.addErrorMessage(refusal)
            current.setAbortAction(true)
            return
        }
    }
    const seed = current.getValue('seed')
    if (seed && !(Number(seed) >= 1 && Number(seed) <= MAX_SEED)) {
        gs.addErrorMessage('A practice seed is a number from 1 to ' + MAX_SEED + '.')
        current.setAbortAction(true)
    }
}

/** The next number of the counter. A page or a REST call can send its own number, and an access rule does not stop that. */
function nextNumber(): string {
    const plan = new GlideRecord('x_906694_opsfloor_plan')
    plan.newRecord() // takes the default values of the table
    return String(plan.getValue('number'))
}

/** Why this player may not make this change, or an empty text. */
function refuseChange(current: any, previous: any): string {
    const from = String(previous.getValue('state'))
    const to = String(current.getValue('state'))
    if (to === 'retired' && from !== 'retired' && !gs.hasRole('x_906694_opsfloor.lead')) {
        return 'Only a lead may retire a shift plan.'
    }
    const isOwn = String(previous.getValue('owner')) === gs.getUserID()
    if (gs.hasRole('admin') || (isOwn && from === 'draft' && (to === 'draft' || to === 'ready'))) {
        return ''
    }
    // The save of a score sets a ready plan to played, with the session of any player.
    const isStep = to === from || to === 'retired' || (from === 'ready' && to === 'played')
    const isSame = PLAN_FIELDS.every((name) => (current.getValue(name) || '') === (previous.getValue(name) || ''))
    return isStep && isSame ? '' : 'Only the owner may change a shift plan, and only while it is a draft.'
}
