"""Aligot (pasdoble), Manel Sederra i Puigferrer, adapt. Els Vernets: the Tap Tap Dance song and its chart.

Notes, counter-melody and harmony come from src/jocs/songs/aligot.js (the transcription of the gralla archive's
Gralla 1, Gralla 2 and Gralla baixa), so the mini-games and this song play the same score. The festive accompaniment
(pasdoble oom-pah bass, off-beat stabs, timbal, taiko, a kick that enters with the bridge and, in the finale, Mulassa
Lane's festival techno bombo with its pump) is ours, not the composer's.

Form (source beats, 2/4, a quarter per beat): an 8-beat intro, then
  [0, 42)    first strain A-B-C, jumping to the C' close as the mini-games do (skip 42 -> 74)
  [74, 138)  C' close, the return of A, the bridge and the fanfare into the trio
  [202, 266) the trio's second pass (identical to the first) with the score's own cadence; a 4-beat balloon roll
             into the finale at 142-146; over the cadence's last 4 beats the groove stops for one stacked hit a beat

Outputs: src/song-aligot.json, public/music/aligot.mp3 and, for local preview only, output/aligot/ (gitignored).
Run: uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido tools/music/build_aligot.py [--json-only]
"""
import hashlib
import json
import re
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from scipy.signal import lfilter
from synth import SR, hz, lp, put, additive, adsr, note_gate, swell, noise
from build_drac import reverb_ir, master
from build_medley_nadalenc import bass_midi, drum_909, rave_stab, clean_techno_bass, mp3, PAN, BUS

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'src/jocs/songs/aligot.js'
PREVIEW = ROOT / 'output/aligot'
MP3 = 'aligot.mp3'
SONG_ID = 'aligot'
REVISION = 7
SUB = 12
INTRO = 8
SEGMENTS = [(0, 42, 'A'), (74, 138, 'B'), (202, 266, 'C')]
FINALE = 146  # FINAL ESBOJARRAT and the techno floor: the trio's second half (source beat 234), ~15 s from the end
BALLOONS = [[142, 146]]  # timbal roll and riser into the drop; the tune keeps playing, its taps give way to the balloon
TEMPO = [(0, 132), (50, 134), (114, 138), (180, 138)]  # timeline beat -> BPM, linear between knots

CH = {
    'E': (4, 8, 11), 'Dm': (2, 5, 9), 'F': (5, 9, 0), 'Am': (9, 0, 4), 'C': (0, 4, 7),
    'G7': (7, 11, 2, 5), 'A7': (9, 1, 4, 7), 'B7': (11, 3, 6, 9),
}
ROOTS = {'E': 'E', 'Dm': 'D', 'F': 'F', 'Am': 'A', 'C': 'C', 'G7': 'G', 'A7': 'A', 'B7': 'B'}

PAT = {
    'A':    dict(kick='x.......', clap='....x...', hat='o.o.o.o.'),  # pasdoble march: no four-on-the-floor yet
    'B':    dict(kick='x...x...', clap='....x...', ohat='..o...o.', hat='o.o.o.o.'),
    'C':    dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'F':    dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),  # the full band, plus Lane's boom and clap
}
# The game's own harmony where the transcription holds G7 over the tune's F -> E resolution (mini-games keep theirs)
HARMONY_FIX = {(154, 165, 'G7'): [(154, 161, 'G7'), (161, 165, 'C')], (218, 229, 'G7'): [(218, 225, 'G7'), (225, 229, 'C')]}
GAIN = dict(lead=0.22, counter=0.065, pad=0.05, stab=0.12, arp=0.14, bass=0.33, drums=0.58, taiko=0.30, club=1.8)  # El Bequetero's drop mix


def read_source():
    text = SOURCE.read_text()
    grab = lambda name: json.loads(re.sub(r',\s*\]', ']', re.search(rf'const {name} = (\[.*?\]);', text, re.S).group(1)).replace("'", '"'))
    harmony = [r for s, e, c in grab('HARMONY') for r in HARMONY_FIX.get((s, e, c), [(s, e, c)])]
    return grab('MELODY'), grab('COUNTER'), harmony


