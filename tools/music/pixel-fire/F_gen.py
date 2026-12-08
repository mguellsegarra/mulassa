"""Fire Devils background loops: three original proposals, MIDI (mido) + own additive/FM synthesis.

uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido python -I F_gen.py
Everything is rendered into a circular buffer (notes, decays and reverb wrap), so the loop is seamless.
"""
import os
import subprocess

import mido
import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
# renders go to the repo's ignored tmp/; build_music.py turns the chosen ones into the game's files
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tmp/audio/pixel-fire')
os.makedirs(OUT, exist_ok=True)
PC = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
TABAL, HAT, CLACK, THUMP = 41, 42, 37, 36  # GM drum notes


def pitch(s):
    n, i = PC[s[0]], 1
    if s[i] in '#b':
        n += 1 if s[i] == '#' else -1
        i += 1
    return n + 12 * (int(s[i:]) + 1)


def melody(bars, vel=0.8, gate=0.9, maxlen=9, first_bar=0, shift=0):
    """bars: 'd5 .5 r .5 ...' per 4/4 bar -> events (beat, dur, midi, vel)."""
    ev = []
    for b, bar in enumerate(bars):
        tok, t = bar.split(), 0.0
        for name, d in zip(tok[::2], tok[1::2]):
            d = float(d)
            if name != 'r':
                ev.append(((first_bar + b) * 4 + t, min(d * gate, maxlen), pitch(name) + shift, vel))
            t += d
        assert abs(t - 4) < 1e-9, (b + 1, bar, t)
    return ev


def chords(spec):
    """'Dm G Bb,C D' -> per bar a list of (pitch class, minor?)."""
    out = []
    for bar in spec.split():
        cs = []
        for c in bar.split(','):
            minor = c.endswith('m')
            r = c[:-1] if minor else c
            cs.append(((PC[r[0].lower()] + {'#': 1, 'b': -1}.get(r[1:], 0)) % 12, minor))
        out.append(cs)
    return out


def fit(pc, lo):
    return lo + (pc - lo) % 12


def bass(ch, pattern, slot, dur, vel=0.9, bars=None):
    """pattern: semitone offsets per slot (None = rest, 'T' = the chord's third)."""
    ev, per = [], len(pattern)
    for b, cs in enumerate(ch):
        if bars and b not in bars:
            continue
        for i in range(per):
            pc, minor = cs[i * len(cs) // per]
            p = pattern[i % (per // len(cs))] if len(cs) > 1 else pattern[i]
            if p is None:
                continue
            off = (3 if minor else 4) if p == 'T' else p
            ev.append((b * 4 + i * slot, dur, fit(pc, 33) + off, vel * (1.0 if i == 0 else 0.8)))
    return ev


def triads(ch, beats, dur, vel=0.6, lo=55, bars=None, whole=False):
    ev = []
    for b, cs in enumerate(ch):
        if bars and b not in bars:
            continue
        span = 4 / len(cs)
        for j, (pc, minor) in enumerate(cs):
            notes = [fit(pc + o, lo) for o in (0, 3 if minor else 4, 7)]
            times = [j * span] if whole else [x for x in beats if j * span <= x < (j + 1) * span]
            for x in times:
                ev += [(b * 4 + x, span * 0.95 if whole else dur, n, vel) for n in notes]
    return ev


def drums(nbars, fn):
    """fn(bar) -> list of (beat in bar, drum note, vel)."""
    return [(b * 4 + t, 0.1, n, v) for b in range(nbars) for t, n, v in fn(b)]


# ---------- synthesis ----------

def voice(f, dur, vel, wave='sq', fc=2000, damp=0, a=.004, d=.15, s=.5, r=.05, scoop=0, vib=0, det=0):
    """Additive band-limited oscillator; upper partials are quieter (fc) and die sooner (damp)."""
    n = int((dur + r) * SR)
    t = np.arange(n) / SR
    fi = f * (1 - (2 ** (scoop / 12) - 1) * np.exp(-t / .03))
    if vib:
        fi = fi * (1 + vib * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - .12) / .2, 0, 1))
    ph = 2 * np.pi * np.cumsum(fi) / SR
    out = np.zeros(n)
    for k in range(1, int(min(40, 15000 / f)) + 1):
        if wave in ('sq', 'tri') and k % 2 == 0:
            continue
        amp = (-1) ** ((k - 1) // 2) / k ** 2 if wave == 'tri' else 1 / k
        amp /= 1 + (k * f / (fc * (.6 + .4 * vel))) ** 2
        part = np.sin(k * ph)
        if det:
            part = .5 * (part + np.sin(k * ph * (1 + det)))
        out += amp * part * (np.exp(-t * damp * (k - 1)) if damp else 1)
    env = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d))
    return out * env * np.clip((dur + r - t) / r, 0, 1) * vel ** 1.5


