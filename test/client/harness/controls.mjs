// The bar above the game in the harness page. It runs before the game and replaces fetch.
import { ANSWERS, createMockFetch } from './mock-api.mjs';

const select = /** @type {HTMLSelectElement} */ (document.getElementById('answer'));
for (const [value, label] of Object.entries(ANSWERS)) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  select.append(option);
}
window.fetch = /** @type {any} */ (createMockFetch(() => select.value).fetch);
