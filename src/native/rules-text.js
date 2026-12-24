// The rules, the tickets and the questions, as data. The Lobby, the help pages and the guide pages all read them from here.

export const RULES = {
    runbook: [
        'A run has 6 changes. They start with 3, 3, 4, 4, 5 and 5 steps.',
        'Watch the squares light up. Then press them in the same order.',
        'After a clean run, choose. Close the change to keep your points, or add a step to earn more. Longer runbooks pay more.',
        'A wrong press fails the change. Then you may back out to save half: leave out the newest step and press the others, last one first.',
        'The last change counts double. Three failed changes end the run.',
        'Two of the changes 2 to 5 are special. Each run draws two of the next four. The board says which.',
        'Rollback drill: press the steps in reverse, last one first.',
        'Copy and paste: every second step is the same square. The change starts with one step more, and it pays half.',
        'Not documented: each step is shown only once. After a clean run you see only the new step, but you press them all.',
        'Emergency change: it pays double, but a miss loses it all. You cannot back out.',
    ],
    live_queue: [
        'A shift has 8 hours. It takes 2 minutes, or 3 minutes in the relaxed pace.',
        'Press each ticket before its bar of time runs out. Some tickets need more than one press.',
        'Leave HOLD alone. It is planned maintenance.',
        'Fix a PROBLEM to quiet the queue for 2 seconds.',
        'Close tickets with no miss, and they pay more: 2 times after 10 tickets, then 3, 4 and 5 times after 25, 45 and 75. A miss costs one level.',
        'You have 5 marks of error budget. At zero, the shift ends. An hour with no loss gives one mark back.',
        'In many shifts, hour 2 or 3 is busy: more tickets land on Email, Payroll or Sign-in, and that service pays double. HOLD never lands there.',
        'Hours 4, 6 and 7 are special. Each run draws three of the next four.',
        'It is DNS: many tickets land on DNS, and DNS pays 3 times.',
        'Patch night: many HOLD squares. Each one that you leave alone pays 100 points, times your level.',
        'Monday: no HOLD at all. Press everything.',
        'VIP: many MAJOR tickets, and they come slower.',
        'The last hour pays double.',
    ],
};

/** The keys of the board. `modes` says where a key works. */
export const KEYS = [
    { keys: 'Q W E R, A S D F, Z X C V', job: 'The twelve squares, in the order of the board', modes: ['runbook', 'live_queue'] },
    { keys: '1', job: 'Close the change', modes: ['runbook'] },
    { keys: '2', job: 'Add a step', modes: ['runbook'] },
    { keys: 'P', job: 'Pause', modes: ['runbook', 'live_queue'] },
    { keys: 'M', job: 'Sound on or off', modes: ['runbook', 'live_queue'] },
];
export const KEY_HELP = 'The keys work while the field Key pad has the focus. Press Tab to reach it, or click it. With a mouse, a square answers when you let the button go. Alt+P also pauses. In Runbook, Alt+1 closes the change and Alt+2 adds a step. These three work without the Key pad. On a Mac, Alt is the Option key.';

/** The four kinds of tickets in Live Queue. */
export const TICKETS = [
    { id: 'incident', name: 'INCIDENT', presses: '1 press', color: 'info', icon: 'circle-info-outline', text: 'Something is broken. Put it right. If its time runs out, you lose 1 mark.' },
    { id: 'major', name: 'MAJOR', presses: '3 presses', color: 'critical', icon: 'fire-outline', text: 'Many people cannot work. If its time runs out, you lose 2 marks.' },
    { id: 'problem', name: 'PROBLEM', presses: '5 presses', color: 'warning', icon: 'magnifying-glass-outline', text: 'The cause behind the incidents. If you leave it, it becomes a MAJOR that earns no points.' },
    { id: 'hold', name: 'HOLD', presses: 'do not press', color: 'low', icon: 'calendar-outline', text: 'Planned maintenance. A press costs 1 mark. It leaves by itself.' },
];

