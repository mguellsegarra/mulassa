"""F1b «Banyetes llarga»: F1's hook as section A of a 72-bar loop, with a dry lead.

uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido python -I F1b_gen.py
Reuses F_gen's synthesis, circular render and checks; F1 itself is left alone.
"""
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I drops the script's folder
import F_gen as F  # noqa: E402

NAME, BPM, NBARS = 'F1b_banyetes_llarga', 104, 72
SECTIONS = [('A', 0, 16), ("A'", 16, 24), ('B1', 24, 32), ('B2', 32, 40), ('C1', 40, 48), ('C2', 48, 56),
            ("A''", 56, 72)]
LEAD_SEND, F1_LEAD_SEND = .03, .35  # the «eco» was the lead's reverb send
TARGET_LUFS, PRESENCE_DB = -16.0, 3.0

A1 = 'r .5 d5 .5 f5 .5 d5 .5 a5 1 r .5 f5 .5'
A2 = 'g5 .5 r .5 b4 .5 d5 .5 g5 .5 f5 .5 e5 1'
A2UP = 'g5 .5 r .5 b4 .5 d5 .5 g5 .5 a5 .5 b5 1'
A3 = 'r .5 d5 .5 f5 .5 d5 .5 bb5 1 r .5 a5 .5'
A4 = 'a5 .5 r .5 c#5 .5 e5 .5 a5 .5 g5 .5 e5 1'
A7 = 'd6 .5 r .5 bb5 .5 f5 .5 c6 .5 g5 .5 e5 .5 g5 .5'
A8 = 'f#5 1.5 a5 .5 d6 1 r 1'

LEAD = [
    # A, bars 1-16: F1 as it was
    A1, A2, A3, A4, A1, A2UP, A7, A8,
    'a5 1.5 c6 .5 a5 .5 f5 .5 r 1',
    'g5 1.5 e5 .5 c5 .5 e5 .5 g5 1',
    'bb5 1.5 d6 .5 bb5 .5 g5 .5 r 1',
    'a5 .5 r .5 e5 .5 c#5 .5 e5 .5 a5 .5 c#6 1',
    A1, A2,
    'd6 .5 r .5 bb5 .5 f5 .5 e5 .5 c#5 .5 e5 .5 a5 .5',
    'd5 1 r .5 a4 .5 d5 .5 r 1.5',
    # A', bars 17-24: the hook climbing an octave, left hanging on the dominant
    'r .5 d5 .5 f5 .5 d5 .5 a5 .5 d6 .5 r .5 a5 .5',
    'b5 .5 r .5 g5 .5 d5 .5 g5 .5 f5 .5 e5 1',
    'r .5 d5 .5 f5 .5 d5 .5 bb5 .5 d6 .5 r .5 bb5 .5',
    'a5 .5 r .5 e5 .5 c#5 .5 a4 .5 c#5 .5 e5 1',
    'r .5 f5 .5 a5 .5 f5 .5 d6 1 r .5 a5 .5',
    'b5 .5 r .5 d6 .5 b5 .5 g5 .5 a5 .5 b5 1',
    'd6 .5 r .5 bb5 .5 f5 .5 e5 .5 g5 .5 c6 .5 e6 .5',
    'c#6 1 a5 .5 e5 .5 a5 1 r 1',
    # B1, bars 25-32: F major, long notes over bass and bare tabal accents
    'a5 1.5 f5 .5 c5 1 r 1',
    'g5 1.5 e5 .5 c5 1 r .5 e5 .5',
    'f5 1 e5 .5 d5 .5 a5 1.5 r .5',
    'r 1 d5 .5 f5 .5 bb5 1 a5 .5 f5 .5',
    'a5 1.5 c6 .5 a5 1 r 1',
    'g5 1.5 c6 .5 e6 1 r .5 c6 .5',
    'd6 1 bb5 .5 f5 .5 e5 .5 g5 .5 c6 1',
    'a5 .5 f#5 .5 d5 1 r 2',
    # B2, bars 33-40: G minor, the tiptoe comes back and builds to the dominant
    'r .5 g5 .5 bb5 .5 g5 .5 d6 1 r .5 bb5 .5',
    'a5 .5 r .5 f5 .5 d5 .5 f5 .5 a5 .5 d5 1',
    'r .5 g5 .5 bb5 .5 d6 .5 c6 .5 bb5 .5 g5 1',
    'a5 .5 r .5 c#5 .5 e5 .5 a5 1 r 1',
    'bb5 .5 d6 .5 r .5 bb5 .5 f5 1 d5 .5 f5 .5',
    'c6 .5 e6 .5 r .5 c6 .5 g5 1 e5 .5 g5 .5',
    'a5 .5 r .5 d6 .5 a5 .5 f5 .5 e5 .5 d5 1',
    'e5 .5 r .5 c#5 .5 e5 .5 a5 .5 r 1.5',
    # C1, bars 41-48: the lead calls, the soft voice answers a bar later
    'd5 .5 f5 .5 a5 .5 r .5 a5 .5 g5 .5 f5 1', 'r 4',
    'c5 .5 e5 .5 g5 .5 r .5 g5 .5 f5 .5 e5 1', 'r 4',
    'bb4 .5 d5 .5 f5 .5 r .5 f5 .5 g5 .5 a5 1', 'r 4',
    'a5 .5 r .5 e5 .5 c#5 .5 e5 .5 g5 .5 a5 1', 'r 4',
    # C2, bars 49-56: the same game at half a bar, then both together
    'd6 .5 a5 .5 f5 .5 r 2.5',
    'd6 .5 b5 .5 g5 .5 r 2.5',
    'f5 .5 a5 .5 d6 .5 r 2.5',
    'g5 .5 b5 .5 d6 .5 r 2.5',
    'bb5 .5 r .5 d6 .5 bb5 .5 f5 1 r 1',
    'c6 .5 r .5 e6 .5 c6 .5 g5 1 r 1',
    'a5 .5 c#6 .5 e6 1 c#6 .5 a5 .5 e5 1',
    'e5 .5 r .5 c#5 .5 r .5 a4 1 r 1',
    # A'', bars 57-72: the hook again, a new middle, and a turnaround into bar 1
    A1, A2, A3, A4, A1, A2UP, A7, A8,
    'c6 1.5 a5 .5 f5 .5 a5 .5 r 1',
    'e5 1.5 g5 .5 c6 .5 g5 .5 e5 1',
    'd6 1.5 bb5 .5 g5 .5 bb5 .5 r 1',
    'c#6 .5 r .5 a5 .5 e5 .5 a5 .5 c#6 .5 e6 1',
    A1, A2UP,
    'd6 .5 r .5 bb5 .5 f5 .5 d5 .5 f5 .5 bb5 1',
    'a5 .5 r .5 e5 .5 c#5 .5 a4 .5 c#5 .5 e5 .5 a5 .5',
]

