import assert from 'node:assert/strict';

Object.assign(globalThis, { location: { search: '' }, matchMedia: () => ({ matches: false, addEventListener() {} }) });

const { FIGURES, MULASSA, DRAC, BOU, playable, recordKey, readFigureRecord, saveFigureRecord } = await import('../../src/game/figures.js');
const {
  TAP_SONGS, songById,
  setActiveSong, setFigureSong, songRecordKey, readSongRecord, saveSongRecord,
} = await import('../../src/game/figure-song.js');
const figureSongMod = await import('../../src/game/figure-song.js');
const { comparableScore, MEDLEY_SCORE_VERSION } = await import('../../src/game/score-scale.js');
const { recordPointsKey, saveRecord, bestRecord } = await import('../../src/game/records.js');
const { G, setSelectedFigure, setSelectedSong } = await import('../../src/game/state.js');
const { DRAC_NIGHTS, dracNightWindows } = await import('../../src/figures/drac/drac-fx-rules.js');

// Production song catalogue: the Hivern 2027 releases first, then Medley Nadalenc and every playable figure's own ball.
assert.deepEqual(
  TAP_SONGS.map(s => s.id),
  ['aligot', 'bequetero', 'polca-ours', 'polca-cervesa', 'medley-nadalenc', BOU.id, DRAC.id, MULASSA.id],
  'production catalogue lists Hivern 2027 songs, Medley Nadalenc, Bou, Drac and Mulassa in order',
);
assert.equal(new Set(TAP_SONGS.map(s => s.id)).size, TAP_SONGS.length, 'song ids are unique');

for (const entry of TAP_SONGS) {
  assert.equal(songById(entry.id), entry, `${entry.id}: songById resolves the entry`);
  assert(entry.title && typeof entry.title === 'string', `${entry.id}: has a title`);
  assert(entry.data && Array.isArray(entry.data.beats) && entry.data.beats.length > 0, `${entry.id}: resolves song data with beats`);
  assert(entry.data.bpm > 0 && entry.data.finale > 0 && typeof entry.data.audio === 'string', `${entry.id}: valid tempo, finale and audio path`);
  assert.equal(comparableScore(10000, 1, entry.version), 10000, `${entry.id}: version ${entry.version} is accepted by comparableScore`);
  if (entry.figureId) {
    const fig = FIGURES.find(f => f.id === entry.figureId);
    assert(fig && playable(fig), `${entry.id}: figureId points to a playable figure`);
    assert.equal(entry.title, fig.song, `${entry.id}: title matches figure song`);
    assert(entry.composer && typeof entry.composer === 'string', `${entry.id}: has a composer`);
    assert.equal(entry.composer, fig.composer, `${entry.id}: composer matches figure`);
    assert.equal(entry.year, fig.year, `${entry.id}: year matches figure`);
    assert.equal(entry.version, fig.version, `${entry.id}: version matches figure`);
  }
}
assert.equal(songById('nope'), null, 'unknown song id returns null');

const medley = songById('medley-nadalenc');
assert.equal(medley.figureId, null, 'Medley Nadalenc has no own figure (no "Mira el ball")');
assert.equal(medley.composerKey, 'ui.select.traditional', 'Medley Nadalenc uses a localized traditional credit');
assert.equal(medley.year, null, 'Medley Nadalenc is traditional with no year');
assert.equal(medley.version, MEDLEY_SCORE_VERSION, 'Medley Nadalenc uses MEDLEY_SCORE_VERSION');
assert.equal(songById('aligot').novelty, true, 'Aligot is flagged as novelty');

// Records keyed by song while keeping existing figure songs on their current storage keys.
const makeStore = () => {
  const m = new Map();
  return { map: m, get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v) };
};

{ // Mulassa keeps its versioned recordPointsKey (old Mulassa v3 records still load via readSongRecord).
  const store = makeStore();
  const mulassaEntry = songById(MULASSA.id);
  assert.equal(songRecordKey(mulassaEntry, 1), recordKey(MULASSA, 1), 'Mulassa: songRecordKey returns recordKey');
  saveRecord(store, 1, 92, 48000, 65);
  assert(store.map.has(recordPointsKey(1)), 'Mulassa record stored under recordPointsKey');
  const loaded = readSongRecord(store, mulassaEntry, 1);
  assert.equal(loaded?.score, 48000, 'readSongRecord loads existing Mulassa record');
  assert.equal(loaded?.quality, 92);

  saveSongRecord(store, mulassaEntry, 2, 88, 55000, 70);
  assert.equal(bestRecord(store, 2)?.score, 55000, 'saveSongRecord writes to the same Mulassa key');
  assert.equal(readFigureRecord(store, MULASSA, 2)?.score, 55000);
}

