// Dynamic entry wrapper so any module evaluation throw (including in an async module graph with top-level await)
// is captured by Sentry (WebKit does not fire window.onerror for async-module throws) and shows the boot error card.
import { errors } from './services/errors.js';

import('./main.js').catch(e => {
  errors.capture(e, { where: 'boot' });
  errors.start();
  window.__mulassaBootFail?.('module-init');
});
