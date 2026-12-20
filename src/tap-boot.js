// Dynamic entry wrapper so any module evaluation throw surfaces its message and caller stack frames on beta.
import('./main.js').catch(e => {
  const short = s => s.replace(/https?:\/\/[^/]+/g, '');
  const frames = String(e?.stack || '').split('\n').map(s => short(s.trim())).filter(Boolean).slice(0, 4).join(' <- ');
  const msg = (e?.name ? `${e.name}: ${e.message || ''}` : String(e || 'error')) + (frames ? ` @ ${frames}` : '');
  window.__mulassaNoteDiag?.(msg, true);
  window.__mulassaBootFail?.('module-init');
});
