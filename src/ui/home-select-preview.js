// Step-1 song audio preview over chip.radio, cancelling stale loads on switch or leave.
import { chip, menuMusic, setMenuSound } from '../game/state.js';

export function createSongPreview({ isActive, onSwitchSong, onChange, onProgress = () => {}, onSound = () => {} }) {
  let songId = null;
  let req = 0;
  let startedAt = 0;
  let duration = 0;
  let tickId = 0;

  function clearTick() {
    if (tickId) { clearInterval(tickId); tickId = 0; }
  }

  function currentElapsed() {
    if (!songId || !startedAt) return 0;
    const sec = Math.max(0, (performance.now() - startedAt) / 1000);
    return duration > 0 ? Math.min(duration, sec) : sec;
  }

  function stop(repaint = true) {
    req++;
    clearTick();
    startedAt = 0;
    duration = 0;
    chip?.radioKeep?.([]);
    if (!songId) return;
    songId = null;
    chip?.radio?.(null);
    if (repaint && isActive()) onChange();
  }

  function toggle(target) {
    if (!target) return;
    if (songId === target.id) { stop(); return; }
    if (!chip?.radioLoad) return;
    onSwitchSong(target);
    clearTick();
    const mine = ++req;
    songId = target.id;
    duration = Number(target.data?.end ?? target.data?.duration ?? 0);
    startedAt = 0;
    onChange();
    chip.radioLoad(target.data.audio).then(buf => {
      if (mine !== req || !isActive()) return;
      startedAt = performance.now();
      chip.radio(buf, {
        end: target.data.tail ?? target.data.end,
        onEnd: () => {
          if (songId === target.id) {
            clearTick();
            startedAt = 0;
            duration = 0;
            songId = null;
            chip?.radio?.(null);
            chip?.radioKeep?.([]);
            if (isActive()) onChange();
          }
        },
      });
      onProgress(0, duration);
      tickId = setInterval(() => {
        if (!songId || !isActive()) { clearTick(); return; }
        onProgress(currentElapsed(), duration);
      }, 250);
      if (!menuMusic) { setMenuSound(true); onSound(); }
      chip.radioKeep?.([target.data.audio]);
    }, () => {
      if (mine === req) {
        clearTick();
        startedAt = 0;
        duration = 0;
        songId = null;
        chip?.radioKeep?.([]);
        if (isActive()) onChange();
      }
    });
  }

  return {
    stop,
    toggle,
    get songId() { return songId; },
    get elapsed() { return currentElapsed(); },
    get duration() { return duration; },
  };
}
