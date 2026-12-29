"""El Bequetero (pasdoble), Gustavo Pascual Falcó: the Tap Tap Dance song and its chart.

Notes, counter-melody and harmony come from src/jocs/songs/bequetero.js (the transcription of the gralla archive's
Gralla 1 and Gralla 2), so the mini-games and this song play the same score. The festive accompaniment (pasdoble
oom-pah bass, off-beat stabs, timbal, taiko, a kick that enters with the second strain and, for the finale, Mulassa
Lane's festival bombo and clap over the full band with a gentle pump) is ours, not the composer's, and so is the
ending's climb to the high tonic (ENDING).
Same synth, mix and chart rules as build_aligot.py.

Form (source beats, 2/4, a quarter per beat): an 8-beat count-in on C (timbal and shaker, then kick, bass and stabs), then
  [0, 48)    the opening fanfare and the first strain
  [48, 100)  the C7-F strain and the trio's first pass
  [100, 134) the trio's second pass: a 4-beat balloon (snare roll and riser) into the finale from source 104,
             then the cadence climbing E5-G5-A5-B5 to C6

Outputs: src/song-bequetero.json, public/music/bequetero.mp3 and, for local preview only, output/bequetero/ (gitignored).
Run: uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido tools/music/build_bequetero.py [--json-only]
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
SOURCE = ROOT / 'src/jocs/songs/bequetero.js'
PREVIEW = ROOT / 'output/bequetero'
MP3 = 'bequetero.mp3'
SONG_ID = 'bequetero'
REVISION = 1
SUB = 12
INTRO = 8
INTRO_CHORD = 'C'
FINALE = 112  # timeline beat of the trio's second half (source 104): the FINAL ESBOJARRAT, ~12 s to the last hit
SEGMENTS = [(0, 48, 'A'), (48, 100, 'B'), (100, 134, 'C')]
# Timeline beats: the last bars climb to the high tonic instead of the duet's falling close; the counter follows in thirds
ENDING = [(136, 1, 76), (137, 1.5, 79), (138.5, .5, 79), (139, .5, 81), (139.5, .5, 83), (140, 2, 84)]
COUNTER_END = [(138.5, .5, 74), (139, .5, 77), (139.5, .5, 79), (140, 2, 76)]
CHORDS_END = [(136, 138, 'C'), (138, 140, 'G7'), (140, 142, 'C')]
TEMPO = [(0, 132), (56, 134), (108, 138), (150, 138)]  # timeline beat -> BPM, linear between knots

CH = {
    'C': (0, 4, 7), 'Dm': (2, 5, 9), 'F': (5, 9, 0), 'Am': (9, 0, 4), 'G': (7, 11, 2),
    'G7': (7, 11, 2, 5), 'C7': (0, 4, 7, 10), 'D7': (2, 6, 9, 0),
}
ROOTS = {'C': 'C', 'Dm': 'D', 'F': 'F', 'Am': 'A', 'G': 'G', 'G7': 'G', 'C7': 'C', 'D7': 'D'}

PAT = {
    'A':    dict(kick='x.......', clap='....x...', hat='o.o.o.o.'),  # pasdoble march: no four-on-the-floor yet
    'B':    dict(kick='x...x...', clap='....x...', ohat='..o...o.', hat='o.o.o.o.'),
    'C':    dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'F':    dict(boom='x...x...', fclap='....x...'),  # the finale: Lane's bombo and clap on top of the C groove
}
GAIN = dict(lead=0.22, counter=0.065, pad=0.05, stab=0.12, arp=0.14, bass=0.33, drums=0.58, taiko=0.30, club=1.8)  # the festival bombo leads the finale


def read_source():
    text = SOURCE.read_text()
    grab = lambda name: json.loads(re.sub(r',\s*\]', ']', re.search(rf'const {name} = (\[.*?\]);', text, re.S).group(1)).replace("'", '"'))
    return grab('MELODY'), grab('COUNTER'), grab('HARMONY')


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


def voicing(name, low):
    return sorted(low + (pc - low) % 12 for pc in CH[name])


# ------------------------------------------------------------------ form -> timeline
def unfold():
    melody, counter, harmony = read_source()
    mel, ctr, chords, bars = [], [], [(0.0, float(INTRO), INTRO_CHORD)], []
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
    lab = mel[-1][3]
    mel[:] = [n for n in mel if n[0] < ENDING[0][0]] + [[s, d, m, lab] for s, d, m in ENDING]
    ctr[:] = [n for n in ctr if n[0] < COUNTER_END[0][0]] + [[s, d, m, lab] for s, d, m in COUNTER_END]
    assert not [c for c in chords if c[0] < CHORDS_END[0][0] < c[1]], 'a chord straddles the new ending'
    chords[:] = [c for c in chords if c[1] <= CHORDS_END[0][0]] + CHORDS_END
    for out in (mel, ctr):
        assert all(s + d <= next((n[0] for n in out if n[0] > s), 1e9) + 1e-6 for s, d, *_ in out), 'overlapping notes after the cuts'
    final = mel[-1][0]
    mel[-1][1] = 2.0
    return mel, ctr, chords, bars, final


def tempo_grid(final):
    xs, ys = zip(*TEMPO)
    sub = np.arange((final + 5) * SUB) / SUB
    bpm = np.interp(sub + 0.5 / SUB, xs, ys)
    return np.r_[0.0, np.cumsum(60.0 / bpm / SUB)]


# ------------------------------------------------------------------ chart
def build_chart(mel, bars, final, sec):
    # Phrase starts (source 0, 8, 24, 40, 56, trio 72, 88, 104 = finale, 120) and the last hit
    big = {8, 16, 32, 48, 64, 80, 96, 112, 128, final}
    balloon = (FINALE - 4, FINALE)  # the build-up into the drop: the tune plays on, the chart leaves it to the balloon
    bar_of = lambda beat: max((b, l) for b, l in bars if b <= beat + 1e-6)
    sec_idx = {}
    for b, l in bars:
        sec_idx.setdefault(l, []).append(b)
    level = {}
    for s, d, m, label in mel:
        off = (s - INTRO) % 2
        if s < INTRO or abs(off * 2 - round(off * 2)) > 1e-6 or balloon[0] <= s < balloon[1]:
            continue  # no sixteenths on any level
        b0, lab = bar_of(s)
        idx = sec_idx[lab].index(b0)
        if any(abs(s - g) < 1e-6 for g in big):
            level[s] = 0
        elif off < 1e-6:
            level[s] = 1 if idx % 8 == 3 else 0
        elif abs(off - 1) < 1e-6:
            level[s] = 0 if lab != 'A' and idx % 2 else 1 if idx % 2 or lab != 'A' else 2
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
    return taps, notes, balloon


# ------------------------------------------------------------------ accompaniment
def build_accompaniment(mel, chords, bars, final, taps, balloon):
    chord_at = lambda beat: next(c for s, e, c in reversed(chords) if s <= beat + 1e-6)
    sounding = lambda b0, b1: [m for s, d, m, _ in mel if s < b1 - 1e-6 and s + d > b0 + 1e-6 and d >= 0.5]
    hits, bass, stabs, arp = [], [], [], []

    def oompah(b, octave_echo):
        fold = lambda n: n if n <= 49 else n - 12  # same D2..C#3 register as bass_midi
        for i in range(2):  # root then fifth, each on the chord of its own beat (the harmony moves mid-bar)
            chord = chord_at(b + i)
            root = bass_midi(ROOTS[chord])
            fifth, third = fold(root + 7), fold(root + (CH[chord][1] - CH[chord][0]) % 12)
            want = (root, fifth)[i] if chord_at(b) == chord else root
            # the first chord tone that does not rub a semitone against the tune (a passing b9 over A7)
            rubs = lambda n: any((m - n) % 12 in (1, 11) for m in sounding(b + i, b + i + 1))
            note = next((n for n in (want, root, fifth, third) if not rubs(n)), want)
            bass.append((b + i, 0.46, note))
            if octave_echo:
                bass.append((b + i + 0.5, 0.42, note + 12))

    half = INTRO // 2
    for i in range(INTRO):  # the colla arrives: timbal, shaker and soft claps, then the kick and bass join
        rise = (i + 1) / INTRO
        hits += [(float(i), 'tim', 0.55 + 0.35 * rise), (i + 0.5, 'tim', 0.3 + 0.2 * rise)]
        hits += [(i + k / 4, 'shaker', (0.6 if k % 2 else 0.35) * (0.7 + 0.3 * rise)) for k in range(4)]
        if i % 2:
            hits.append((float(i), 'clap', 0.4 if i < half else 0.85))
        if i >= half:
            hits += [(float(i), 'kick', 0.85 + 0.15 * rise), (i + 0.5, 'hat', 0.6)]
    oompah(float(half), True)
    bass += [(float(INTRO - 2), 0.46, bass_midi('C')), (INTRO - 1.0, 0.46, bass_midi('E')), (INTRO - 0.5, 0.42, bass_midi('F#'))]  # walk up to G
    stabs += [(half + 0.5, INTRO_CHORD, 55), (half + 1.5, INTRO_CHORD, 57), (half + 2.5, INTRO_CHORD, 60),
              (INTRO - 1.0, INTRO_CHORD, 62), (INTRO - 0.5, 'G7', 64)]  # stabs climbing into the fanfare
    hits += [(INTRO - 2 + i / 8, 'snare', 0.35 + 0.6 * i / 16) for i in range(16)]
    hits.append((float(INTRO - 2), 'swell', 2.0))

    prev = None
    for b0, lab in bars:
        if b0 >= final:
            continue  # the cadence is the stack below alone: no pattern after the last hit
        drop = b0 >= FINALE
        if (lab, drop) != prev:
            hits.append((b0, 'crash', 0.85))
            prev = (lab, drop)
        for kind, pat in [*PAT[lab].items(), *(PAT['F'].items() if drop else ())]:  # the drop adds to the band
            for i in range(8):
                c = pat[i]
                if c != '.':
                    hits.append((b0 + i / 4, kind, 1.0 if c == 'x' else 0.55))
        oompah(b0, lab == 'C')
        for k in (0.5, 1.5):  # the pasdoble's "pah" on the off-beats
            stabs.append((b0 + k, chord_at(b0 + k)))
        if lab == 'C':
            for i in range(8):
                b = b0 + i / 4
                tones = CH[chord_at(b)][:3]
                k = [0, 1, 2, 1, 2, 0, 1, 2][i]
                pitch = 60 + tones[k % len(tones)] + (12 if k == 2 else 0)
                if not any((pitch - m) % 12 in (1, 11) for m in sounding(b, b + 0.25)):
                    arp.append((b, pitch))

    for t in taps:
        if t['level'] <= 1 and t['beat'] != final:  # the last hit's stack already strikes there
            hits.append((t['beat'], t['side'], 0.65 if t['side'] == 'don' else 0.45))

    a, z = balloon
    hits += [(a + i / 8, 'snare', 0.25 + 0.55 * i / 31) for i in range(32)]  # the balloon's roll, building
    hits.append((float(a), 'riser', float(z - a)))  # Lane's noise riser into the drop
    for k in ('crash', 'don', 'boom', 'fclap'):  # one last impact, nothing after it
        hits.append((final, k, 1.0))
    stabs.append((final, 'C'))
    bass.append((final, 2.0, bass_midi('C')))
    clashes = [(round(bs, 2), bm, m) for bs, bd, bm in bass for m in sounding(bs, bs + bd) if (m - bm) % 12 in (1, 11)]
    assert not clashes, f'bass rubs a semitone against the tune: {clashes[:8]}'
    return hits, bass, stabs, arp


# ------------------------------------------------------------------ Mulassa Lane's festival drums (lane/festival.js, band.js)
def biquad_bp(x, f, q):
    """Web Audio's bandpass (RBJ, 0 dB peak); f may be an array, then the coefficients follow it every 64 samples."""
    f = np.broadcast_to(np.asarray(f, float), x.shape)
    out, zi = np.empty_like(x), np.zeros(2)
    for i in range(0, len(x), 64):
        w0 = 2 * np.pi * f[i] / SR
        al = np.sin(w0) / (2 * q)
        b, a = np.array([al, 0, -al]), np.array([1 + al, -2 * np.cos(w0), 1 - al])
        out[i:i + 64], zi = lfilter(b / a[0], a / a[0], x[i:i + 64], zi=zi)
    return out


