// Dynamic entry wrapper so any module evaluation throw (including in an async module graph with top-level await)
// surfaces its exact error and stack frame to the boot watchdog card on WebKit/Safari.
import('./main.js').catch(e => {
  const line = String(e?.stack || '').split('\n').map(s => s.trim()).find(Boolean) || '';
  const msg = (e?.name ? `${e.name}: ${e.message || ''}` : String(e || 'error')) + (line ? ` @ ${line}` : '');
  window.__mulassaNoteDiag?.(msg, true);
  window.__mulassaBootFail?.('module-init');
});
