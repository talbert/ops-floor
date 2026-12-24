function handler({ api, event, helpers, imports }) {
    // P8. An answer or an error of one broker. make-records.mjs writes the name of the broker.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    const DOOR = '__DOOR__';
    const failed = String(event.name).indexOf('FAILED') >= 0;
    const data = (event.payload && event.payload.data) || {};
    // The place of the answer in the event is part of the question.
    const places = { 'data.output': data.output, 'data.output.result': (data.output || {}).result, data };
    const place = Object.keys(places).find((key) => places[key] && places[key].ok !== undefined);
    const answer = place ? places[place] : null;

    log.note(event, (g, now) => {
        if (failed || !answer) return { ['result ' + DOOR]: failed ? 'error' : 'no answer in the event', ['error ' + DOOR]: log.short(event.payload, 3) };
        const shape = Object.keys(answer).sort().join() === 'data,ok,round' ? 'right shape' : 'wrong shape';
        if (g.facts['round ' + DOOR] !== answer.round) return { ['dropped ' + DOOR]: (g.facts['dropped ' + DOOR] || 0) + 1 };
        return { ['result ' + DOOR]: 'answered', [DOOR + ' answered']: [shape, place, now - answer.round + ' ms', answer.data] };
    });
}
