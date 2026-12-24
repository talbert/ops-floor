/**
 * The calendar of the daily shift: which day it is, its game, its name, and the streak of a player.
 * No Glide here, so the tests can run in Node. Nothing here is secret: the seed of a day is not made from its date.
 */

const HOUR = 3600000
const DAY = 24 * HOUR
const PLAN = /^daily-(\d{4}-\d\d-\d\d)$/

/**
 * One name for each day, in turn. The list starts on a Thursday, because day 0 of the computer calendar was one, and it has
 * five whole weeks. So each name keeps its day of the week. 35 is odd, so a name has the other game when it comes back.
 */
export const NAMES = [
    ['The Printer Knows', 'It works again. Nobody touched it.'],
    ['Read-only Friday', 'No changes today. Except this one.'],
    ['On Call, Allegedly', 'The pager is quiet. Do not say that word.'],
    ['Scheduled Downtime', "Yours, not the server's."],
    ['Monday, 9:01', 'Every password expired on Saturday.'],
    ['Patch Tuesday', 'Restart now, or in the middle of a meeting.'],
    ['The Long Approval', 'Step 4 of 3 waits for a manager.'],

    ['Works on My Machine', 'So we shipped the machine.'],
    ['Deploy at 4:55', 'What can happen in five minutes?'],
    ['The Quiet Data Center', 'Too quiet. Check the fans.'],
    ['Backup Sunday', 'The backup is fine. The restore is a feeling.'],
    ['Reply to All', 'Please take me off this list.'],
    ['Certificate Season', 'It expired on a holiday, as is tradition.'],
    ['The Spreadsheet', 'It runs payroll. Its owner retired in 2014.'],

    ['It Was DNS', 'It is always DNS.'],
    ['The Temporary Fix', 'Installed in 2011. Still temporary.'],
    ['Storage Is Full', 'Somebody saved all the holiday videos.'],
    ['The Cable Under the Desk', 'Nobody knows its job. Nobody pulls it.'],
    ['Have You Tried', 'Turning it off, and then on again.'],
    ['Change Board Bingo', 'Rollback plan: hope. Approved.'],
    ['Ticket Without Words', 'Subject: help. Description: see subject.'],

    ['The Other Environment', 'That was not Test.'],
    ['Casual Friday Outage', 'The outage wears jeans too.'],
    ['Cloud Cover', 'The forecast says 99.9 percent.'],
    ['Legacy Sunday', 'The old system asks for a floppy disk.'],
    ['The New Starter', 'Day one. No laptop, no account, much energy.'],
    ['Priority One, After Lunch', 'The ticket is urgent. The caller is out.'],
    ['Meeting About Meetings', 'The calendar server fell over by itself.'],

    ['Root Cause: Coffee', 'Keyboard replaced. Mug still at large.'],
    ['Out of Office', 'Please ask the person who is also out.'],
    ['The Uptime Party', '1,000 days without a restart. Nobody dares.'],
    ['Sunday Sync', 'File 1 of 48,213. About 9 years left.'],
    ['Password Monday', 'Not that one. The one before.'],
    ['The Vendor Call', 'Have you opened a ticket about the ticket?'],
    ['Half a Rack', 'The other half was here yesterday.'],
]

const numberOf = (/** @type {string} */ day) => Date.parse(day + 'T00:00:00Z') / DAY
const textOf = (/** @type {number} */ number) => new Date(number * DAY).toISOString().slice(0, 10)
const mod = (/** @type {number} */ a, /** @type {number} */ b) => ((a % b) + b) % b

/**
 * Local time of Denver, written as if it were UTC. Summer time runs from 2:00 on the second Sunday of March to 2:00 on the
 * first Sunday of November. A script in a scope cannot ask the platform for another time zone than that of the user.
 * @param {number} ms
 */
function denver(ms) {
    const year = new Date(ms).getUTCFullYear()
    const sunday = (/** @type {number} */ month) => 1 + mod(7 - new Date(Date.UTC(year, month, 1)).getUTCDay(), 7)
    const isSummer = ms >= Date.UTC(year, 2, sunday(2) + 7, 9) && ms < Date.UTC(year, 10, sunday(10), 8)
    return new Date(ms - (isSummer ? 6 : 7) * HOUR)
}

/** The day in Denver, such as 2026-12-24. @param {number} ms */
export const dayOf = (ms) => denver(ms).toISOString().slice(0, 10)

/** The time in Denver, such as 2:05 PM. @param {number} ms */
export function clockOf(ms) {
    const at = denver(ms)
    const hour = at.getUTCHours()
    return `${hour % 12 || 12}:${String(at.getUTCMinutes()).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

/** @param {string} day */
export const nextDay = (day) => textOf(numberOf(day) + 1)

/** How long it is until the next day begins in Denver. The day of a change of the clock has 23 or 25 hours. @param {number} ms */
export function msToNextDay(ms) {
    const next = nextDay(dayOf(ms))
    const summer = numberOf(next) * DAY + 6 * HOUR // midnight in summer time. In winter time it is still 11 PM then.
    return (dayOf(summer) === next ? summer : summer + HOUR) - ms
}

/** The game, the name and the line of a day. The two games take turns. @param {string} day */
export function shiftOf(day) {
    const number = numberOf(day)
    const [name, line] = NAMES[mod(number, NAMES.length)]
    return { day, mode: mod(number, 2) === 0 ? 'runbook' : 'live_queue', name, line }
}

/** The day that a page asks for with the plan "daily-2026-12-24", or an empty text. @param {unknown} plan */
export const dayOfPlan = (plan) => (typeof plan === 'string' && (PLAN.exec(plan) || [])[1]) || ''

/**
 * Days in a row with a ranked try. A Saturday or Sunday without one does not end the streak. Today does not end it either,
 * because the day is not over.
 * @param {string[]} days
 * @param {string} today
 */
export function streakOf(days, today) {
    const played = new Set(days)
    let streak = 0
    for (let number = numberOf(today); ; number -= 1) {
        const day = textOf(number)
        const weekday = new Date(number * DAY).getUTCDay()
        if (played.has(day)) {
            streak += 1
        } else if (day !== today && weekday !== 0 && weekday !== 6) {
            return streak
        }
    }
}
