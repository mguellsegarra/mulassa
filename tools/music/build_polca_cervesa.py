"""Polca de la cervesa (Škoda lásky), Jaromír Vejvoda: the Tap Tap Dance song and its chart.

Melody, second voice and harmony come from src/jocs/songs/cervesa.js (the transcription of the gralla archive's
G major score). The adaptation is ours, not the composer's: down a fourth to D major so the lead stays warm, the
8-beat opening motif replaced by a groove that drops straight into the main tune, one harmony change
(harmonise()) and a techno finale. The gralla voice is the Aligot's. The mini-games keep cervesa.js as it is.

Form (timeline beats at a steady 140 BPM, 2/4, a quarter per beat; source beats match from 8 on):
  [0, 8)      groove intro, with the tune's own pickup
  [8, 176)    source [8, 176) to the tune's own cadence
  [140, 144)  snare roll and riser (the balloon); the melody plays on
  [144, ...)  FINAL ESBOJARRAT: the full band plus the festival drums of Mulassa Lane (ported from
              src/jocs/games/lane/festival.js: riser, bombo, clap) and a gentle sidechain pump
  [168, 172]  the close: the patterns stop and the band strikes each beat together, building to the last note

Outputs: src/song-polca-cervesa.json, public/music/polca-cervesa.mp3 and, for local preview only,
output/polca-cervesa/ (gitignored).
Run: uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido tools/music/build_polca_cervesa.py [--json-only]
"""
import hashlib
import json
import re
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from synth import SR, hz, lp, put, additive, adsr, note_gate, swell, noise
from build_drac import reverb_ir, master
from build_medley_nadalenc import bass_midi, drum_909, rave_stab, clean_techno_bass, mp3, PAN, BUS

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'src/jocs/songs/cervesa.js'
PREVIEW = ROOT / 'output/polca-cervesa'
MP3 = 'polca-cervesa.mp3'
SONG_ID = 'polca-cervesa'
REVISION = 1
SUB = 12
INTRO = 8
TRANSPOSE = -5  # G major -> D major
SEGMENTS = [(8, 40, 'A'), (40, 112, 'B'), (112, 144, 'C'), (144, 176, 'F')]
BPM = 140
PHRASES = [8, 24, 40, 56, 72, 88, 104, 112, 128, 144, 160]  # cervesa.js `phrases`, without the skipped opening
FINALE = 144
# MANTÉN only on these phrase-ending long notes, so the polka keeps bouncing
HOLDS = [44, 68, 100, 124, 156]
ROLL = (FINALE - 4, FINALE)  # the balloon: no playable notes inside
# the cadence as it must come out in D major (the tonic rings two beats)
ENDING = [(167, .5, 69), (167.5, .5, 69), (168, 2, 71), (170, 2, 73), (172, 2, 74)]
CADENCE = [(164, 168, 'D'), (168, 170, 'E7'), (170, 172, 'A7'), (172, 174, 'D')]

# chords of cervesa.js -> D major
KEY = {'G': 'D', 'C': 'G', 'Em': 'Bm', 'Am': 'Em', 'D7': 'A7', 'E7': 'B7', 'A7': 'E7'}
CH = {
    'D': (2, 6, 9), 'G': (7, 11, 2), 'Bm': (11, 2, 6), 'Em': (4, 7, 11),
    'A7': (9, 1, 4, 7), 'B7': (11, 3, 6, 9), 'E7': (4, 8, 11, 2),
}
ROOTS = {'D': 'D', 'G': 'G', 'Bm': 'B', 'Em': 'E', 'A7': 'A', 'B7': 'B', 'E7': 'E'}

PAT = {
    'A':    dict(kick='x...x...', clap='..o...o.', hat='o.o.o.o.'),  # polka: boom on the beat, clap off it
    'B':    dict(kick='x...x...', clap='..x...x.', hat='o.o.o.o.', ohat='......o.'),
    'C':    dict(kick='x...x...', clap='..x...x.', hat='xoxoxoxo', ohat='..o...o.'),
}
PAT['F'] = PAT['C'] | dict(clap='....x...', ohat='..x...x.')  # finale: clap on the backbeat only, off-beats for the open hat
GAIN = dict(lead=0.22, counter=0.065, pad=0.05, stab=0.12, arp=0.14, bass=0.33, drums=0.58, taiko=0.30, club=1.8)  # the festival bombo leads the finale
BED = ('pad', 'stab', 'bass', 'arp')
FESTIVAL = ('boom', 'fclap', 'riser')