def perc_env(t, peak, atk, dec, tail):
    """band.js percEnv: a linear attack, an exponential fall to 0.0002 at `dec`, then a short linear tail to silence."""
    fall = peak * (0.0002 / peak) ** np.clip((t - atk) / max(dec - atk, 1e-6), 0, 1)
    return np.where(t < atk, 0.0001 + (peak - 0.0001) * t / atk, np.where(t < dec, fall, 0.0002 * np.clip(1 - (t - dec) / tail, 0, 1)))


def drum_osc(kind, f0, f1, sweep, dec, peak, atk):
    t = np.arange(int((dec + 0.02) * SR)) / SR
    ph = 2 * np.pi * np.cumsum(np.where(t < sweep, f0 * (f1 / f0) ** (t / sweep), f1)) / SR
    odd = [k for k in range(1, 200, 2) if k * f0 < 18000]  # band-limited, as Web Audio's oscillators are
    w = {'sine': lambda: np.sin(ph),
         'square': lambda: 4 / np.pi * sum(np.sin(k * ph) / k for k in odd),
         'triangle': lambda: 8 / np.pi ** 2 * sum((-1) ** (k // 2) * np.sin(k * ph) / k ** 2 for k in odd)}[kind]()
    return w * perc_env(t, peak, atk, dec, 0.01)


def noise_hit(at_s, freq, q, dur, peak, atk):
    d = max(0.01, dur)
    t = np.arange(int((d + 0.018) * SR)) / SR
    o = int((at_s * 3.7) % 0.35 * SR)  # band.js starts the looped noise at a time-dependent offset
    return biquad_bp(np.resize(np.roll(noise, -o), len(t)), freq, q) * perc_env(t, peak, atk, d, 0.008)


def boom(v=1.0):
    parts = [drum_osc('sine', 240, 50, 0.07, 0.34, 1.3 * v, 0.002), drum_osc('square', 210, 80, 0.05, 0.14, 0.5 * v, 0.001),
             drum_osc('triangle', 700, 200, 0.018, 0.05, 0.7 * v, 0.001)]
    out = np.zeros(max(map(len, parts)))
    for p in parts:
        out[:len(p)] += p
    return out


def club_hit(kind, at_s, v):
    """One festival drum at `at_s` seconds: (offset in seconds, mono) pieces."""
    if kind == 'boom':
        return [(0.0, boom(v)), (0.0, noise_hit(at_s, 3200, 0.8, 0.015, 0.35 * v, 0.001))]
    v *= 0.8  # festival.js clap's default velocity
    return [(d, noise_hit(at_s + d, 1350, 1.1, 0.12 if d else 0.012, 0.2 * v * k, 0.001)) for d, k in ((0, 0.7), (0.011, 0.8), (0.023, 1))]


def riser(length):
    t = np.arange(int(length * SR)) / SR
    x = biquad_bp(np.resize(noise, len(t)), 400 * (7000 / 400) ** (t / length), 1.4)
    return x * 0.0001 * (0.16 / 0.0001) ** (t / length)


def render(mel, ctr, chords, hits, bass, stabs, arp, sec, final):
    N = int((sec(final + 2) + 2.0) * SR)
    stem = {k: np.zeros((N, 2)) for k in GAIN}
    span = lambda b, d: sec(b + d) - sec(b)
    voices = ((0, 0, 1.0), (6, -0.35, 0.45), (-6, 0.35, 0.45))  # a few grallers, not a supersaw
    for rows, key, cfg in ((mel, 'lead', voices), (ctr, 'counter', voices[1:3])):
        for s, d, m, _ in rows:
            total = max(0.05, span(s, d) - 0.014) + 0.08
            last = abs(s - final) < 1e-6
            for det, pan, g in cfg:
                w = gralla_lead(hz(m), total, det)
                if last:
                    w = w * np.clip(1 - np.arange(len(w)) / SR / total, 0, 1) ** 1.5
                put(stem[key], sec(s), w * g, pan)
    for s, e, c in chords:
        dur = span(s, e - s)
        for m in voicing(c, 50):
            for det, pan in ((-10, -0.8), (10, 0.8)):
                w, t = additive(hz(m), dur + 0.2, 2.0, 1.0, det, fmax=2800)
                put(stem['pad'], sec(s), w * adsr(t, dur + 0.2, 0.14, 0.2), pan)
    for s, c, *low in stabs:
        for m in voicing(c, low[0] if low else 55)[:3]:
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
        if kind == 'riser':
            put(stem['club'], sec(b), riser(span(b, v)))
            continue
        if kind in ('boom', 'fclap'):
            if kind == 'boom': booms.append(sec(b))
            for d, x in club_hit(kind, sec(b), v):
                put(stem['club'], sec(b) + d, x)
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
    duck[drop:] = np.maximum(duck[drop:], 0.8)  # in the drop the bed only breathes: the bombo's pump below sets it
    for at in booms:  # festival.js's pump shape, gentler (0.8, not 0.35): the band stays in front
        i = int(at * SR)
        env = np.interp(np.arange(int(0.24 * SR)) / SR, [0, 0.012, 0.24], [1, 0.8, 1])[:N - i]
        duck[i:i + len(env)] = np.minimum(duck[i:i + len(env)], env)
    for k in ('pad', 'stab', 'bass', 'arp'):
        stem[k] *= duck[:, None]
    dry = sum(stem[k] * g for k, g in GAIN.items())
    send = (stem['lead'] + stem['counter']) * 0.24 + stem['pad'] * 0.05 + stem['stab'] * 0.08 + stem['arp'] * 0.08 + stem['drums'] * 0.06
    mix = master(dry, send, reverb_ir(), N) * (10 ** (1.3 / 20))  # about -15 LUFS, like the other Tap songs
    fade, tail = int(1.3 * SR), int((sec(final + 2) + 0.35) * SR)
    mix[tail:tail + fade] *= np.linspace(1, 0, fade)[:, None][:len(mix) - tail]
    mix[tail + fade:] = 0
    return mix


def song_json(sec, notes, balloon, final, audio_sha):
    r4 = lambda x: round(x, 4)
    duration = sec(final + 2) + 2.0
    return {
        'song': SONG_ID, 'revision': REVISION,
        'bpm': TEMPO[0][1],
        'duration': r4(duration),
        'end': r4(sec(final)),
        'tail': float(np.floor(duration * 10) / 10),
        'finale': r4(sec(FINALE)),
        'arrangement': [[0, 'intro'], [INTRO, 'A'], [56, 'B'], [balloon[0], 'break', 0], [balloon[1], 'D', 2]],
        'sections': [[0, 'A'], [r4(sec(108)), 'B'], [r4(sec(FINALE)), 'B']],
        'beats': [r4(sec(b)) for b in range(int(final) + 5)],
        'balloons': [[int(balloon[0]), int(balloon[1])]],
        'easyHolds': False,
        'notes': notes,
        'audio': f'music/{MP3}?v={audio_sha[:12]}',
    }


def main():
    mel, ctr, chords, bars, final = unfold()
    ST = tempo_grid(final)
    sec = lambda b: float(np.interp(b * SUB, np.arange(len(ST)), ST))
    taps, notes, balloon = build_chart(mel, bars, final, sec)
    for lvl in range(3):  # self-check: playable gaps per level (tests/game/chart-playable.mjs) and nesting
        ts = [n[0] for n in notes if n[2] <= lvl]
        assert min(np.diff(ts)) >= [0.39, 0.39, 0.19][lvl] - 1e-3, f'level {lvl} too dense'
    hits, bass, stabs, arp = build_accompaniment(mel, chords, bars, final, taps, balloon)
    out = ROOT / 'public/music' / MP3
    if '--json-only' not in sys.argv:
        mix = render(mel, ctr, chords, hits, bass, stabs, arp, sec, final)
        mp3(mix, out)
        PREVIEW.mkdir(parents=True, exist_ok=True)
        mp3(mix, PREVIEW / MP3)
    sha = hashlib.sha256(out.read_bytes()).hexdigest() if out.exists() else '0' * 64
    song = song_json(sec, notes, balloon, final, sha)
    (ROOT / 'src/song-bequetero.json').write_text(json.dumps(song, separators=(',', ':')) + '\n')
    counts = [sum(1 for n in notes if n[2] <= lvl) for lvl in range(3)]
    print(f'bequetero: first note {sec(INTRO):.2f}s, end {song["end"]}s, duration {song["duration"]}s, finale {song["finale"]}s, '
          f'notes per level {counts}, big {sum(n[3] for n in notes)}, holds {sum(1 for n in notes if n[4])}')


if __name__ == '__main__':
    main()