ANSWER = [  # bars 41-56
    'r 4', 'r 1 a4 .5 d5 .5 f5 .5 e5 .5 d5 1',
    'r 4', 'r 1 g4 .5 c5 .5 e5 .5 d5 .5 c5 1',
    'r 4', 'r 1 f5 .5 d5 .5 bb4 .5 d5 .5 f5 1',
    'r 4', 'r 1 c#5 .5 e5 .5 a5 .5 r .5 a4 1',
    'r 2 d5 .5 f5 .5 a5 1',
    'r 2 d5 .5 g5 .5 b5 1',
    'r 2 a5 .5 f5 .5 d5 1',
    'r 2 b5 .5 g5 .5 d5 1',
    'r 3 d5 .5 f5 .5',
    'r 3 e5 .5 g5 .5',
    'a4 .5 c#5 .5 e5 1 c#5 .5 a4 .5 e4 1',
    'r 4',
]

CHORDS = ('Dm G Bb A Dm G Bb,C D F C Gm A Dm G Bb,A Dm '   # A
          'Dm G Bb A Dm G Bb,C A '                         # A'
          'F C Dm Bb F C Bb,C D '                          # B1
          'Gm Dm Gm A Bb C Dm A '                          # B2
          'Dm Dm C C Bb Bb A A '                           # C1
          'Dm G Dm G Bb C A A '                            # C2
          'Dm G Bb A Dm G Bb,C D F C Gm A Dm G Bb A')      # A''


def bars(*names):
    return {b for n, lo, hi in SECTIONS if n in names for b in range(lo, hi)}


def perc(bar):
    hats = [(x, F.HAT, .5) for x in (.5, 1.5, 2.5, 3.5)]
    if bar in bars('B1'):  # breakdown: accents only, two soft hats
        return F.tabal_bar(full=False) + [(1.5, F.HAT, .35), (3.5, F.HAT, .35)]
    if bar in (23, 39, 55, 71):  # a sixteenth run into the next section
        return ([(i * .5, F.TABAL, 1.0 if i == 0 else .36) for i in range(4)]
                + [(2 + i * .25, F.TABAL, .4 + .07 * i) for i in range(8)] + hats)
    quiet = set(range(8, 12)) | set(range(64, 68))  # the pad bars of A and A''
    return F.tabal_bar(full=bar not in quiet) + hats