for (const fig of [DRAC, BOU]) {
  const store = makeStore();
  const entry = songById(fig.id);
  assert.equal(songRecordKey(entry, 1), recordKey(fig, 1), `${fig.id}: songRecordKey keeps the existing figure record key`);
  saveFigureRecord(store, fig, 1, 85, 42000, 50);
  const loaded = readSongRecord(store, entry, 1);
  assert.deepEqual(loaded, { quality: 85, score: 42000, combo: 50 }, `${fig.id}: existing figure record loads via readSongRecord`);

  saveSongRecord(store, entry, 0, 91, 31000, 44);
  assert.deepEqual(readFigureRecord(store, fig, 0), { quality: 91, score: 31000, combo: 44 }, `${fig.id}: saveSongRecord stays readable by readFigureRecord`);
}

{ // Song without a figure (Medley Nadalenc) uses its own song-keyed namespace and never collides with figures.
  const store = makeStore();
  assert.equal(songRecordKey(medley, 1), 'record-song-medley-nadalenc-1');
  assert.equal(readSongRecord(store, medley, 1), null);
  saveSongRecord(store, medley, 1, 95, 62000, 88);
  assert.deepEqual(readSongRecord(store, medley, 1), { quality: 95, score: 62000, combo: 88 });
  assert.equal(readFigureRecord(store, MULASSA, 1), null, 'medley record does not pollute Mulassa');
  assert.equal(readFigureRecord(store, DRAC, 1), null, 'medley record does not pollute Drac');
  store.set(songRecordKey(medley, 2), '{bad json');
  assert.equal(readSongRecord(store, medley, 2), null, 'corrupt song record returns null safely');
  assert.deepEqual(dracNightWindows(medley.data, DRAC_NIGHTS.b), [], 'Drac night windows return [] on songs without arrangement');
}

// State transitions: switching song independently of figure, keepSong, and play-state guard.
const prevState = G.state;
try {
  G.state = 'select';
  assert.equal(setSelectedSong('unknown-song'), false, 'unknown song is rejected');
  assert.equal(setActiveSong('unknown-song'), false, 'setActiveSong rejects unknown song');

  assert.equal(setSelectedSong('medley-nadalenc'), true);
  assert.equal(figureSongMod.selectedSong.id, 'medley-nadalenc');
  assert.equal(figureSongMod.song, medley.data);
  assert.equal(figureSongMod.BEATS, medley.data.beats);
  assert.equal(figureSongMod.FINALE_T, medley.data.finale);
  assert.equal(G.figureVersion, MEDLEY_SCORE_VERSION, 'G.figureVersion tracks the active song version');

  // Choosing Drac with keepSong: true changes figure + G.figureId but keeps Medley as active song.
  assert.equal(setSelectedFigure(DRAC, { keepSong: true }), true);
  assert.equal(figureSongMod.selectedFigure.id, DRAC.id);
  assert.equal(G.figureId, DRAC.id);
  assert.equal(figureSongMod.selectedSong.id, 'medley-nadalenc', 'keepSong preserves Medley Nadalenc');
  assert.equal(figureSongMod.song, medley.data);
  assert.equal(G.figureVersion, MEDLEY_SCORE_VERSION, 'keepSong preserves Medley score version');

  // Calling setSelectedFigure(DRAC) without keepSong restores Drac's own song even though figure is already DRAC.
  assert.equal(setSelectedFigure(DRAC), true);
  assert.equal(figureSongMod.selectedFigure.id, DRAC.id);
  assert.equal(figureSongMod.selectedSong.id, DRAC.id, 'default keepSong: false restores the figure own song');
  assert.equal(figureSongMod.song, songById(DRAC.id).data);
  assert.equal(G.figureVersion, DRAC.version);

  // During play, neither song nor figure can be changed.
  G.state = 'play';
  assert.equal(setSelectedSong('medley-nadalenc'), false, 'cannot change song during play');
  assert.equal(setSelectedFigure(BOU), false, 'cannot change figure during play');
  assert.equal(figureSongMod.selectedSong.id, DRAC.id);
  assert.equal(figureSongMod.selectedFigure.id, DRAC.id);
} finally {
  G.state = 'select';
  setFigureSong(MULASSA);
  setSelectedFigure(MULASSA);
  G.state = prevState;
}

console.log('song catalogue, song-keyed records and selection state ok');
