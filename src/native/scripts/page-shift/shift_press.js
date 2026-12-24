function handler({ api, event, helpers, imports }) {
    // A click, Enter or Space on a square. All squares share one element id, so the item of the Repeater names the square.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.control.press(event.context.item.value.square, Date.now());
}
