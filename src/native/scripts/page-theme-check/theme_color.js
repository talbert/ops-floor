/** Paints the sample square with the picked color and says if white words on it are easy to read. Nothing is stored. */
function handler({ api, event, helpers }) {
    const color = String((event.payload && event.payload.value) || '');
    if (!/^#[0-9a-f]{6}$/i.test(color)) return undefined;
    // The contrast of two colors, as WCAG 2 counts it. White has the light value 1.
    const part = (i) => {
        const c = parseInt(color.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const contrast = 1.05 / (0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5) + 0.05);
    const shown = String(Math.floor(contrast * 10) / 10);
    const sentence = contrast >= 4.5 ? 'White words have a contrast of {0} to 1. That is enough.' : 'White words have a contrast of {0} to 1. That is too little: 4.5 is the least.';
    return helpers.translate(sentence, shown).then((words) => api.setState('tried', { color, words }));
}
