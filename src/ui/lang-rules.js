// Pure rules of the language picker (no DOM, no storage): when a reload waits; the reload URL and who gets the suggestion are
// Plassa's (lang-suggest.js), shared with every page.
export { reloadUrl, suggestion, SUGGEST } from './lang-suggest.js';
export const LANG_KEY = 'ui-language-v1';

// A reload throws the run (or a half-written feedback message) away: only from the menus, with the feedback sheet closed.
export const reloadWaits = ({ state, feedbackOpen }) => feedbackOpen || !['splash', 'select'].includes(state);