/** One change, from the first step to the choice. */
export const ONE_CHANGE = [
    { title: '1. Watch', text: 'Network, DNS, Email. The three squares light up, one after the other.' },
    { title: '2. Repeat', text: 'Press Network, then DNS, then Email. A clean run puts 30 points at risk.' },
    { title: '3. Choose', text: 'Close the change and keep 30. Or add a step: the next clean run earns 80 more.' },
    { title: '4. A miss', text: 'You added Power and then missed. Back out: press Email, DNS, Network. You keep 15.' },
];
export const EXAMPLE = 'The runbook was Network, DNS, Email, Power, and you made a mistake. To back out, leave out the newest step, which is Power. Press the others in reverse order: Email, DNS, Network. That saves half of the points at risk.';

export const BEFORE = [
    'I know which squares the letters Q, A and Z match',
    'I have heard the sound check, or I play with the sound off',
    'I know that HOLD means do not press',
    'I will close the change before I get greedy',
];

export const PACE = [
    { name: 'Standard', text: 'The normal times. A Live Queue shift takes 2 minutes.' },
    { name: 'Relaxed', text: 'All times are half as long again. A Live Queue shift takes 3 minutes. It has its own score lists.' },
];

export const ACCESS = [
    ['Can I play with only the keyboard?', 'Yes. Press Tab until you reach the key pad. The letters match the squares.'],
    ['Can I play with a screen reader?', 'Play Runbook in the relaxed pace. Live Queue needs quick sight and quick hands.'],
    ['Can I play with no sound?', 'Yes. Each sound also has a word or a mark on the board.'],
    ['Can I play if I do not see colors well?', 'Yes. Each state has a word and its own border. In the Lobby you can choose one color for each column, or one plain look for all squares.'],
    ['Can I play with less movement?', 'Yes. Turn on less motion on your computer, or no motion in your preferences here. The bars then move in steps, and nothing jumps.'],
    ['Can I stop in the middle?', 'Yes. Press P or Pause. The clock stops for as long as you like.'],
];

export const TRUE = [
    'A change is safer when it is small.',
    'A back out runs in reverse order.',
    'A problem is the cause behind incidents. Fixing it brings fewer of them.',
    'Planned maintenance is not an incident.',
];
export const NOT_TRUE = [
    'A real problem needs analysis, not five presses.',
    'Real priority comes from impact and urgency, not from a clock on a square.',
    'Error budgets come from site reliability engineering, not from classic IT service management.',
];

/** Words of the game, for the small word help. */
export const WORDS = {
    error_budget: 'Error budget: how much may still go wrong. In the game it is 5 marks.',
    back_out: 'Back out: undo a change, last step first.',
};

/** What stands on what. The first is the foundation. */
export const NEEDS = {
    power: [], network: ['power'], storage: ['power'], directory: ['network'], server: ['power', 'network'], dns: ['network'], database: ['server', 'storage'],
    sign_in: ['directory', 'dns'], website: ['server', 'dns'], email: ['server', 'sign_in'], payroll: ['database', 'sign_in'], service_desk: ['network', 'sign_in'],
};
export const JOB = {
    website: 'Shows the pages of the company to the world.', email: 'Carries messages.', payroll: 'Pays people on time.', service_desk: 'Answers when something is broken.',
    server: 'Runs the programs behind the pages.', dns: 'Turns a name into an address.', database: 'Keeps the data in order.', sign_in: 'Checks who you are.',
    power: 'Keeps everything on.', network: 'Connects everything.', storage: 'Keeps the files.', directory: 'Knows who works here.',
};
/** One stock icon for each service. */
export const ICONS = {
    website: 'window-outline', email: 'inbox-outline', payroll: 'clipboard-lines-outline', service_desk: 'headset-outline', server: 'configuration-item-outline',
    dns: 'roadmap-outline', database: 'database-outline', sign_in: 'key-outline', power: 'heartbeat-outline', network: 'workflow-outline', storage: 'documents-outline',
    directory: 'address-card-outline',
};