def fm(f, dur, vel, ratio=2, idx=2.2, dec=.1, r=.08):
    n = int((dur + r) * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t + idx * vel * np.exp(-t / dec) * np.sin(2 * np.pi * f * ratio * t))
    return y * np.exp(-t / (dec * 3)) * np.clip(t / .003, 0, 1) * np.clip((dur + r - t) / r, 0, 1) * vel ** 1.5


RNG = np.random.default_rng(7)


def noise(n, lo, hi):
    return signal.sosfilt(signal.butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), RNG.standard_normal(n))


def drum(f, dur, vel):
    note = int(round(69 + 12 * np.log2(f / 440)))
    n = int(.4 * SR)
    t = np.arange(n) / SR
    if note == TABAL:  # stylised tabal: a pitched thud with a short skin rattle
        body = np.sin(2 * np.pi * np.cumsum(98 * (1 + 1.1 * np.exp(-t / .018))) / SR) * np.exp(-t / (.06 + .07 * vel))
        y = body + .45 * vel * noise(n, 300, 1800) * np.exp(-t / .028)
    elif note == HAT:
        y = noise(n, 4500, 8500) * np.exp(-t / .014)
    elif note == CLACK:
        y = noise(n, 900, 2600) * np.exp(-t / .03) + .5 * np.sin(2 * np.pi * 620 * t) * np.exp(-t / .02)
    else:  # THUMP
        y = np.sin(2 * np.pi * np.cumsum(52 * (1 + 1.4 * np.exp(-t / .03))) / SR) * np.exp(-t / .13)
    return y * np.clip(t / .001, 0, 1) * np.clip((.4 - t) / .05, 0, 1) * vel ** 1.5


INST = {
    'bass': lambda f, d, v: voice(f, d, v, 'sq', fc=700, damp=10, d=.09, s=.25, r=.03),
    'bass_round': lambda f, d, v: voice(f, d, v, 'tri', fc=900, d=.12, s=.4, r=.04) + .4 * voice(f, d, v, 'sq', fc=450, damp=14, d=.07, s=.1, r=.04),
    'lead_boing': lambda f, d, v: voice(f, d, v, 'sq', fc=2400, damp=5, d=.11, s=.4, r=.07, scoop=.6),
    'lead_whistle': lambda f, d, v: voice(f, d, v, 'tri', fc=3000, a=.02, d=.2, s=.8, r=.09, scoop=1.2, vib=.006),
    'lead_reed': lambda f, d, v: voice(f, d, v, 'saw', fc=1700, damp=4, d=.14, s=.45, r=.07, det=.004, scoop=.4),
    'soft': lambda f, d, v: voice(f, d, v, 'tri', fc=2500, d=.15, s=.5, r=.08),
    'stab': lambda f, d, v: voice(f, d, v, 'sq', fc=1400, damp=25, d=.06, s=.15, r=.04),
    'stab_saw': lambda f, d, v: voice(f, d, v, 'saw', fc=1300, damp=18, d=.07, s=.15, r=.05, det=.005),
    'chop': lambda f, d, v: fm(f, d, v),
    'pad': lambda f, d, v: voice(f, d, v, 'saw', fc=650, a=.3, d=.6, s=.8, r=.45, det=.006),
    'drum': drum,
}