def read_source():
    text = SOURCE.read_text()
    grab = lambda name: json.loads(re.sub(r',\s*\]', ']', re.search(rf'const {name} = (\[.*?\]);', text, re.S).group(1)).replace("'", '"'))
    return grab('MELODY'), grab('COUNTER'), grab('HARMONY')


def voicing(name, low):
    return sorted(low + (pc - low) % 12 for pc in CH[name])


def harmonise(harmony):
    """D major, plus one departure: the dominant arrives with the long melody note at source beat 14.5."""
    assert harmony[1:3] == [[8, 16, 'G'], [16, 24, 'D7']], 'cervesa.js harmony moved: review'
    rows = [[8, 14.5, 'G'], [14.5, 24, 'D7'], *harmony[3:]]
    return [[a, b, KEY[c]] for a, b, c in rows]


# ------------------------------------------------------------------ form -> timeline
def unfold():
    melody, counter, harmony = read_source()
    harmony = harmonise(harmony)
    melody, counter = ([[s, d, m + TRANSPOSE] for s, d, m in rows] for rows in (melody, counter))
    mel = [[s, d, m, 'intro'] for s, d, m in melody if INTRO - 0.5 <= s < INTRO]  # the pickup into the tune
    ctr, chords, bars = [], [(0.0, float(INTRO), 'A7')], []
    at = float(INTRO)
    for a, b, label in SEGMENTS:
        cut = lambda rows, out: out.extend([at + s - a, d, m, label] for s, d, m in rows if a <= s < b)
        cut(melody, mel)
        cut(counter, ctr)
        for s, e, c in harmony:
            lo, hi = max(s, a), min(e, b)
            if lo < hi:
                chords.append((at + lo - a, at + hi - a, c))
        bars += [(at + i, label) for i in range(0, b - a, 2)]
        at += b - a
    for out in (mel, ctr):
        assert all(s + d <= next((n[0] for n in out if n[0] > s), 1e9) + 1e-6 for s, d, *_ in out), 'overlapping notes after the cuts'
    final = mel[-1][0]
    mel[-1][1] = ctr[-1][1] = 2.0  # the last chord rings two beats in every voice
    chords[-1] = (final, final + 2, chords[-1][2])
    assert [tuple(n[:3]) for n in mel[-5:]] == ENDING and chords[-4:] == CADENCE, 'the cadence moved: review'
    return mel, ctr, chords, bars, final


def tempo_grid(final):
    return np.arange((final + 5) * SUB + 1) * (60.0 / BPM / SUB)


# ------------------------------------------------------------------ chart
def build_chart(mel, bars, final, sec):
    big = {*PHRASES, final}  # phrase starts and the last hit
    bar_of = lambda beat: max((b, l) for b, l in bars if b <= beat + 1e-6)
    sec_idx = {}
    for b, l in bars:
        sec_idx.setdefault(l, []).append(b)
    level = {}
    for s, d, m, label in mel:
        off = (s - INTRO) % 2
        if s < INTRO or ROLL[0] <= s < ROLL[1] or abs(off * 2 - round(off * 2)) > 1e-6:
            continue  # no sixteenths on any level, and nothing under the balloon
        b0, lab = bar_of(s)
        idx = sec_idx[lab].index(b0)
        if any(abs(s - g) < 1e-6 for g in big):
            level[s] = 0
        elif off < 1e-6:
            level[s] = 1 if idx % 8 == 3 else 0
        elif abs(off - 1) < 1e-6:
            level[s] = 1 if idx % 2 or lab != 'A' else 2
        elif lab == 'A' and not idx % 2:
            continue  # first strain: half beats only on every other bar, the song builds
        else:
            level[s] = 2
    taps = [dict(beat=s, dur=d, pitch=m, level=level[s], big=any(abs(s - g) < 1e-6 for g in big)) for s, d, m, _ in mel if s in level]
    assert set(HOLDS) <= {t['beat'] for t in taps if t['level'] <= 1 and not t['big']}, 'a hold lost its note'
    for t in taps:  # MANTÉN (NORMAL up), released a beat before the note ends
        t['end'] = t['beat'] + t['dur'] - 1 if t['beat'] in HOLDS else 0
    last = None
    for t in taps:
        t['side'] = 'don' if last is None else 'ka' if t['pitch'] > last['pitch'] else 'don' if t['pitch'] < last['pitch'] else last['side']
        last = t
    for lvl in range(3):  # no more than 4 of a side in a row on any level
        for _ in range(1000):
            run, flip = [], None
            for t in taps:
                if t['level'] > lvl or t['big']:
                    if t['big']: run = []
                    continue
                run = run + [t] if run and run[0]['side'] == t['side'] else [t]
                if len(run) > 4:
                    flip = next(m for m in reversed(run) if m['level'] == lvl)
                    break
            if not flip: break
            flip['side'] = 'ka' if flip['side'] == 'don' else 'don'
        else:
            raise AssertionError('side runs do not settle')
    r4 = lambda x: round(x, 4)
    notes = [[r4(sec(t['beat'])), t['side'], t['level'], int(t['big']), r4(sec(t['end'])) if t['end'] else 0] for t in taps]
    return taps, notes


