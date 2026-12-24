// The small picture of a celebration: the stock part "Animation" with one of our own files (src/server/animations.js).
import { ANIMATION_VERSION } from '../server/animations.js';
import { SCOPE, concat, item, lit, node, on, repeat, setState, state } from './kit.mjs';

/**
 * It plays the picture that the page state `cheer` names: [{ name: 'best' }], or [] for no picture.
 * The part reads its file once, when its element comes into the page. `isHidden` would not do: a part that starts hidden comes
 * into the page empty and then never reads, and a part that is hidden later only gets display: none. So it stands in a repeater,
 * and an empty list takes it away. A script that wants a second picture sets [], waits a moment and sets the new one.
 * The words beside the picture say the same, so a screen reader passes over it. A file that does not come leaves nothing broken.
 */
export const cheerPart = (elementId, size) => repeat(`${elementId}_list`, state('cheer'), [node(elementId, 'Animation', {
    src: concat(lit(`/api/${SCOPE}/game/animations/`), item('name'), lit(`?v=${ANIMATION_VERSION}`)),
    autoplay: lit(true), loop: lit(false), tokenId: lit(''), configAria: lit({ animation: { 'aria-hidden': 'true' } }),
}, { styles: { default: { width: `${size}px`, 'max-width': '100%', height: `${size}px` } },
    eventMappings: [on(elementId, 'sn_animation.NOW_ANIMATION#FETCH_FAILED', setState('cheer', lit([])))] })]);