NOTES = {}


def track_buf(tr, bpm, nbars):
    """One track's notes in the circular buffer, before any level."""
    n = int(round(nbars * 4 * 60 / bpm * SR))
    spb = 60 / bpm
    buf = np.zeros(n)
    for beat, dur, p, vel in tr['ev']:
        key = (tr['inst'], bpm, round(dur, 4), p, round(vel, 3))
        if key not in NOTES:
            NOTES[key] = INST[tr['inst']](440 * 2 ** ((p - 69) / 12), dur * spb, vel)
        sig = NOTES[key]
        np.add.at(buf, (int(round(beat * spb * SR)) + np.arange(len(sig))) % n, sig)  # the tail wraps to the head
    return buf


def render(tracks, bpm, nbars, presence_db=0, level=.1):
    n = int(round(nbars * 4 * 60 / bpm * SR))
    dry, send = np.zeros((2, n)), np.zeros(n)
    for tr in tracks:
        buf = track_buf(tr, bpm, nbars)
        buf *= tr['rms'] / np.sqrt(np.mean(buf ** 2))
        pan = tr.get('pan', 0)
        dry += np.outer([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)], buf)
        send += buf * tr.get('send', .25)
    # circular convolution reverb: decaying dark noise, so its tail folds back to the start too
    m = int(1.6 * SR)
    t = np.arange(m) / SR
    mix = dry.copy()
    for c in range(2):
        ir = np.random.default_rng(11 + c).standard_normal(m) * np.exp(-t / .32)
        ir = signal.sosfilt(signal.butter(2, 3500, fs=SR, output='sos'), ir)
        ir = np.concatenate([np.zeros(int(.018 * SR)), ir / np.sqrt(np.sum(ir ** 2))])
        mix[c] += np.fft.irfft(np.fft.rfft(send, n) * np.fft.rfft(ir, n), n)
    # master: zero-phase rumble cut and a soft top, in the frequency domain (keeps the loop periodic)
    fr = np.fft.rfftfreq(n, 1 / SR)
    spec = np.fft.rfft(mix, axis=1) * (fr ** 2 / (fr ** 2 + 28 ** 2)) / np.sqrt(1 + (fr / 8500) ** 8)
    if presence_db:  # zero-phase high shelf turning at 2.5 kHz, for phone speakers
        g2, x2 = 10 ** (presence_db / 10), (fr / 2500) ** 2
        spec = spec * np.sqrt((1 + g2 * x2) / (1 + x2))
    mix = np.fft.irfft(spec, n, axis=1)
    for _ in range(3):  # RMS 0.1, then a soft knee well under the 0.9 peak limit
        mix *= level / np.sqrt(np.mean(mix ** 2))
        mix = .8 * np.tanh(mix / .8)
    return mix.T


def write_midi(path, tracks, bpm):
    mid = mido.MidiFile(ticks_per_beat=480)
    meta = mido.MidiTrack([mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm)),
                           mido.MetaMessage('time_signature', numerator=4, denominator=4)])
    mid.tracks.append(meta)
    ch = 0
    for tr in tracks:
        is_drum = tr['inst'] == 'drum'
        c = 9 if is_drum else ch
        ch += 0 if is_drum else 1
        msgs = []
        for beat, dur, p, vel in tr['ev']:
            v = max(1, min(127, int(vel * 110)))
            msgs.append((int(round(beat * 480)), 1, mido.Message('note_on', channel=c, note=p, velocity=v)))
            msgs.append((int(round((beat + dur) * 480)), 0, mido.Message('note_off', channel=c, note=p)))
        msgs.sort(key=lambda m: (m[0], m[1]))
        t = mido.MidiTrack([mido.MetaMessage('track_name', name=tr['name'])])
        if not is_drum:
            t.append(mido.Message('program_change', channel=c, program=tr.get('prog', 80)))
        now = 0
        for tick, _, msg in msgs:
            t.append(msg.copy(time=tick - now))
            now = tick
        mid.tracks.append(t)
    mid.save(path)


