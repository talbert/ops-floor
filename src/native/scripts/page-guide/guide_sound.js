function handler({ api, event, helpers, imports }) {
    // Plays the tone of the next service, in the order of the board.
    const { sourcesFor } = imports['x_906694_opsfloor.floor_sound']();
    const { NAMES } = imports['x_906694_opsfloor.floor_text']();
    const square = (api.state.sound_square + 1) % NAMES.length;
    const tone = sourcesFor([{ type: 'step_lit', square, ms: 250 }], api.state.tone);
    api.setState('sound_square', () => square);
    api.setState('tone', () => tone);
    api.setState('sound_note', () => `You asked for the tone of ${NAMES[square]}.`);
}
