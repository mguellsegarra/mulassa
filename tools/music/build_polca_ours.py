"""Polca d'Ours (traditional), 2/4. Both voices and harmony come from ours.js.

After the eight-beat count-in, play the whole score and reprise the second
A phrase with a rising xaranga close. The roll overlaps the score before the drop.
Run: uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido tools/music/build_polca_ours.py [--json-only]
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
from scipy.signal import lfilter

sys.path.insert(0, str(Path(__file__).parent))
from synth import SR, hz, put, additive, adsr, note_gate, swell, noise, lp
from build_drac import reverb_ir, master
from build_medley_nadalenc import bass_midi, drum_909, rave_stab, clean_techno_bass, mp3, PAN, BUS

ROOT = Path(__file__).resolve().parents[2]
MP3 = 'polca-ours.mp3'
SONG_ID = 'polca-ours'
REVISION = 1
SUB = 12
INTRO = 8
LIFT = INTRO + 96
FINALE = INTRO + 112
BUILD = FINALE - 4
REPRISE = INTRO + 128
CADENCE = REPRISE + 12
SEGMENTS = [(0, 32, 'A'), (32, 96, 'B'), (96, 128, 'C'), (16, 28, 'C')]
# Duration, lead and counter for the four-beat run into the last downbeat.
CLOSE = [(0.5, 72, 69), (0.5, 74, 71), (1, 76, 72), (0.5, 77, 74), (0.5, 79, 76), (1, 80, 74)]
CLOSE_BAND = [('Am', 45), ('Am', 48), ('Dm', 50), ('E7', 52)]
TEMPO = [(0, 136), (INTRO + 32, 138), (LIFT, 142), (REPRISE, 144)]

PAT = {
    'A':    dict(kick='x.......', clap='....x...', hat='o.o.o.o.'),  # light first strain: no four-on-the-floor yet
    'B':    dict(kick='x...x...', clap='....x...', ohat='..o...o.', hat='o.o.o.o.'),
    'C':    dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'F':    dict(boom='x...x...', fclap='....x...'),
}
GAIN = dict(lead=0.22, counter=0.065, pad=0.05, stab=0.12, arp=0.14, bass=0.33, drums=0.58, taiko=0.30, club=1.8)


def read_source():
    script = '''
        import { OURS } from './src/jocs/songs/ours.js';
        import { CHORDS } from './src/jocs/songs/chords.js';
        const harmony = Array.from({length: OURS.form.loopEnd}, (_, i) => OURS.chordAt(i));
        console.log(JSON.stringify([OURS.melody, OURS.counter, harmony, CHORDS]));
    '''
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=ROOT))


def voicing(tones, low):
    return sorted(low + (pc - low) % 12 for pc in tones)


# ------------------------------------------------------------------ form -> timeline
def unfold():
    melody, counter, harmony, tones = read_source()
    mel, ctr, chords, bars = [], [], [(0.0, float(INTRO), 'Am')], []
    def add_chord(beat, chord):
        start = chords.pop()[0] if chords[-1][2] == chord else beat
        chords.append((start, beat + 1, chord))

    at = float(INTRO)
    for a, b, label in SEGMENTS:
        cut = lambda rows, out: out.extend([at + s - a, d, m, label] for s, d, m in rows if a <= s < b)
        cut(melody, mel)
        cut(counter, ctr)
        for i, chord in enumerate(harmony[a:b]):
            add_chord(at + i, chord)
        bars += [(at + i, label) for i in range(0, b - a, 2)]
        at += b - a
    assert at == CADENCE
    for duration, lead, second in CLOSE:
        mel.append([at, duration, lead, 'C'])
        ctr.append([at, duration, second, 'C'])
        at += duration
    assert at == CADENCE + len(CLOSE_BAND) == 152
    mel.append([at, 1.85, 81, 'C'])
    ctr.append([at, 1.3, 76, 'C'])
    for i, (chord, _) in enumerate(CLOSE_BAND):
        add_chord(CADENCE + i, chord)
    chords.append((at, at + 1.65, 'Am'))
    for out in (mel, ctr):
        assert all(s + d <= next((n[0] for n in out if n[0] > s), 1e9) + 1e-6 for s, d, *_ in out), 'overlapping notes after the cuts'
    # Leave space for the C passing over B and the E preceding F.
    for note in ctr:
        if note[0] in (14, 30, 142):
            note[1] = 1
        elif note[0] in (49, 65, 113, 129):
            note[0] += 0.5
            note[1] -= 0.5
    assert not any(abs(m - n) == 1 and a < b + e and b < a + d
                   for a, d, m, _ in mel for b, e, n, _ in ctr)
    final = mel[-1][0]
    return mel, ctr, chords, bars, final, tones


def tempo_grid(final):
    xs, ys = zip(*TEMPO)
    sub = np.arange((final + 5) * SUB) / SUB
    bpm = np.interp(sub + 0.5 / SUB, xs, ys)
    return np.r_[0.0, np.cumsum(60.0 / bpm / SUB)]


# ------------------------------------------------------------------ chart
def build_chart(mel, final, sec):
    big = {*range(INTRO, REPRISE + 1, 16), CADENCE, final}
    taps = []
    for s, _, m, label in mel:
        if BUILD <= s < FINALE:
            continue
        off = (s - INTRO) % 2
        if off * 2 % 1:
            continue  # keep the sixteenths in the audio only
        idx = int((s - INTRO) // 2)
        if s in big:
            level = 0
        elif off == 0:
            level = 1 if idx % 8 == 3 and s < FINALE else 0
        elif off == 1:
            extra = label == 'C' and s < CADENCE and (s >= FINALE or idx % 4 == 2)
            level = 1 if idx % 2 or extra else 2
        elif (idx % 2 == 0 and s < REPRISE and (s < FINALE or off > 1)) or s == CADENCE - 0.5:
            continue
        else:
            level = 2
        taps.append(dict(beat=s, pitch=m, level=level, big=s in big))
    last = None
    easy_side = 'don'
    for t in taps:
        t['side'] = 'don' if last is None else 'ka' if t['pitch'] > last['pitch'] else 'don' if t['pitch'] < last['pitch'] else last['side']
        if t['level'] == 0 and not t['big']:
            t['side'] = easy_side
            easy_side = 'ka' if easy_side == 'don' else 'don'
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
    notes = [[r4(sec(t['beat'])), t['side'], t['level'], int(t['big']), 0] for t in taps]
    return taps, notes


# ------------------------------------------------------------------ accompaniment
def build_accompaniment(mel, chords, bars, final, taps, tones):
    chord_at = lambda beat: next(c for s, e, c in reversed(chords) if s <= beat + 1e-6)
    sounding = lambda b0, b1: [m for s, d, m, _ in mel if s < b1 - 1e-6 and s + d > b0 + 1e-6 and d >= 0.5]
    hits, bass, stabs, arp = [], [], [], []

    def polka_bass(b, octave_echo):
        for i in range(2):
            if b + i >= final:
                break
            chord = chord_at(b + i)
            root = bass_midi(chord[0])
            fold = lambda n: n if n <= 49 else n - 12
            fifth = fold(root + 7)
            third = fold(root + (tones[chord][1] - tones[chord][0]) % 12)
            want = fifth if i and chord == chord_at(b) else root
            rubs = lambda n: any((m - n) % 12 in (1, 11) for m in sounding(b + i, b + i + 1))
            note = next((n for n in (want, root, fifth, third) if not rubs(n)), want)
            bass.append((b + i, 0.39, note))
            if octave_echo:
                bass.append((b + i + 0.5, 0.32, note + 12))

    for i in range(INTRO):
        hits.append((i, 'tim', 0.86 if i % 2 == 0 else 0.58))
        hits += [(i + j / 4, 'shaker', v) for j, v in enumerate((0.55, 0.36, 1.0, 0.45))]
        if i % 2:
            hits.append((i, 'clap', 0.40 if i < 4 else 0.82))
        if i >= 4:
            hits.append((i, 'kick', 1.0))
            stabs.append((i + 0.5, 'Am'))
    for i, pitch in enumerate((45, 52, 45, 52, 45, 48, 52, 57)):
        bass.append((4 + i / 2, 0.38, pitch))
    hits += [(INTRO - 2 + i / 8, 'snare', 0.35 + 0.6 * i / 16) for i in range(16)]
    hits.append((float(INTRO - 2), 'swell', 2.0))

    hits.append((BUILD, 'riser', FINALE - BUILD))
    hits.extend((BUILD + i / 8, 'snare', 0.25 + 0.55 * i / 31) for i in range(32))
    prev = None
    for b0, lab in bars:
        if lab != prev or b0 == FINALE:
            hits.append((b0, 'crash', 0.85))
            prev = lab
        if b0 >= FINALE:
            hits.append((b0, 'tim', 0.48))
            if b0 + 1 < final:
                hits.append((b0 + 1, 'tim', 0.32))
        pattern = PAT[lab] | PAT['F'] if b0 >= FINALE else PAT[lab]
        for kind, pat in pattern.items():
            for i in range(8):
                c = pat[i]
                if c != '.' and b0 + i / 4 < final:
                    gain = 1.0 if c == 'x' else 0.55
                    hits.append((b0 + i / 4, kind, gain))
        polka_bass(b0, lab == 'C')
        for k in (0.5, 1.5):  # short off-beat chords
            if b0 + k < final:
                stabs.append((b0 + k, chord_at(b0 + k)))
        if lab == 'C':
            for i in range(8):
                b = b0 + i / 4
                if b >= final:
                    break
                triad = tones[chord_at(b)]
                k = [0, 1, 2, 1, 2, 0, 1, 2][i]
                pitch = 60 + triad[k] + (12 if k == 2 else 0)
                if not any((pitch - m) % 12 in (1, 11) for m in sounding(b, b + 0.25)):
                    arp.append((b, pitch))

    for t in taps:
        if t['level'] <= 1 and t['beat'] < CADENCE:
            hits.append((t['beat'], t['side'], 0.65 if t['side'] == 'don' else 0.45))

    for i, (chord, low) in enumerate(CLOSE_BAND):
        beat = CADENCE + i
        bass.append((beat, 0.78, low))
        stabs.append((beat, chord))
        for kind, gain in [('boom', 0.94), ('kick', 0.84), ('tim', 0.58),
                           ('fclap', 0.9 if beat % 2 else 0.36), ('don', 0.58)]:
            hits.append((beat, kind, gain))
        hits.extend((beat + j / 4, 'snare', 0.14 + 0.028 * (4 * i + j)) for j in range(4))
        hits.append((beat + 0.5, 'ohat', 0.78))
    hits.extend((final, kind, 1.0) for kind in ('boom', 'kick', 'crash', 'don', 'fclap', 'tim'))
    stabs.append((final, 'Am'))
    bass.append((final, 1.32, 45))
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


def render(mel, ctr, chords, hits, bass, stabs, arp, sec, final, tones):
    N = int((sec(final + 2) + 2.0) * SR)
    stem = {k: np.zeros((N, 2)) for k in GAIN}
    span = lambda b, d: sec(b + d) - sec(b)
    voices = ((0, 0, 1.0), (6, -0.35, 0.45), (-6, 0.35, 0.45))
    for rows, key, cfg in ((mel, 'lead', voices), (ctr, 'counter', voices[1:3])):
        for s, d, m, _ in rows:
            total = max(0.05, span(s, d) - 0.014) + 0.08
            if key == 'counter' and s in (14, 30, 142):
                total = span(s, d)  # finish the release before the passing C
            if s == final:
                total = span(s, d)
            for det, pan, g in cfg:
                w = gralla_lead(hz(m), total, det)
                if abs(s - final) < 1e-6:
                    w = w * np.clip(1 - np.arange(len(w)) / SR / total, 0, 1) ** 1.5
                put(stem[key], sec(s), w * g, pan)
    for s, e, c in chords:
        dur = span(s, e - s)
        for m in voicing(tones[c], 50):
            for det, pan in ((-10, -0.8), (10, 0.8)):
                w, t = additive(hz(m), dur + 0.2, 2.0, 1.0, det, fmax=2800)
                put(stem['pad'], sec(s), w * adsr(t, dur + 0.2, 0.14, 0.2), pan)
    for s, c in stabs:
        low = 55 + 3 * (int(s) - 4) if s < INTRO else 55
        for m in voicing(tones[c], low)[:3]:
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
        drum = drum_909(kind, v)
        if b == final and kind == 'crash':
            drum = note_gate(drum, len(drum) / SR, 0.24)
        put(stem[BUS.get(kind, 'drums')], sec(b), drum, PAN.get(kind, 0))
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
    # The third impulse in the seeded sequence gives this arrangement its room sound.
    for _ in range(3):
        room = reverb_ir()
    mix = master(dry, send, room, N) * (10 ** (1.3 / 20))  # about -15 LUFS, like the other Tap songs
    fade, tail = int(1.3 * SR), int((sec(final + 2) + 0.35) * SR)
    mix[tail:tail + fade] *= np.linspace(1, 0, fade)[:, None][:len(mix) - tail]
    mix[tail + fade:] = 0
    return mix


def song_json(sec, notes, final, audio_sha):
    r4 = lambda x: round(x, 4)
    duration = sec(final + 2) + 2.0
    return {
        'song': SONG_ID, 'revision': REVISION,
        'bpm': TEMPO[0][1],
        'duration': r4(duration),
        'end': r4(sec(final)),
        'tail': float(np.floor(duration * 10) / 10),
        'finale': r4(sec(FINALE)),
        'arrangement': [[0, 'intro'], [INTRO, 'A'], [INTRO + 32, 'B'], [LIFT, 'C'], [FINALE, 'D', 2]],
        'sections': [[0, 'A'], [r4(sec(LIFT)), 'B'], [r4(sec(FINALE)), 'B']],
        'beats': [r4(sec(b)) for b in range(int(final) + 5)],
        'balloons': [[BUILD, FINALE]],
        'easyHolds': False,
        'notes': notes,
        'audio': f'music/{MP3}?v={audio_sha[:12]}',
    }


def main():
    mel, ctr, chords, bars, final, tones = unfold()
    ST = tempo_grid(final)
    sec = lambda b: float(np.interp(b * SUB, np.arange(len(ST)), ST))
    taps, notes = build_chart(mel, final, sec)
    for lvl in range(3):  # self-check: playable gaps per level (tests/game/chart-playable.mjs) and nesting
        ts = [n[0] for n in notes if n[2] <= lvl]
        assert min(np.diff(ts)) >= [0.39, 0.39, 0.19][lvl] - 1e-3, f'level {lvl} too dense'
    hits, bass, stabs, arp = build_accompaniment(mel, chords, bars, final, taps, tones)
    out = ROOT / 'public/music' / MP3
    if '--json-only' not in sys.argv:
        mix = render(mel, ctr, chords, hits, bass, stabs, arp, sec, final, tones)
        mp3(mix, out)
    sha = hashlib.sha256(out.read_bytes()).hexdigest() if out.exists() else '0' * 64
    song = song_json(sec, notes, final, sha)
    (ROOT / 'src/song-polca-ours.json').write_text(json.dumps(song, separators=(',', ':')) + '\n')
    counts = [sum(1 for n in notes if n[2] <= lvl) for lvl in range(3)]
    print(f'polca-ours: first note {sec(INTRO):.2f}s, end {song["end"]}s, duration {song["duration"]}s, finale {song["finale"]}s, '
          f'notes per level {counts}, big {sum(n[3] for n in notes)}, holds {sum(1 for n in notes if n[4])}')


if __name__ == '__main__':
    main()