def voicing(name, low):
    return sorted(low + (pc - low) % 12 for pc in CH[name])


# ------------------------------------------------------------------ form -> timeline
def unfold():
    melody, counter, harmony = read_source()
    mel, ctr, chords, bars = [], [], [(0.0, float(INTRO), 'E')], []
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
    mel[-1][1] = 2.0  # the score's last C rings out and fades
    return mel, ctr, chords, bars, final


def tempo_grid(final):
    xs, ys = zip(*TEMPO)
    sub = np.arange((final + 5) * SUB) / SUB
    bpm = np.interp(sub + 0.5 / SUB, xs, ys)
    return np.r_[0.0, np.cumsum(60.0 / bpm / SUB)]


# ------------------------------------------------------------------ chart
def build_chart(mel, bars, final, sec):
    # Phrase starts (source 0, 16, 32, 80, 96, 112, 124, trio 202, 234, 250), the cadence (262) and the last hit
    big = {8, 24, 40, 56, 72, 88, 100, 114, 146, 162, final - 2, final}
    bar_of = lambda beat: max((b, l) for b, l in bars if b <= beat + 1e-6)
    sec_idx = {}
    for b, l in bars:
        sec_idx.setdefault(l, []).append(b)
    level = {}
    for s, d, m, label in mel:
        off = (s - INTRO) % 2
        if s < INTRO or abs(off * 2 - round(off * 2)) > 1e-6 or any(a - 1e-6 < s < z - 1e-6 for a, z in BALLOONS):
            continue  # no sixteenths on any level, nothing to tap under a balloon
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
    for t in taps:  # MANTÉN on the long notes (NORMAL up), released a beat before the next one
        t['end'] = t['beat'] + t['dur'] - 1 if t['dur'] >= 2.5 and not t['big'] else 0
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

    def oompah(b, octave_echo, chord=None):
        fold = lambda n: n if n <= 49 else n - 12  # same D2..C#3 register as bass_midi
        for i in (0, 1):
            ch = chord or chord_at(b + i)  # each beat's own chord: B7 on beat 2 never keeps beat 1's D
            root = bass_midi(ROOTS[ch])
            fifth, third = fold(root + 7), fold(root + (CH[ch][1] - CH[ch][0]) % 12)
            want = fifth if i and ch == (chord or chord_at(b)) else root  # a new chord on beat 2 starts on its root
            # the first chord tone that does not rub a semitone against the tune (a passing b9 over A7)
            rubs = lambda n: any((m - n) % 12 in (1, 11) for m in sounding(b + i, b + i + 1))
            note = next((n for n in (want, root, fifth, third) if not rubs(n)), want)
            bass.append((b + i, 0.46, note))
            if octave_echo:
                bass.append((b + i + 0.5, 0.42, note + 12))

    # Intro in two layers: timbal, shaker and soft claps; then the kick, the bass and rising stabs into the tune's beat 1
    for i in range(INTRO):
        rise = (i + 1) / INTRO
        hits += [(i + k / 4, 'shaker', 0.5 + 0.4 * rise if k % 2 else 0.3 + 0.3 * rise) for k in range(4)]
        hits.append((float(i), 'tim', 0.55 + 0.35 * rise))
        if i % 2:
            hits.append((i + 0.5 if i == 3 else float(i), 'tim', 0.5))
            hits.append((float(i), 'clap', 0.45 if i < 4 else 0.85))
        if i >= 4:
            hits.append((float(i), 'kick', 0.8 + 0.2 * (i - 4) / 3))
            hits.append((i + 0.5, 'ohat', 0.4 + 0.15 * (i - 4)))
            stabs.append((i + 0.5, 'E'))
    oompah(4.0, True, 'E')
    bass += [(6.0, 0.46, bass_midi('E')), (7.0, 0.22, bass_midi('E') + 7), (7.5, 0.22, bass_midi('E') + 12)]  # pickup up to beat 1
    hits += [(INTRO - 1 + i / 8, 'snare', 0.4 + 0.55 * i / 8) for i in range(8)]
    hits.append((float(INTRO - 2), 'swell', 2.0))

    for a, z in BALLOONS:  # the build-up: a 32-stroke snare crescendo and the riser straight into the drop
        hits += [(a + i * (z - a) / 32, 'snare', 0.25 + 0.55 * i / 31) for i in range(32)]
        hits.append((a, 'riser', float(z - a)))
    prev = None
    for b0, lab in bars:
        lab = 'F' if lab == 'C' and b0 >= FINALE else lab
        if lab != prev:
            hits.append((b0, 'crash', 0.85))
            prev = lab
        for kind, pat in PAT[lab].items():
            for i in range(8):
                c = pat[i]
                if c != '.' and b0 + i / 4 < final - 1e-6:  # nothing past the last hit
                    hits.append((b0 + i / 4, kind, 1.0 if c == 'x' else 0.55))
        if lab == 'F' and b0 < final:
            hits += [(b0, 'boom', 1.0), (b0 + 1, 'boom', 1.0), (b0 + 1, 'fclap', 0.8)]
        if b0 >= final:
            continue
        oompah(b0, lab in 'CF')
        for k in (0.5, 1.5):  # the pasdoble's "pah" on the off-beats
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
        if t['level'] <= 1 and abs(t['beat'] - final) > 1e-6:
            hits.append((t['beat'], t['side'], 0.65 if t['side'] == 'don' else 0.45))

    hits += [(final, k, 1.0) for k in ('crash', 'don', 'boom', 'fclap')]  # one last impact
    stabs.append((final, 'C'))
    bass.append((final, 2.0, bass_midi('C')))  # the tonic rings with the last note
    clashes = [(round(bs, 2), bm, m) for bs, bd, bm in bass for m in sounding(bs, bs + bd) if (m - bm) % 12 in (1, 11)]
    assert not clashes, f'bass rubs a semitone against the tune: {clashes[:8]}'
    return hits, bass, stabs, arp


