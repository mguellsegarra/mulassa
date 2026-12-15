// Step-1 song audio preview over chip.radio, cancelling stale loads on switch or leave.
import { chip, menuMusic, setMenuSound } from '../game/state.js';

export function createSongPreview({ isActive, onSwitchSong, onChange, onSound = () => {} }) {
  let songId = null;
  let req = 0;

  function stop(repaint = true) {
    req++;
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
    const mine = ++req;
    songId = target.id;
    onChange();
    chip.radioLoad(target.data.audio).then(buf => {
      if (mine !== req || !isActive()) return;
      chip.radio(buf, {
        end: target.data.tail ?? target.data.end,
        onEnd: () => {
          if (songId === target.id) {
            songId = null;
            chip?.radio?.(null);
            chip?.radioKeep?.([]);
            if (isActive()) onChange();
          }
        },
      });
      if (!menuMusic) { setMenuSound(true); onSound(); }
      chip.radioKeep?.([target.data.audio]);
    }, () => {
      if (mine === req) {
        songId = null;
        chip?.radioKeep?.([]);
        if (isActive()) onChange();
      }
    });
  }

  return { stop, toggle, get songId() { return songId; } };
}
