function handler({ api, event, helpers, imports }) {
    // How many shifts this player has saved. A player with none sees the welcome.
    const answer = api.data.my_numbers.output || api.data.my_numbers;
    const numbers = (answer && answer.result) || answer || {};
    const shifts = Number(numbers.shifts);
    if (numbers.shifts === undefined || numbers.shifts === null || !(shifts >= 0)) return;
    api.setState('numbers', () => ({ is_known: true, is_new: shifts === 0, shifts }));
}