# ------------------------------------------------------------------ accompaniment
def build_accompaniment(mel, chords, bars, final, taps):
    chord_at = lambda beat: next(c for s, e, c in reversed(chords) if s <= beat + 1e-6)
    sounding = lambda b0, b1: [m for s, d, m, _ in mel if s < b1 - 1e-6 and s + d > b0 + 1e-6 and d >= 0.5]
    hits, bass, stabs, arp = [], [], [], []

    def oompah(b, octave_echo):
        fold = lambda n: n if n <= 49 else n - 12  # same D2..C#3 register as bass_midi
        for i in range(2):
            chord = chord_at(b + i)  # a chord may change in the middle of the bar
            root = bass_midi(ROOTS[chord])
            fifth, third = fold(root + 7), fold(root + (CH[chord][1] - CH[chord][0]) % 12)
            # "oom" on the root, "pah" bass on the fifth; a chord that arrives on the second beat starts on its root
            want = fifth if i and chord == chord_at(b) else root
            # the first chord tone that does not rub a semitone against the tune (a passing b9 over A7)
            rubs = lambda n: any((m - n) % 12 in (1, 11) for m in sounding(b + i, b + i + 1))
            note = next((n for n in (want, root, fifth, third) if not rubs(n)), want)
            bass.append((b + i, 0.46, note))
            if octave_echo:
                bass.append((b + i + 0.5, 0.42, note + 12))

    for i in range(INTRO):  # timbal + shaker, then kick, bass and rising stabs from the fifth beat
        hits += [(float(i), 'don', 0.7), (i + 0.75, 'ka', 0.5)]
        hits += [(i + k / 4, 'hat', 0.55 if k == 2 else 0.3) for k in range(4)]
        if i >= INTRO / 2:
            hits.append((float(i), 'kick', 1.0))
            if i % 2:
                hits.append((float(i), 'clap', 0.8))
            bass.append((i + 0.5, 0.42, bass_midi('A') + (12 if i % 2 else 0)))
            stabs.append((i + 0.5, 'A7', (50, 55, 59, 64)[i - INTRO // 2]))
    hits += [(INTRO - 2 + i / 8, 'snare', 0.35 + 0.6 * i / 16) for i in range(16)]
    hits.append((float(INTRO - 2), 'swell', 2.0))

    prev = None
    for b0, lab in bars:
        if b0 >= final:
            continue
        if lab != prev:
            hits.append((b0, 'crash', 0.85))
            prev = lab
        for kind, pat in PAT[lab].items():
            for i in range(8):
                c = pat[i]
                if c != '.':
                    hits.append((b0 + i / 4, kind, 1.0 if c == 'x' else 0.55))
        if lab == 'F':
            hits += [(b0, 'boom', 1.0), (b0 + 1, 'boom', 1.0), (b0 + 1, 'fclap', 0.8)]
        oompah(b0, lab in 'CF')
        for k in (0.5, 1.5):  # the polka's "pah" on the off-beats
            stabs.append((b0 + k, chord_at(b0 + k)))
        if lab in 'CF':
            for i in range(8):
                b = b0 + i / 4
                tones = CH[chord_at(b)][:3]
                k = [0, 1, 2, 1, 2, 0, 1, 2][i]
                pitch = 60 + tones[k % len(tones)] + (12 if k == 2 else 0)
                if not any((pitch - m) % 12 in (1, 11) for m in sounding(b, b + 0.25)):
                    arp.append((b, pitch))

    for t in taps:
        if t['level'] <= 1 and t['beat'] < final:
            hits.append((t['beat'], t['side'], 0.65 if t['side'] == 'don' else 0.45))

    a, z = ROLL
    hits += [(a + i / 8, 'snare', 0.25 + 0.55 * i / 31) for i in range(32)]
    hits.append((float(a), 'riser', float(z - a)))
    # the close: nothing from the patterns, the whole band on each of the last five beats, growing
    close = final - 4
    for rows in (hits, bass, stabs, arp):
        rows[:] = [r for r in rows if r[0] < close]
    for i, note in enumerate((40, 44, 45, 49, 38)):
        b = close + i
        stabs.append((b, chord_at(b)))
        bass.append((b, (0.62, 0.68, 0.74, 0.8, 2.0)[i], note))
        hits += [(b, 'boom', 0.88 + 0.03 * i), (b, 'tim', 0.64 + 0.1 * i), (b, 'don', 0.52 + 0.12 * i),
                 (b, 'kick', 0.72 + 0.07 * i), (b, 'clap', (0.28, 0.56, 0.45, 0.78, 0.9)[i])]
        if i in (1, 3):
            hits.append((b + 0.5, 'tim', 0.36))
            stabs.append((b + 0.5, chord_at(b), 51))
    hits.append((final, 'crash', 1.0))
    clashes = [(round(bs, 2), bm, m) for bs, bd, bm in bass for m in sounding(bs, bs + bd) if (m - bm) % 12 in (1, 11)]
    assert not clashes, f'bass rubs a semitone against the tune: {clashes[:8]}'
    return hits, bass, stabs, arp


def retongue(rows, final):
    """The two long notes of the close, tongued again as crotchet, quaver, quaver (audio only: the chart holds them)."""
    *body, first, second, last = rows
    assert first[0] == final - 4 and second[0] == final - 2 and last[0] == final, 'the cadence moved: review'
    return body + [[s + o, d, m, l] for s, _, m, l in (first, second) for o, d in ((0, 1), (1, 0.5), (1.5, 0.5))] + [last]


def gralla_lead(f, dur, detune=0.0):
    """Festive gralla/brass: nasal body boosted around 1.2-2.2 kHz, a tongued attack, a late gentle vibrato on held notes."""
    t = np.arange(int(dur * SR)) / SR
    vib = 0.0055 if dur > 0.35 else 0.0
    ph = 2 * np.pi * f * 2 ** (detune / 1200) * np.cumsum(1 + vib * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.14) / 0.25, 0, 1)) / SR
    amps = [(n, n ** -1.05 * (1 + 1.8 * np.exp(-((n * f - 1700) / 600) ** 2)) * (0.7 if n % 2 == 0 else 1.0))
            for n in range(1, 24) if n * f < 5200]
    w = sum(a * np.sin(n * ph) for n, a in amps) / np.sqrt(sum(a * a for _, a in amps))
    w = np.tanh(w * 1.4) / np.tanh(1.4)  # brass punch without buzz
    tongue = (noise[:len(t)] - lp(noise[:len(t)], 0.6)) * np.exp(-t / 0.010) * 0.10
    return lp(w + tongue, 0.12) * adsr(t, dur, 0.006, 0.07, 0.82, 0.10)


# ------------------------------------------------------------------ festival drums, ported from lane/festival.js + band.js
def lane_noise():
    s, out = 0x19d5e24b, np.empty(int(SR * 0.5))
    for i in range(len(out)):
        s = (s * 1664525 + 1013904223) & 0xffffffff
        out[i] = s / 0x80000000 - 1
    return out


NOISE = lane_noise()


def bandpass(x, freq, q):
    """WebAudio's bandpass biquad; `freq` may change sample by sample."""
    w = 2 * np.pi * np.broadcast_to(freq, x.shape) / SR
    alpha = np.sin(w) / (2 * q)
    a0, a1, a2 = 1 + alpha, -2 * np.cos(w), 1 - alpha
    b = alpha / a0
    y = np.zeros(len(x))
    x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        y[i] = b[i] * (x[i] - x2) - a1[i] / a0[i] * y1 - a2[i] / a0[i] * y2
        x2, x1, y2, y1 = x1, x[i], y1, y[i]
    return y


def perc_env(peak, atk, dec, tail):
    t = np.arange(int((dec + tail) * SR)) / SR
    env = np.where(t < atk, 1e-4 + (peak - 1e-4) * t / atk, peak * (2e-4 / peak) ** (np.clip(t - atk, 0, None) / (dec - atk)))
    return np.where(t > dec, 2e-4 * np.clip(1 - (t - dec) / tail, 0, 1), env)


def noise_hit(at, freq, q, dur, peak, atk):
    env = perc_env(peak, atk, max(0.01, dur), 0.008)
    i = (int((at * 3.7 % 0.35) * SR) + np.arange(len(env))) % len(NOISE)
    return bandpass(NOISE[i], freq, q) * env


def drum_osc(wave, f0, f1, sweep, dec, peak, atk):
    env = perc_env(peak, atk, dec, 0.01)
    t = np.arange(len(env)) / SR
    phase = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** np.clip(t / sweep, 0, 1)) / SR
    if wave == 'sine':
        return np.sin(phase) * env
    odd = range(1, 16, 2)
    if wave == 'square':
        return 4 / np.pi * sum(np.sin(n * phase) / n for n in odd) * env
    return 8 / np.pi ** 2 * sum((-1) ** (n // 2) * np.sin(n * phase) / n ** 2 for n in odd) * env


def boom(at, v):
    parts = (drum_osc('sine', 240, 50, 0.07, 0.34, 1.3 * v, 0.002), drum_osc('square', 210, 80, 0.05, 0.14, 0.5 * v, 0.001),
             drum_osc('triangle', 700, 200, 0.018, 0.05, 0.7 * v, 0.001), noise_hit(at, 3200, 0.8, 0.015, 0.35 * v, 0.001))
    w = np.zeros(max(map(len, parts)))
    for part in parts:
        w[:len(part)] += part
    return w


def fclap(at, v):
    w = np.zeros(int(0.16 * SR))
    for d, k in ((0, 0.7), (0.011, 0.8), (0.023, 1.0)):
        x = noise_hit(at + d, 1350, 1.1, 0.12 if d else 0.012, 0.2 * v * k, 0.001)
        i = int(d * SR)
        w[i:i + len(x)] += x
    return w


def riser(length):
    t = np.arange(int((length + 0.02) * SR)) / SR
    k = np.clip(t / length, 0, 1)
    gain = np.where(t < length, 1e-4 * (0.16 / 1e-4) ** k, 0.16 * np.clip(1 - (t - length) / 0.02, 0, 1))
    return bandpass(NOISE[np.arange(len(t)) % len(NOISE)], 400 * (7000 / 400) ** k, 1.4) * gain


def render(mel, ctr, chords, hits, bass, stabs, arp, sec, final):
    N = int((sec(final + 2) + 2.0) * SR)
    stem = {k: np.zeros((N, 2)) for k in GAIN}
    span = lambda b, d: sec(b + d) - sec(b)
    voices = ((0, 0, 1.0), (6, -0.35, 0.45), (-6, 0.35, 0.45))  # two grallas a hair apart, as on the Aligot
    for rows, key, cfg in ((mel, 'lead', voices), (ctr, 'counter', voices[1:3])):
        for s, d, m, _ in rows:
            total = max(0.05, span(s, d) - 0.014) + 0.08
            for det, pan, g in cfg:
                w = gralla_lead(hz(m), total, det)
                if abs(s - final) < 1e-6:
                    w = w * np.clip(1 - np.arange(len(w)) / SR / total, 0, 1) ** 1.5
                put(stem[key], sec(s), w * g, pan)
    for s, e, c in chords:
        dur = span(s, e - s)
        for m in voicing(c, 50):
            for det, pan in ((-10, -0.8), (10, 0.8)):
                w, t = additive(hz(m), dur + 0.2, 2.0, 1.0, det, fmax=2800)
                put(stem['pad'], sec(s), w * adsr(t, dur + 0.2, 0.14, 0.2), pan)
    for s, c, *low in stabs:
        for m in voicing(c, *(low or [55]))[:3]:
            for det, pan in ((-7, -0.45), (7, 0.45)):
                put(stem['stab'], sec(s), rave_stab(hz(m), 0.18, det), pan)
    for i, (s, m) in enumerate(arp):
        dur = span(s, 0.25)
        w, t = additive(hz(m), dur, 1.45, 9.5, fmax=4000)
        put(stem['arp'], sec(s), note_gate(w * np.exp(-t / 0.055), dur) * 0.55, -0.6 if i % 2 else 0.6)
    for s, d, m in bass:
        put(stem['bass'], sec(s), clean_techno_bass(hz(m), max(0.04, span(s, d) - 0.010) + 0.025))
    kicks, booms = [], []
    for b, kind, v in hits:
        if kind == 'swell':
            put(stem['drums'], sec(b), swell(v, span(b, v) / v) * 1.15)
            continue
        if kind in FESTIVAL:
            at = sec(b)
            if kind == 'boom': booms.append(at)
            put(stem['club'], at, riser(span(b, v)) if kind == 'riser' else (boom if kind == 'boom' else fclap)(at, v))
            continue
        if kind == 'kick': kicks.append(b)
        put(stem[BUS.get(kind, 'drums')], sec(b), drum_909(kind, v), PAN.get(kind, 0))
    duck = np.ones(N)
    for b in kicks:
        i = int(sec(b) * SR)
        n = min(int(0.22 * SR), N - i)
        depth = 0.2 if b >= FINALE else 0.5  # the finale never ducks below 0.8
        duck[i:i + n] = np.minimum(duck[i:i + n], 1 - depth * np.exp(-np.arange(n) / SR / 0.075))
    t = np.arange(int(0.24 * SR)) / SR
    pump = np.interp(t, (0, 0.012, 0.24), (1, 0.8, 1))  # a light breath under each boom; the voices never duck
    for at in booms:
        i = int(at * SR)
        duck[i:i + len(pump)] = np.minimum(duck[i:i + len(pump)], pump[:N - i])
    stem['club'] = 0.7 * np.tanh(stem['club'] / 0.7)  # clip the bombo's first-ms peak so it does not set the master's level
    for k in BED:
        stem[k] *= duck[:, None]
    dry = sum(stem[k] * g for k, g in GAIN.items())
    send = (stem['lead'] + stem['counter']) * 0.24 + stem['pad'] * 0.05 + stem['stab'] * 0.08 + stem['arp'] * 0.08 + stem['drums'] * 0.06
    mix = master(dry, send, reverb_ir(), N) * (10 ** (0.9 / 20))  # about -15 LUFS, like the other Tap songs
    fade, tail = int(1.3 * SR), int((sec(final + 2) + 0.35) * SR)
    mix[tail:tail + fade] *= np.linspace(1, 0, fade)[:, None][:len(mix) - tail]
    mix[tail + fade:] = 0
    return mix


def song_json(sec, notes, final, audio_sha):
    r4 = lambda x: round(x, 4)
    duration = sec(final + 2) + 2.0
    return {
        'song': SONG_ID, 'revision': REVISION,
        'bpm': BPM,
        'duration': r4(duration),
        'end': r4(sec(final)),
        'tail': float(np.floor(duration * 10) / 10),
        'finale': r4(sec(FINALE)),
        'arrangement': [[0, 'intro'], [INTRO, 'A'], [40, 'B'], [112, 'C'], [FINALE, 'D']],
        'sections': [[0, 'A'], [r4(sec(112)), 'B'], [r4(sec(FINALE)), 'B']],
        'beats': [r4(sec(b)) for b in range(int(final) + 5)],
        'balloons': [list(ROLL)],
        'easyHolds': False,
        'notes': notes,
        'audio': f'music/{MP3}?v={audio_sha[:12]}',
    }


def main():
    mel, ctr, chords, bars, final = unfold()
    ST = tempo_grid(final)
    sec = lambda b: float(np.interp(b * SUB, np.arange(len(ST)), ST))
    taps, notes = build_chart(mel, bars, final, sec)
    for lvl in range(3):  # self-check: playable gaps per level (tests/game/chart-playable.mjs) and nesting
        ts = [n[0] for n in notes if n[2] <= lvl]
        assert min(np.diff(ts)) >= [0.39, 0.39, 0.19][lvl] - 1e-3, f'level {lvl} too dense'
    hits, bass, stabs, arp = build_accompaniment(mel, chords, bars, final, taps)
    out = ROOT / 'public/music' / MP3
    if '--json-only' not in sys.argv:
        mix = render(retongue(mel, final), retongue(ctr, final), chords, hits, bass, stabs, arp, sec, final)
        mp3(mix, out)
        PREVIEW.mkdir(parents=True, exist_ok=True)
        mp3(mix, PREVIEW / MP3)
    sha = hashlib.sha256(out.read_bytes()).hexdigest() if out.exists() else '0' * 64
    song = song_json(sec, notes, final, sha)
    (ROOT / 'src/song-polca-cervesa.json').write_text(json.dumps(song, separators=(',', ':')) + '\n')
    counts = [sum(1 for n in notes if n[2] <= lvl) for lvl in range(3)]
    print(f'polca-cervesa: first note {sec(INTRO):.2f}s, end {song["end"]}s, duration {song["duration"]}s, finale {song["finale"]}s, '
          f'notes per level {counts}, big {sum(n[3] for n in notes)}, holds {sum(1 for n in notes if n[4])}')


if __name__ == '__main__':
    main()
