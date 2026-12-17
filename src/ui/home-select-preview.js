// Step-1 song audio preview over chip.radio, cancelling stale loads on switch or leave.
import { chip, menuMusic, setMenuSound } from '../game/state.js';

export function createSongPreview({ doc, win, isActive, onSwitchSong, onChange, onProgress = () => {}, onSound = () => {} }) {
  let songId = null;
  let req = 0;
  let startedAt = 0;
  let duration = 0;
  let tickId = 0;
  let src = null; // the radio source this preview started: free play's radio takes the same slot
  let unmuted = false; // the preview switched the muted menu music on to sound; its end puts the silence back

  function clearTick() {
    if (tickId) { clearInterval(tickId); tickId = 0; }
  }

  function currentElapsed() {
    if (!songId || !startedAt) return 0;
    const sec = Math.max(0, (performance.now() - startedAt) / 1000);
    return duration > 0 ? Math.min(duration, sec) : sec;
  }

  // Another caller's song took the radio over: stopping must leave that one, its buffers and the mute alone
  const foreign = () => Boolean(startedAt && chip?.radioSrc && chip.radioSrc !== src);

  function stop(repaint = true) {
    const theirs = foreign();
    req++;
    clearTick();
    startedAt = 0;
    duration = 0;
    src = null;
    if (theirs) unmuted = false;
    else chip?.radioKeep?.([]);
    if (!songId) return;
    songId = null;
    if (!theirs) silence();
    if (repaint && isActive()) onChange();
  }

  // radio(null) brings the menu loop back, unless the player had it muted before the preview
  function silence() {
    if (unmuted && menuMusic) { unmuted = false; setMenuSound(false, { auto: true }); onSound(); } // setMenuMusic(false) also stops the radio
    else chip?.radio?.(null);
    unmuted = false;
  }

  // Something else stopped or took the radio (the sync sheet's menu(false), free play): not ours any more, though no one told us
  function stale() {
    if (!songId || !startedAt || (src && chip?.radioSrc === src)) return false;
    stop(false);
    return true;
  }

  // A hidden or unfocused page suspends the audio: iOS would resume it, mid-song, at the next tap on any card
  const leave = () => { if (songId && (doc.hidden || !doc.hasFocus()) && !stale()) stop(); };
  doc.addEventListener('visibilitychange', leave);
  win.addEventListener('blur', leave);

  function toggle(target) {
    if (!target) return;
    stale();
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
            stop(false);
            if (isActive()) onChange();
          }
        },
      });
      src = chip.radioSrc;
      onProgress(0, duration);
      tickId = setInterval(() => {
        if (!songId || !isActive()) { clearTick(); return; }
        if (stale()) { onChange(); return; }
        onProgress(currentElapsed(), duration);
      }, 250);
      if (!menuMusic && src) { unmuted = true; setMenuSound(true, { auto: true }); onSound(); } // radio() bails out when a run took the menu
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
    get songId() { stale(); return songId; },
    get elapsed() { return currentElapsed(); },
    get duration() { return duration; },
  };
}