def tracks(lead_send=LEAD_SEND):
    ch = F.chords(CHORDS)
    assert len(ch) == len(LEAD) == NBARS and len(ANSWER) == 16
    lead = F.melody(LEAD, gate=.75, maxlen=1.1)
    hop = [0, None, 12, None, 7, None, 12, 7]
    bass = (F.bass(ch, hop, .5, .28, bars=bars('A', "A'", 'B2', "A''"))
            + F.bass(ch, [0, None, None, None, 7, None, None, 12], .5, .4, bars=bars('B1'))
            + F.bass(ch, [0, None, 0, 12, None, 7, None, 12], .5, .28, bars=bars('C1', 'C2')))
    stabs = (F.triads(ch, [.5, 1.5, 2.5], .2, bars=bars('A', "A'", "A''"))
             + F.triads(ch, [1.5, 3.5], .2, bars=bars('B2', 'C1', 'C2')))
    pad_bars = set(range(8, 12)) | bars('B1') | set(range(64, 68))
    soft = (F.melody(ANSWER, vel=.75, gate=.75, maxlen=1.1, first_bar=40)
            + F.melody(LEAD[56:64], vel=.55, gate=.75, maxlen=1.1, first_bar=56, shift=-12))  # the hook's shadow
    out = [
        dict(name='bass', inst='bass', prog=38, pan=0, send=.08, ev=bass),
        dict(name='lead', inst='lead_boing', prog=80, pan=.15, send=lead_send, ev=lead),
        dict(name='stabs', inst='stab', prog=81, pan=-.3, send=.3, ev=stabs),
        dict(name='pad', inst='pad', prog=89, pan=.2, send=.4, ev=F.triads(ch, [], 4, bars=pad_bars, whole=True)),
        dict(name='tabal', inst='drum', send=.2, ev=F.drums(NBARS, perc)),
        dict(name='answer', inst='soft', prog=79, pan=-.35, send=.25, ev=soft),
    ]
    # F1 sets each track's level as an RMS over its 16 bars; reuse F1's gain per note so the mix stays the same
    f1 = {t['name']: t for t in F.f1()[3]}
    for t in out:
        raw = np.sqrt(np.mean(F.track_buf(t, BPM, NBARS) ** 2))
        if t['name'] in f1:
            ref = f1[t['name']]
            t['rms'] = raw * ref['rms'] / np.sqrt(np.mean(F.track_buf(ref, BPM, 16) ** 2))
        else:
            t['rms'] = .027  # answer voice, under the lead
    return out


def lufs(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'],
                         capture_output=True, text=True, check=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])


def dryness(send):
    """Lead alone through the same render: level left in the rests, against the level while notes sound."""
    lead = [t for t in tracks(send) if t['name'] == 'lead']
    x = F.render(lead, BPM, NBARS, PRESENCE_DB).mean(axis=1)
    spb, n = 60 / BPM, len(x)
    on, tail = np.zeros(n, bool), np.zeros(n, bool)
    for beat, dur, _, _ in lead[0]['ev']:
        end = int((beat + dur) * spb * F.SR + .07 * F.SR)  # .07 s is the voice's own release
        on[np.arange(int(beat * spb * F.SR), end + int(.03 * F.SR)) % n] = True
        tail[np.arange(end + int(.15 * F.SR), end + int(.4 * F.SR)) % n] = True
    db = lambda m: 20 * np.log10(np.sqrt(np.mean(x[m] ** 2)) / np.sqrt(np.mean(x[on] ** 2)) + 1e-9)
    return db(~on), db(tail & ~on)


def band_share(path, lo=2000):
    x = sf.read(path)[0].mean(axis=1)
    p = np.abs(np.fft.rfft(x)) ** 2
    return 10 * np.log10(p[np.fft.rfftfreq(len(x), 1 / F.SR) >= lo].sum() / p.sum())


if __name__ == '__main__':
    base = os.path.join(F.OUT, NAME)
    tr = tracks()
    F.write_midi(base + '.mid', tr, BPM)
    level = .1
    for _ in range(4):  # the soft knee is not linear, so close in on the loudness target
        sf.write(base + '.wav', F.render(tr, BPM, NBARS, PRESENCE_DB, level), F.SR, subtype='PCM_16')
        got = lufs(base + '.wav')
        if abs(got - TARGET_LUFS) < .1:
            break
        level *= 10 ** ((TARGET_LUFS - got) / 20)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-b:a', '192k', base + '.mp3'], check=True)

    bar = 240 / BPM
    rep = [f'{NAME}  ({NBARS} bars at {BPM} BPM = {NBARS * bar:.3f}s)'] + ['  ' + s for s in F.check(base + '.mp3', base + '.wav')]
    f1wav = os.path.join(F.OUT, 'F1_banyetes.wav')
    rep.append(f'  loudness: wav {lufs(base + ".wav"):.1f} LUFS, mp3 {lufs(base + ".mp3"):.1f} LUFS (F1 wav {lufs(f1wav):.1f} LUFS)')
    rep.append(f'  energy above 2 kHz: {band_share(base + ".wav"):.1f} dB of the total (F1 {band_share(f1wav):.1f} dB)')
    for label, send in (('F1 lead send .35', F1_LEAD_SEND), (f'F1b lead send {LEAD_SEND}', LEAD_SEND)):
        rest, tail = dryness(send)
        rep.append(f'  lead alone, {label}: rests {rest:.1f} dB under the notes, 150-400 ms after a note {tail:.1f} dB')
    rep += ['  sections:'] + [f'    {n:4s} bars {lo + 1:2d}-{hi:2d}  {lo * bar:6.1f}-{hi * bar:6.1f} s' for n, lo, hi in SECTIONS]
    print('\n'.join(rep))
    open(os.path.join(F.OUT, 'F1b_checks.txt'), 'w').write('\n'.join(rep) + '\n')
