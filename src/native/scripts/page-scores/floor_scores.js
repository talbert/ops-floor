function include({ imports }, api, helpers) {
    // One place for the filters of High scores: what the controls change, the query, the pills, and the cards.
    const TABLE = 'x_906694_opsfloor_score';
    const ME = 'playerDYNAMIC90d1921e5f510100a9ad2572f2b477fe';
    const PAGE_SIZE = 10;
    const MODES = { runbook: 'Runbook', live_queue: 'Live Queue' };
    const PACES = { standard: 'Standard', relaxed: 'Relaxed' };
    const PLACES = { mine: ME, today: 'sys_created_onONToday@javascript:gs.beginningOfToday()@javascript:gs.endOfToday()',
        week: 'sys_created_onONThis week@javascript:gs.beginningOfThisWeek()@javascript:gs.endOfThisWeek()' };
    const PLACE_WORDS = { mine: 'Only mine', today: 'Today', week: 'This week' };
    const PICKED = ['worst_service', 'end_reason']; // the fields of the quick filters
    const FIRST = { mode: 'runbook', pace: 'standard', place: 'all', quick: [], day: '', from: '', to: '', number: '' };

    const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text);
    const onDay = (day) => `sys_created_onON${day}@javascript:gs.dateGenerate('${day}','start')@javascript:gs.dateGenerate('${day}','end')`;
    const code = (value) => /^\w{1,40}$/.test(value);
    /** The quick filters as a list of { field, value, word }. The part can also hold empty entries. */
    const quickOf = (filters) => (filters.quick || []).flatMap((entry) => PICKED.flatMap((field) => ((entry && entry[field]) || [])
        .filter((one) => one && code(one.value)).map((one) => ({ field, value: one.value, word: one.displayValue || one.value }))));

    /** Takes only values that the game knows, because the address is typed by anybody. */
    function clean(filters) {
        const old = filters || {};
        const known = (value, names, other) => (value === 'all' || names[value] ? value : other);
        return {
            mode: known(old.mode, MODES, FIRST.mode), pace: known(old.pace, PACES, FIRST.pace), place: known(old.place, PLACES, FIRST.place),
            quick: Array.isArray(old.quick) ? old.quick : [], day: isDay(old.day) ? old.day : '',
            from: isDay(old.from) ? old.from : '', to: isDay(old.to) ? old.to : '',
            number: String(old.number || '').replace(/\W/g, '').toUpperCase().slice(0, 40),
        };
    }

    /** The first and the last day of a span. Both are optional. */
    const span = ({ from, to }) => [
        ...(isDay(from) ? [`sys_created_on>=javascript:gs.dateGenerate('${from}','start')`] : []),
        ...(isDay(to) ? [`sys_created_on<=javascript:gs.dateGenerate('${to}','end')`] : []),
    ];

    /** Only scores of this season stand side by side. The page gives the text of the season. */
    const inSeason = (parts) => (parts.length ? `${parts.join('^')}${api.state.season}` : api.state.season.slice(1));

    /** One encoded query for all filters. The rows and the true count both use it. */
    function query(filters) {
        const parts = [];
        if (filters.mode !== 'all') parts.push(`mode=${filters.mode}`);
        if (filters.pace !== 'all') parts.push(`pace=${filters.pace}`);
        if (filters.place !== 'all') parts.push(PLACES[filters.place]);
        for (const field of PICKED) {
            const values = quickOf(filters).filter((one) => one.field === field).map((one) => one.value);
            if (values.length) parts.push(`${field}IN${values.join(',')}`);
        }
        if (filters.day) parts.push(onDay(filters.day));
        parts.push(...span(filters));
        if (filters.number) parts.push(`numberENDSWITH${filters.number}`);
        return inSeason(parts);
    }

    /** The filters in use. A press on a pill takes its filter away. */
    function pills(filters) {
        const found = [];
        const add = (pillValue, pillText) => found.push({ pillValue, pillText });
        if (filters.mode !== 'all') add('mode', MODES[filters.mode]);
        if (filters.pace !== 'all') add('pace', PACES[filters.pace]);
        if (filters.place !== 'all') add('place', PLACE_WORDS[filters.place]);
        for (const one of quickOf(filters)) add(`${one.field}:${one.value}`, one.word);
        if (filters.day) add('day', filters.day);
        if (filters.from) add('from', `From ${filters.from}`);
        if (filters.to) add('to', `To ${filters.to}`);
        if (filters.number) add('number', `Number ${filters.number}`);
        return found;
    }

    /** The filters after an event of a control. */
    function changed(filters, elementId, payload) {
        const { value, pillValue, item } = payload || {};
        const one = Array.isArray(value) ? value[0] : value;
        const id = (one && one.id) || one || (item && item.id);
        switch (elementId) {
            case 'mode_filter': return clean({ ...filters, mode: id || 'all' });
            case 'pace_filter': return clean({ ...filters, pace: id || 'all' });
            case 'place_filter': return clean({ ...filters, place: id || 'all' });
            case 'quick_filter': return clean({ ...filters, quick: Array.isArray(value) ? value : [] });
            case 'day_filter': return clean({ ...filters, day: String(value || '').slice(0, 10) });
            case 'number_filter': return clean({ ...filters, number: value });
            case 'used_filters': {
                if (['mode', 'pace', 'place'].includes(pillValue)) return clean({ ...filters, [pillValue]: 'all' });
                if (['day', 'from', 'to', 'number'].includes(pillValue)) return clean({ ...filters, [pillValue]: '' });
                const [field, gone] = String(pillValue).split(':');
                const quick = (filters.quick || []).map((entry) => (entry && entry[field]
                    ? { ...entry, [field]: entry[field].filter((x) => x.value !== gone) } : entry));
                return clean({ ...filters, quick });
            }
            case 'clear_filters': return clean({ ...FIRST, mode: filters.mode });
            default: return filters;
        }
    }

    const field = (row, name) => (row[name] && row[name].value) || '';
    const shown = (row, name) => (row[name] && row[name].displayValue) || field(row, name);
    const number = (value) => Number(value || 0).toLocaleString('en-US');

    /** The rows as cards. The place counts on from the pages before. */
    const cards = (results, offset) => (results || []).filter((row) => row._row_data).map((row, i) => ({
        sys_id: row._row_data.uniqueValue,
        heading: { label: `${offset + i + 1}. ${shown(row, 'player') || 'A player'}`, size: 'sm' },
        tagline: { label: `${shown(row, 'mode')}, ${shown(row, 'pace')}`, icon: field(row, 'mode') === 'runbook' ? 'change-outline' : 'headset-outline' },
        caption: { label: `${number(field(row, 'score'))} points, ${shown(row, 'sys_created_on')}` },
        aria: { button: { 'aria-label': `Open the score sheet of ${shown(row, 'player')}, ${number(field(row, 'score'))} points` } },
    }));

    /** All shifts of the player in one mode, and the best and the average of this season. The average uses the newest 100 shifts. */
    function mine(numbers, results, mode) {
        const modes = (numbers && numbers.modes && numbers.modes[mode]) || {};
        const paces = Object.values(modes).filter(Boolean);
        const own = (results || []).filter((row) => field(row, 'mode') === mode);
        const version = api.state.season.split('=')[1];
        const scores = own.filter((row) => String(field(row, 'engine_version')) === version).map((row) => Number(field(row, 'score'))).filter((n) => n >= 0);
        const shifts = paces.length ? paces.reduce((sum, one) => sum + Number(one.shifts || 0), 0) : own.length;
        const best = Math.max(0, ...scores, ...paces.map((one) => Number(one.best || 0)));
        const average = scores.length ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : 0;
        return { shifts: number(shifts), best: number(best), average: number(average), least: average, has_none: shifts === 0,
            facts: [{ label: `Best in ${MODES[mode]}`, value: number(best), id: 'best', clickable: true }, { label: 'Shifts', value: number(shifts), id: 'count', clickable: true }] };
    }
    /** The list of my own shifts, by the tile and the day that are chosen. */
    function mineQuery({ mode, tile, day, least }) {
        const parts = [`mode=${mode}`];
        if (tile === 'average') parts.push(`score>=${Number(least) || 0}`);
        if (isDay(day)) parts.push(onDay(day));
        // The list of all shifts keeps the old season. The two lists by score do not.
        return tile === 'count' ? `${parts.join('^')}^ORDERBYDESCsys_created_on` : `${inSeason(parts)}^ORDERBYDESCscore`;
    }

    /** The queries of the charts. A score is only compared inside one mode, so each mode has its own. */
    function statsQuery({ mode, from, to }) {
        const days = span({ from, to });
        const scoresOf = (...parts) => inSeason([...parts, ...days]);
        return {
            // The charts that only count shifts keep the old season.
            all: [...(MODES[mode] ? [`mode=${mode}`] : []), ...days].join('^'), runbook: scoresOf('mode=runbook'), live_queue: scoresOf('mode=live_queue'),
            my_runbook: scoresOf(ME, 'mode=runbook'), my_live_queue: scoresOf(ME, 'mode=live_queue'),
        };
    }
    /**
     * The filters behind a pressed part of a chart. `stats` holds the mode and the days of the tab. A chart of one mode has the
     * mode at the end of its id. The pressed query can name a mode, a pace and a day. A day that cannot be read leaves the days
     * of the tab in place.
     */
    function chartFilters(elementId, payload, stats) {
        if (elementId === 'week_chart') return clean({ ...FIRST, mode: 'all', pace: 'all', place: 'week' });
        const params = (payload && payload.params) || {};
        const text = String(params.query || (payload && payload['params.query']) || '');
        const found = (name, names) => (new RegExp(`(?:^|\\^)${name}(?:=|IN)(\\w+)`).exec(text) || []).slice(1).find((value) => names[value]);
        const { from = '', to = '', mode = 'all' } = stats || {};
        const ofChart = Object.keys(MODES).find((name) => elementId.endsWith(`_${name}`));
        const own = span({ from, to });
        const days = text.split('^').filter((part) => /^sys_created_on(ON|BETWEEN|>)/.test(part) && !own.includes(part))
            .map((part) => (/\d{4}-\d\d-\d\d/.exec(part) || [])[0]).filter(Boolean);
        return clean({
            ...FIRST, mode: ofChart || found('mode', MODES) || mode, pace: found('pace', PACES) || 'all', place: elementId.startsWith('my_') ? 'mine' : 'all',
            ...(days.length ? { day: days[0] } : { from, to }),
        });
    }

    // ---- the page ----

    /** Reads again when the new state is in place. A changed query reads by itself, a changed page does not. */
    const readSoon = (...names) => helpers.timing.setTimeout(() => names.forEach((name) => api.data[name].refresh()), 100);
    /** Shows the first page of the list for these filters. */
    function show(filters) {
        const next = query(filters);
        const moved = api.state.offset !== '0';
        const same = next === api.state.list_query;
        api.setState('filters', () => filters);
        api.setState('pills', () => pills(filters));
        api.setState('page_number', () => 0);
        api.setState('offset', () => '0');
        if (same && !moved) return;
        api.setState('status', () => 'loading');
        api.setState('list_query', () => next);
        if (moved) readSoon('high_scores');
    }
    function turnTo(page) {
        api.setState('page_number', () => page);
        api.setState('offset', () => String(page * PAGE_SIZE));
        api.setState('status', () => 'loading');
        readSoon('high_scores');
    }

    /** The three reads behind the tab "My shifts". */
    const OWN = ['my_shifts', 'my_numbers', 'score_cards'];

    return { FIRST, MODES, OWN, readSoon, show, turnTo, PAGE_SIZE, TABLE, cards, changed, chartFilters, clean, mine, mineQuery, pills, query, statsQuery };
}
