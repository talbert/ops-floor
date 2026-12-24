function handler({ api, event, helpers, imports }) {
    // The browser has started the tone. Without this line, the player can check the sound of the computer.
    const { NAMES } = imports['x_906694_opsfloor.floor_text']();
    const name = NAMES[api.state.sound_square];
    if (name) api.setState('sound_note', () => `The tone started: ${name}. If you hear nothing, check the sound of your computer.`);
}