# ------------------------------------------------------------------ Mulassa Lane's festival drums (src/jocs/games/lane/festival.js)
WHITE = noise * 0.58  # the Web Audio noise buffer is uniform in [-1, 1]: the same spread as this normal noise scaled


def perc_env(n, peak, atk, dec, tail):
    """band.js percEnv: linear up to the peak, exponential down to 0.0002 by `dec`, then linear to silence."""
    t = np.arange(n) / SR
    up = 0.0001 + (peak - 0.0001) * t / atk
    down = peak * (0.0002 / peak) ** np.clip((t - atk) / (dec - atk), 0, 1)
    env = np.where(t < atk, up, np.where(t < dec, down, 0.0002 * np.clip(1 - (t - dec) / tail, 0, 1)))
    return env * (t < dec + tail)


def bandpass(x, f, q):
    w = 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    return lfilter([al, 0, -al], [1 + al, -2 * np.cos(w), 1 - al], x)


def drum_osc(shape, f0, f1, sweep, dec, peak, atk):
    n = int((dec + 0.02) * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(np.where(t < sweep, f0 * (f1 / f0) ** (t / sweep), f1)) / SR
    w = {'sine': np.sin(ph), 'square': np.sign(np.sin(ph)), 'triangle': 2 / np.pi * np.arcsin(np.sin(ph))}[shape]
    return w * perc_env(n, peak, atk, dec, 0.01)


def noise_hit(f, q, dur, peak, atk):
    n = int((max(0.01, dur) + 0.018) * SR)
    return bandpass(WHITE[:n], f, q) * perc_env(n, peak, atk, max(0.01, dur), 0.008)


FEST = {}


def boom(v):
    if 'boom' not in FEST:
        parts = [drum_osc('sine', 240, 50, 0.07, 0.34, 1.3, 0.002), drum_osc('square', 210, 80, 0.05, 0.14, 0.5, 0.001),
                 drum_osc('triangle', 700, 200, 0.018, 0.05, 0.7, 0.001), noise_hit(3200, 0.8, 0.015, 0.35, 0.001)]
        out = np.zeros(max(map(len, parts)))
        for x in parts:
            out[:len(x)] += x
        FEST['boom'] = out
    return v * FEST['boom']


def fest_clap(v):
    out = np.zeros(int(0.2 * SR))
    for d, k in ((0, 0.7), (0.011, 0.8), (0.023, 1)):
        x = noise_hit(1350, 1.1, 0.12 if d else 0.012, 0.2 * k, 0.001)
        out[int(d * SR):int(d * SR) + len(x)] += x[:len(out) - int(d * SR)]
    return v * out


def riser(length):
    """Bandpass noise (Q 1.4) sweeping 400 -> 7000 Hz, its gain swelling exponentially into the drop."""
    n = int((length + 0.02) * SR)
    t = np.arange(n) / SR
    f = 400 * (7000 / 400) ** np.clip(t / length, 0, 1)
    x, y, out = WHITE[:n], [0.0, 0.0], np.zeros(n)
    x1 = x2 = 0.0
    for i in range(n):  # a time-varying biquad, sample by sample
        w = 2 * np.pi * f[i] / SR
        al = np.sin(w) / 2.8
        a0 = 1 + al
        out[i] = (al * x[i] - al * x2 + 2 * np.cos(w) * y[0] - (1 - al) * y[1]) / a0
        x2, x1, y = x1, x[i], [out[i], y[0]]
    g = np.where(t < length, 0.0001 * (0.16 / 0.0001) ** (t / length), 0.16 * np.clip(1 - (t - length) / 0.02, 0, 1))
    return out * g


# The close: from 4 beats before the last C the groove stops; each beat is one stacked hit (bombo, timbal, taiko, kick,
# a clap that grows) over a rising bass, with its own second-gralla line, and a single crash on the last C
CLOSE_BASS = [43, 47, 48, 52, 48]
CLOSE_COUNTER = [(0.78, 65), (0.8, 67), (0.85, 64), (0.9, 67), (1.6, 64)]


def close(mel, ctr, chords, hits, bass, stabs, arp, final):
    a = final - 4
    for rows in (hits, bass, stabs, arp):
        rows[:] = [r for r in rows if r[0] < a]
    ctr[:] = [r for r in ctr if r[0] < a] + [[a + i, d, n, mel[-1][3]] for i, (d, n) in enumerate(CLOSE_COUNTER)]
    for i, n in enumerate(CLOSE_BASS):
        b = a + i
        stabs.append((b, next(c for s, e, c in chords if s <= b < e)))
        bass.append((b, [0.62, 0.68, 0.74, 0.8, mel[-1][1]][i], n))
        for k, v in (('boom', 0.88 + 0.03 * i), ('tim', 0.64 + 0.1 * i), ('don', 0.52 + 0.12 * i), ('kick', 0.72 + 0.07 * i),
                     ('clap', [0.28, 0.56, 0.45, 0.78, 0.9][i])):
            hits.append((b, k, v))
    hits.append((final, 'crash', 1.0))
    assert all(b <= final and b % 1 == 0 for b, k, v in hits if b >= a), 'the close is one hit per beat, nothing after the last'
    clashes = [(b, n, m) for b, d, n in bass if b >= a for s, dd, m, _ in mel if s < b + d - 1e-6 and s + dd > b + 1e-6 and (m - n) % 12 in (1, 11)]
    assert not clashes, f'the close rubs a semitone: {clashes}'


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


def render(mel, ctr, chords, hits, bass, stabs, arp, sec, final):
    N = int((sec(final + 2) + 2.0) * SR)
    stem = {k: np.zeros((N, 2)) for k in GAIN}
    span = lambda b, d: sec(b + d) - sec(b)
    voices = ((0, 0, 1.0), (6, -0.35, 0.45), (-6, 0.35, 0.45))  # two grallas a hair apart, not a supersaw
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
    for s, c in stabs:
        for m in voicing(c, 55)[:3]:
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
        if kind in ('boom', 'fclap', 'riser'):
            if kind == 'boom': booms.append(b)
            put(stem['club'], sec(b), boom(v) if kind == 'boom' else fest_clap(v) if kind == 'fclap' else riser(span(b, v)))
            continue
        if kind == 'swell':
            put(stem['drums'], sec(b), swell(v, span(b, v) / v) * 1.15)
            continue
        if kind == 'kick': kicks.append(b)
        put(stem[BUS.get(kind, 'drums')], sec(b), drum_909(kind, v), PAN.get(kind, 0))
    duck = np.ones(N)
    for b in kicks:
        i = int(sec(b) * SR)
        n = min(int(0.22 * SR), N - i)
        duck[i:i + n] = np.minimum(duck[i:i + n], 1 - 0.5 * np.exp(-np.arange(n) / SR / 0.075))
    stem['club'] = 0.7 * np.tanh(stem['club'] / 0.7)  # clip the bombo's first-ms peak so it does not set the master's level
    drop = int(sec(FINALE) * SR)
    duck[drop:] = np.maximum(duck[drop:], 0.80)  # the finale's kick ducking stays gentle: no voice disappears
    for b in booms:  # festival.js pump, gentler: the bed dips to 0.80 in 12 ms and is back at 1 by 240 ms (never lead/counter)
        i = int(sec(b) * SR)
        n = min(int(0.24 * SR), N - i)
        t = np.arange(n) / SR
        duck[i:i + n] = np.minimum(duck[i:i + n], np.where(t < 0.012, 1 - 0.2 * t / 0.012, 0.80 + 0.2 * (t - 0.012) / 0.228))
    for k in ('pad', 'stab', 'bass', 'arp'):
        stem[k] *= duck[:, None]
    dry = sum(stem[k] * g for k, g in GAIN.items())
    send = (stem['lead'] + stem['counter']) * 0.24 + stem['pad'] * 0.05 + stem['stab'] * 0.08 + stem['arp'] * 0.08 + stem['drums'] * 0.06
    mix = master(dry, send, reverb_ir(), N) * (10 ** (1.3 / 20))  # about -15 LUFS, like the other Tap songs
    fade, tail = int(1.3 * SR), int((sec(final + 2) + 0.35) * SR)
    mix[tail:tail + fade] *= np.linspace(1, 0, fade)[:, None][:len(mix) - tail]
    mix[tail + fade:] = 0
    return mix


def song_json(sec, notes, final, audio_sha):
    r4 = lambda x: round(x, 4)
    finale = FINALE
    duration = sec(final + 2) + 2.0
    return {
        'song': SONG_ID, 'revision': REVISION,
        'bpm': TEMPO[0][1],
        'duration': r4(duration),
        'end': r4(sec(final)),
        'tail': float(np.floor(duration * 10) / 10),
        'finale': r4(sec(finale)),
        'arrangement': [[0, 'intro'], [INTRO, 'A'], [50, 'B'], [114, 'C'], [BALLOONS[0][0], 'break', 0], [FINALE, 'D', 2]],
        'sections': [[0, 'A'], [r4(sec(114)), 'B'], [r4(sec(finale)), 'B']],
        'beats': [r4(sec(b)) for b in range(int(final) + 5)],
        'balloons': BALLOONS,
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
    close(mel, ctr, chords, hits, bass, stabs, arp, final)
    out = ROOT / 'public/music' / MP3
    if '--json-only' not in sys.argv:
        mix = render(mel, ctr, chords, hits, bass, stabs, arp, sec, final)
        mp3(mix, out)
        PREVIEW.mkdir(parents=True, exist_ok=True)
        mp3(mix, PREVIEW / MP3)
    sha = hashlib.sha256(out.read_bytes()).hexdigest() if out.exists() else '0' * 64
    song = song_json(sec, notes, final, sha)
    (ROOT / 'src/song-aligot.json').write_text(json.dumps(song, separators=(',', ':')) + '\n')
    counts = [sum(1 for n in notes if n[2] <= lvl) for lvl in range(3)]
    print(f'aligot: first note {sec(INTRO):.2f}s, end {song["end"]}s, duration {song["duration"]}s, finale {song["finale"]}s, '
          f'notes per level {counts}, big {sum(n[3] for n in notes)}, holds {sum(1 for n in notes if n[4])}')


if __name__ == '__main__':
    main()