def check(mp3, wav):
    """Duration, RMS, peak and the loop seam of the decoded mp3 (and of the wav it came from)."""
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', mp3, '-f', 'f32le', '-ac', '2', '-'],
                         capture_output=True, check=True).stdout
    out = []
    for label, x in (('mp3', np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)), ('wav', sf.read(wav)[0])):
        w = int(.05 * SR)
        around = np.concatenate([x[-w:], x[:w]])  # the 100 ms across the loop point
        step = np.abs(np.diff(around, axis=0))
        out.append(f"{label}: dur {len(x) / SR:.3f}s  rms {np.sqrt(np.mean(x ** 2)):.3f}  peak {np.abs(x).max():.3f}  "
                   f"seam jump {step[w - 1].max():.4f} (largest step in the 100 ms around it {step.max():.4f}, "
                   f"in the whole file {np.abs(np.diff(x, axis=0)).max():.4f})  "
                   f"rms last/first 50 ms {np.sqrt(np.mean(x[-w:] ** 2)):.3f}/{np.sqrt(np.mean(x[:w] ** 2)):.3f}")
    return out


def tabal_bar(soft=.36, full=True):
    """Valls correfoc tabal: steady eighths, accent on 1, two accented eighths into the next bar."""
    acc = {0: 1.0, 6: .8, 7: .9}
    return [(i * .5, TABAL, acc.get(i, soft)) for i in range(8) if full or i in acc]


# ---------- F1 Banyetes: D minor with a Dorian G, an A major dominant and a D major wink ----------

def f1():
    ch = chords('Dm G Bb A Dm G Bb,C D F C Gm A Dm G Bb,A Dm')
    a1 = 'r .5 d5 .5 f5 .5 d5 .5 a5 1 r .5 f5 .5'
    a2 = 'g5 .5 r .5 b4 .5 d5 .5 g5 .5 f5 .5 e5 1'
    lead = melody([
        a1, a2,
        'r .5 d5 .5 f5 .5 d5 .5 bb5 1 r .5 a5 .5',
        'a5 .5 r .5 c#5 .5 e5 .5 a5 .5 g5 .5 e5 1',
        a1,
        'g5 .5 r .5 b4 .5 d5 .5 g5 .5 a5 .5 b5 1',
        'd6 .5 r .5 bb5 .5 f5 .5 c6 .5 g5 .5 e5 .5 g5 .5',
        'f#5 1.5 a5 .5 d6 1 r 1',
        'a5 1.5 c6 .5 a5 .5 f5 .5 r 1',
        'g5 1.5 e5 .5 c5 .5 e5 .5 g5 1',
        'bb5 1.5 d6 .5 bb5 .5 g5 .5 r 1',
        'a5 .5 r .5 e5 .5 c#5 .5 e5 .5 a5 .5 c#6 1',
        a1, a2,
        'd6 .5 r .5 bb5 .5 f5 .5 e5 .5 c#5 .5 e5 .5 a5 .5',
        'd5 1 r .5 a4 .5 d5 .5 r 1.5',
    ], gate=.75, maxlen=1.1)
    b = set(range(8, 12))

    def perc(bar):
        return tabal_bar(full=bar not in b) + [(x, HAT, .5) for x in (.5, 1.5, 2.5, 3.5)]
    return 'F1_banyetes', 104, 16, [
        dict(name='bass', inst='bass', prog=38, rms=.10, send=.08, ev=bass(ch, [0, None, 12, None, 7, None, 12, 7], .5, .28)),
        dict(name='lead', inst='lead_boing', prog=80, rms=.07, pan=.15, send=.35, ev=lead),
        dict(name='stabs', inst='stab', prog=81, rms=.038, pan=-.3, send=.3, ev=triads(ch, [.5, 1.5, 2.5], .2)),
        dict(name='pad', inst='pad', prog=89, rms=.03, pan=.2, send=.4, ev=triads(ch, [], 4, bars=b, whole=True)),
        dict(name='tabal', inst='drum', rms=.055, send=.2, ev=drums(16, perc)),
    ]


# ---------- F2 Foc follet: A minor that keeps slipping to D, E and A major ----------

def f2():
    ch = chords('Am C D F Am C E E F G A A Dm G E E')
    lead = melody([
        'r 1 a4 .5 c5 .5 e5 .75 d5 .25 c5 .5 a4 .5',
        'g4 1.5 e5 .5 r 1 c5 .5 d5 .5',
        'f#5 .75 e5 .25 d5 .5 a4 .5 d5 1 r 1',
        'f5 .75 e5 .25 c5 .5 a4 .5 c5 1.5 r .5',
        'r 1 a4 .5 c5 .5 e5 .75 d5 .25 c5 .5 e5 .5',
        'g5 1.5 e5 .5 r 1 g5 .5 e5 .5',
        'g#5 .75 e5 .25 b4 .5 e5 .5 g#5 .5 b5 .5 r 1',
        'b5 .5 g#5 .5 e5 .5 d5 .5 b4 1 r 1',
        'a5 1 r .5 f5 .5 a5 .5 c6 .5 a5 .5 f5 .5',
        'b5 1 r .5 g5 .5 b5 .5 d6 .5 b5 .5 g5 .5',
        'c#6 1.5 a5 .5 e5 .5 a5 .5 c#6 .5 e6 .5',
        'e6 .75 c#6 .25 a5 1 r 2',
        'f5 .75 e5 .25 d5 .5 f5 .5 a5 1 r .5 f5 .5',
        'g5 .75 f5 .25 d5 .5 b4 .5 d5 1 r 1',
        'e5 .5 r .5 g#4 .5 b4 .5 e5 .5 r .5 d5 .5 b4 .5',
        'g#4 1 r 1 e4 .5 g#4 .5 b4 .5 d5 .5',
    ], gate=.9, maxlen=1.4)
    pat = [None] * 16
    for i, off in {0: 0, 3: 0, 6: 12, 10: 7, 14: 12}.items():
        pat[i] = off

    def perc(bar):
        ev = [(0, THUMP, .9), (1.75, THUMP, .5), (2, CLACK, .7)] + [(i * .5, HAT, .55 if i % 2 else .3) for i in range(8)]
        return ev + ([(3, TABAL, .8), (3.5, TABAL, .9)] if bar % 4 == 3 else [])
    return 'F2_foc_follet', 88, 16, [
        dict(name='bass', inst='bass_round', prog=38, rms=.10, send=.06, ev=bass(ch, pat, .25, .22)),
        dict(name='lead', inst='lead_whistle', prog=82, rms=.065, pan=-.1, send=.45, ev=lead),
        dict(name='chops', inst='chop', prog=4, rms=.035, pan=.35, send=.35, ev=triads(ch, [1, 1.75, 3, 3.5], .15)),
        dict(name='pad', inst='pad', prog=89, rms=.032, pan=-.25, send=.45, ev=triads(ch, [], 4, whole=True)),
        dict(name='perc', inst='drum', rms=.05, send=.2, ev=drums(16, perc)),
    ]


# ---------- F3 Tabalada: the tabal leads; E Dorian riff with an E major middle eight ----------

def f3():
    minor = 'Em Em A Em Em Em C,D Em '
    ch = chords(minor * 2 + 'E A E B G A B B ' + minor)
    hook = [
        'e5 .5 g5 .5 r .5 e5 .5 b5 1 a5 .5 g5 .5',
        'a5 .5 g5 .5 e5 .5 d5 .5 e5 1 r 1',
        'e5 .5 a5 .5 r .5 e5 .5 c#6 1 b5 .5 a5 .5',
        'b5 .5 a5 .5 g5 .5 e5 .5 e5 1 r 1',
        'e5 .5 g5 .5 r .5 e5 .5 b5 1 a5 .5 g5 .5',
        'a5 .5 g5 .5 e5 .5 d5 .5 e5 1 r 1',
        'c6 .5 r .5 g5 .5 e5 .5 d6 .5 r .5 a5 .5 f#5 .5',
        'e5 1 r .5 b4 .5 e5 .5 r 1.5',
    ]
    bright = [
        'g#5 1 b5 .5 g#5 .5 e5 1 r 1',
        'a5 1 c#6 .5 a5 .5 e5 1 r 1',
        'g#5 .5 b5 .5 e6 1 b5 .5 g#5 .5 e5 1',
        'f#5 .5 b5 .5 d#6 1 b5 1 r 1',
        'g5 1 b5 .5 g5 .5 d5 1 r 1',
        'a5 1 c#6 .5 a5 .5 e5 1 r 1',
        'b5 .5 r .5 f#5 .5 b5 .5 d#6 .5 r .5 b5 1',
        'f#5 .5 a5 .5 b5 .5 d#6 .5 b5 1 r 1',
    ]
    kw = dict(gate=.8, maxlen=1.0)
    lead = (melody(hook[4:], vel=.6, first_bar=4, **kw) + melody(hook, first_bar=8, **kw)
            + melody(bright, first_bar=16, **kw) + melody(hook, first_bar=24, **kw))
    s3 = set(range(16, 24))

    def perc(bar):
        ev = tabal_bar(soft=.42) + [(0, THUMP, .8)]
        if bar >= 8:
            ev += [(x, HAT, .5) for x in (.5, 1.5, 2.5, 3.5)]
        if bar in s3:
            ev += [(1, CLACK, .6), (3, CLACK, .6)]
        return ev
    return 'F3_tabalada', 126, 32, [
        dict(name='bass', inst='bass', prog=38, rms=.10, send=.08, ev=bass(ch, [0, None, 0, 'T', None, 5, 7, None], .5, .3)),
        dict(name='lead', inst='lead_reed', prog=81, rms=.065, pan=.12, send=.35, ev=lead),
        dict(name='echo', inst='soft', prog=79, rms=.022, pan=-.4, send=.5,
             ev=melody(hook, vel=.6, first_bar=24, shift=-12, **kw)),
        dict(name='stabs', inst='stab_saw', prog=81, rms=.036, pan=-.3, send=.3,
             ev=triads(ch, [1, 3], .2, bars=set(range(4, 32)))),
        dict(name='pad', inst='pad', prog=89, rms=.03, pan=.25, send=.4, ev=triads(ch, [], 4, bars=s3, whole=True)),
        dict(name='tabal', inst='drum', rms=.07, send=.22, ev=drums(32, perc)),
    ]


if __name__ == '__main__':
    report = []
    for build in (f1, f2, f3):
        name, bpm, nbars, tracks = build()
        base = os.path.join(OUT, name)
        write_midi(base + '.mid', tracks, bpm)
        sf.write(base + '.wav', render(tracks, bpm, nbars), SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-b:a', '192k', base + '.mp3'], check=True)
        report += [f'{name}  ({nbars} bars at {bpm} BPM = {nbars * 240 / bpm:.3f}s)'] + ['  ' + s for s in check(base + '.mp3', base + '.wav')]
    print('\n'.join(report))
    open(os.path.join(OUT, 'F_checks.txt'), 'w').write('\n'.join(report) + '\n')
