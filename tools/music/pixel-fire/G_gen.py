"""G2 «Caliu» and G3 «Espurnes»: two more in-game loops beside F1b_campaneta_joc, each with a menu mix.

uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido python -I G_gen.py
New scores; the timbres, the level of each note, the circular render and the menu/joc mix rules are
F1b's (F_gen, F1b_gen, F1b_veus_gen). No F file is written here.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I drops the script's folder
import F1b_gen as B  # noqa: E402
import F1b_veus_gen as V  # noqa: E402
import F_gen as F  # noqa: E402

MIXES = {'joc': 'campaneta', 'menu': 'xiulet'}  # the owner's picks for F1b
REF = 'F1b_campaneta_joc'


def rms(x):
    return np.sqrt(np.mean(x ** 2))


def fill(sixteenths):
    """A tabal run into the next section: eighths, then sixteenths for the last beats."""
    n = 8 - 2 * sixteenths
    return ([(i * .5, F.TABAL, 1.0 if i == 0 else .36) for i in range(n)]
            + [(n * .5 + i * .25, F.TABAL, .4 + .28 * i / (4 * sixteenths)) for i in range(4 * sixteenths)])


# ---------- G2 Caliu: G minor, 92 BPM, with C major, D major, a G major landing and an A major wink ----------

C1 = 'r 1 d5 .5 g5 .5 bb5 1 a5 .5 g5 .5'
C2 = 'g5 1 r .5 eb5 .5 g5 .5 bb5 .5 g5 1'
C3 = 'r 1 e5 .5 g5 .5 c6 1 bb5 .5 g5 .5'
C4 = 'a5 1 r .5 f#5 .5 a5 .5 d6 .5 r 1'
C5 = 'r 1 d5 .5 g5 .5 bb5 1 d6 .5 bb5 .5'
C6 = 'eb6 1 r .5 bb5 .5 g5 .5 eb5 .5 g5 1'
C7 = 'e5 .5 g5 .5 c6 1 d6 .5 a5 .5 f#5 1'
C8 = 'b5 1 r .5 g5 .5 b5 .5 d6 .5 r 1'

CALIU = dict(
    name='G2_caliu', bpm=92, nbars=64,
    sections=[('A', 0, 16), ('B1', 16, 24), ('B2', 24, 32), ('C1', 32, 40), ('C2', 40, 48), ("A''", 48, 64)],
    chords=('Gm Eb C D Gm Eb C,D G Cm G Cm D Gm Eb A,D Gm '   # A
            'Bb F Gm Eb Bb F Eb,F G '                         # B1
            'Cm Gm Cm D Eb F Gm D '                           # B2
            'Gm Gm Bb Bb C C D D '                            # C1
            'Eb F Gm C Eb F D D '                             # C2
            'Gm Eb C D Gm Eb C,D G Cm G Cm D Gm Eb A D'),     # A''
    lead=[
        # A, bars 1-16: the hook comes in on beat 2 and its third bar turns major (E natural)
        C1, C2, C3, C4, C5, C6, C7, C8,
        'eb6 1.5 c6 .5 g5 1 r 1',
        'd6 1.5 b5 .5 g5 1 r .5 b5 .5',
        'c6 1 eb6 .5 c6 .5 g5 1 r 1',
        'f#5 .5 a5 .5 r .5 d6 .5 c6 .5 a5 .5 f#5 1',
        C1, C2,
        'e5 .5 a5 .5 c#6 1 d6 .5 c6 .5 a5 1',
        'bb5 .5 g5 .5 r 1 d5 .5 g5 .5 r 1',
        # B1, bars 17-24: B flat major, long notes over a bare bass
        'f5 2 d5 1 r 1',
        'r 1 c6 1.5 a5 .5 f5 1',
        'bb5 2 g5 1 r .5 d5 .5',
        'eb5 1 g5 1 bb5 1.5 r .5',
        'd6 2 bb5 1 r 1',
        'r 1 a5 1.5 c6 .5 f5 1',
        'g5 1 bb5 1 a5 1 c6 1',
        'b5 1.5 g5 .5 d5 1 r 1',
        # B2, bars 25-32: C minor, the tiptoe comes back and climbs to the dominant
        'r 1 c5 .5 eb5 .5 g5 1 r .5 eb5 .5',
        'd5 1 r .5 g5 .5 bb5 .5 g5 .5 d5 1',
        'r 1 c5 .5 eb5 .5 g5 .5 c6 .5 r .5 g5 .5',
        'a5 1 r .5 f#5 .5 d5 1 r 1',
        'r .5 eb5 .5 g5 .5 bb5 .5 eb6 1 r .5 bb5 .5',
        'r .5 f5 .5 a5 .5 c6 .5 f5 1 r 1',
        'd6 .5 r .5 bb5 .5 g5 .5 d5 1 g5 1',
        'f#5 .5 r .5 a5 .5 r .5 d6 1 r 1',
        # C1, bars 33-40: the lead calls, the soft voice answers a bar later
        'g5 .5 bb5 .5 d6 1 r .5 d6 .5 bb5 1', 'r 4',
        'f5 .5 bb5 .5 d6 1 r .5 d6 .5 f5 1', 'r 4',
        'e5 .5 g5 .5 c6 1 r .5 c6 .5 g5 1', 'r 4',
        'f#5 .5 a5 .5 d6 1 r .5 c6 .5 a5 1', 'r 4',
        # C2, bars 41-48: the same game at half a bar, then both together on D
        'eb6 .5 bb5 .5 g5 1 r 2',
        'f5 .5 a5 .5 c6 1 r 2',
        'd6 .5 bb5 .5 g5 1 r 2',
        'e5 .5 g5 .5 c6 1 r 2',
        'g5 1 r .5 bb5 .5 eb6 1 r 1',
        'a5 1 r .5 c6 .5 f5 1 r 1',
        'd6 1 a5 .5 f#5 .5 a5 1 d5 1',
        'f#5 .5 r .5 a5 .5 r .5 d5 1 r 1',
        # A'', bars 49-64: the hook with its shadow, a new middle, and a turnaround on D into bar 1
        C1, C2, C3, C4, C5, C6, C7, C8,
        'g5 1.5 c6 .5 eb6 1 r 1',
        'b5 1.5 d6 .5 g5 1 r .5 d5 .5',
        'eb6 1 c6 .5 g5 .5 eb5 1 r 1',
        'd6 .5 r .5 a5 .5 f#5 .5 a5 .5 c6 .5 d6 1',
        C1, C6,
        'e5 .5 a5 .5 c#6 1 e6 .5 c#6 .5 a5 1',
        'f#5 .5 r .5 a5 .5 d6 .5 c6 .5 a5 .5 f#5 .5 d5 .5',
    ],
    answer=[  # bars 33-48
        'r 4', 'r 1 d5 .5 g5 .5 bb5 1 g5 1',
        'r 4', 'r 1 d5 .5 f5 .5 bb5 1 f5 1',
        'r 4', 'r 1 c5 .5 e5 .5 g5 1 e5 1',
        'r 4', 'r 1 d5 .5 f#5 .5 a5 1 r 1',
        'r 2 g5 .5 bb5 .5 eb5 1',
        'r 2 c6 .5 a5 .5 f5 1',
        'r 2 g5 .5 bb5 .5 d5 1',
        'r 2 c6 .5 g5 .5 e5 1',
        'r 3 bb5 .5 g5 .5',
        'r 3 c5 .5 f5 .5',
        'd5 1 a4 .5 f#4 .5 a4 1 d4 1',
        'r 4',
    ],
    answer_bar=32, shadow_bar=48,
    # a lazy bass: beat 1, the and of 2, beat 4
    bass=[([0, None, None, 12, None, None, 7, None], .32, ('A', 'B2', "A''")),
          ([0, None, None, None, None, None, 7, None], .45, ('B1',)),
          ([0, None, None, 12, None, 7, None, 12], .32, ('C1', 'C2'))],
    stabs=[([1.5, 3.5], ('A', "A''")), ([2.5], ('B2',)), ([1, 2.5], ('C1', 'C2'))],
    pad=[8, 9, 10, 11, 56, 57, 58, 59], pad_sections=('B1',),
)


def caliu_perc(bar):
    hats = [(x, F.HAT, .4) for x in (.5, 1.5, 2.5, 3.5)]
    if bar in bars(CALIU, 'B1'):
        return [(0, F.TABAL, .8), (1.5, F.HAT, .3), (3.5, F.HAT, .3)]
    if bar in (15, 31, 47, 63):
        return fill(1) + hats
    # the whole Valls pattern only from the half-bar game on; before that, its accents
    return F.tabal_bar(soft=.3, full=bar >= 40 and bar not in CALIU['pad']) + hats


CALIU['perc'] = caliu_perc

# ---------- G3 Espurnes: B minor, 112 BPM, with a Dorian E major, an F sharp dominant and a B major wink ----------

E1 = 'b5 .5 b5 .5 r .5 f#5 .5 d6 1 r .5 b5 .5'
E2 = 'c#6 .5 d6 .5 r .5 b5 .5 f#5 1 r 1'
E3 = 'b5 .5 b5 .5 r .5 g#5 .5 e6 1 r .5 b5 .5'
E4 = 'c#6 .5 a#5 .5 r .5 f#5 .5 a#5 .5 c#6 .5 r 1'
E6 = 'a5 .5 d6 .5 r .5 a5 .5 f#5 1 a5 1'
E7 = 'g#5 .5 b5 .5 e6 1 c#6 .5 a#5 .5 f#5 1'
E8 = 'd#6 1 r .5 b5 .5 f#5 .5 b5 .5 r 1'
E14 = 'c#6 .5 e6 .5 r .5 c#6 .5 a5 1 r 1'

ESPURNES = dict(
    name='G3_espurnes', bpm=112, nbars=72,
    sections=[('A', 0, 16), ("A'", 16, 24), ('B1', 24, 32), ('B2', 32, 40), ('C1', 40, 48), ('C2', 48, 56),
              ("A''", 56, 72)],
    chords=('Bm Bm E F# Bm D E,F# B G D Em F# Bm A G,F# Bm '   # A
            'Bm E Bm F# D A G,A F# '                           # A'
            'D A Bm G D A G,A B '                              # B1
            'Em Bm Em F# G A Bm F# '                           # B2
            'Em Em Bm Bm G G F# F# '                           # C1
            'D E Bm Bm G A F# F# '                             # C2
            'Bm Bm E F# Bm D E,F# B G D Em F# Bm A G F#'),     # A''
    lead=[
        # A, bars 1-16: two pokes on the same note and a jump; the third bar lifts it to E major (G sharp)
        E1, E2, E3, E4, E1, E6, E7, E8,
        'd6 1.5 b5 .5 g5 .5 b5 .5 r 1',
        'a5 1.5 f#5 .5 d5 .5 f#5 .5 a5 1',
        'g5 .5 b5 .5 e6 1.5 b5 .5 g5 1',
        'f#5 .5 r .5 a#5 .5 c#6 .5 f#5 .5 r 1.5',
        E1, E14,
        'b5 .5 g5 .5 d5 .5 g5 .5 a#5 .5 c#6 .5 f#5 1',
        'b5 1 r 1 f#5 .5 b5 .5 r 1',
        # A', bars 17-24: the hook starts off the beat and climbs, left hanging on F sharp
        'r .5 b5 .5 d6 .5 f#6 .5 r .5 d6 .5 b5 1',
        'r .5 b5 .5 e6 .5 g#5 .5 r .5 b5 .5 e5 1',
        'f#5 .5 b5 .5 d6 .5 b5 .5 f#6 1 r .5 d6 .5',
        'c#6 1 r .5 a#5 .5 f#5 .5 a#5 .5 c#6 1',
        'd6 .5 d6 .5 r .5 a5 .5 f#5 1 r .5 a5 .5',
        'e6 .5 e6 .5 r .5 c#6 .5 a5 1 r 1',
        'g5 .5 b5 .5 d6 1 a5 .5 c#6 .5 e6 1',
        'c#6 1 a#5 .5 f#5 .5 a#5 1 r 1',
        # B1, bars 25-32: D major, long notes, bare bass and tabal accents
        'f#5 2 a5 1 d6 1',
        'c#6 1.5 a5 .5 e5 1 r 1',
        'd6 1 b5 1 f#5 1.5 r .5',
        'r 1 g5 .5 b5 .5 d6 1.5 b5 .5',
        'a5 2 f#5 1 r 1',
        'e5 1 a5 1 c#6 1.5 r .5',
        'b5 1 d6 1 c#6 1 e6 1',
        'd#6 1.5 b5 .5 f#5 1 r 1',
        # B2, bars 33-40: E minor, running eighths that build to the dominant
        'r .5 e5 .5 g5 .5 b5 .5 e6 1 r .5 b5 .5',
        'd6 .5 r .5 b5 .5 f#5 .5 b5 1 r 1',
        'r .5 e5 .5 g5 .5 b5 .5 g5 .5 e5 .5 b5 1',
        'a#5 .5 r .5 f#5 .5 a#5 .5 c#6 1 r 1',
        'g5 .5 b5 .5 r .5 d6 .5 b5 1 g5 .5 b5 .5',
        'a5 .5 c#6 .5 r .5 e6 .5 c#6 1 a5 .5 c#6 .5',
        'b5 .5 d6 .5 r .5 f#6 .5 d6 .5 b5 .5 f#5 1',
        'f#5 .5 r .5 a#5 .5 r .5 c#6 .5 r 1.5',
        # C1, bars 41-48: the lead calls, the soft voice answers a bar later
        'e5 .5 g5 .5 b5 .5 r .5 e6 .5 b5 .5 g5 1', 'r 4',
        'f#5 .5 b5 .5 d6 .5 r .5 f#6 .5 d6 .5 b5 1', 'r 4',
        'd5 .5 g5 .5 b5 .5 r .5 d6 .5 b5 .5 g5 1', 'r 4',
        'c#6 .5 r .5 a#5 .5 f#5 .5 a#5 .5 c#6 .5 f#5 1', 'r 4',
        # C2, bars 49-56: the same game at half a bar (D, then E major), then both in octaves on F sharp
        'd6 .5 a5 .5 f#5 .5 r 2.5',
        'e6 .5 b5 .5 g#5 .5 r 2.5',
        'b5 .5 d6 .5 f#6 .5 r 2.5',
        'f#6 .5 d6 .5 b5 .5 r 2.5',
        'g5 .5 r .5 b5 .5 d6 .5 g5 1 r 1',
        'a5 .5 r .5 c#6 .5 e6 .5 a5 1 r 1',
        'f#5 .5 a#5 .5 c#6 1 e6 .5 c#6 .5 a#5 1',
        'c#6 .5 r .5 a#5 .5 r .5 f#5 1 r 1',
        # A'', bars 57-72: the hook with its shadow, a new middle, and a run on F sharp into bar 1
        E1, E2, E3, E4, E1, E6, E7, E8,
        'b5 1.5 d6 .5 g5 .5 b5 .5 r 1',
        'f#5 1.5 a5 .5 d6 .5 a5 .5 f#5 1',
        'e6 1.5 b5 .5 g5 .5 b5 .5 r 1',
        'a#5 .5 r .5 c#6 .5 f#5 .5 a#5 .5 c#6 .5 e6 1',
        E1, E14,
        'd6 .5 r .5 b5 .5 g5 .5 d5 .5 g5 .5 b5 1',
        'c#6 .5 r .5 a#5 .5 f#5 .5 c#5 .5 f#5 .5 a#5 .5 c#6 .5',
    ],
    answer=[  # bars 41-56
        'r 4', 'r 1 b4 .5 e5 .5 g5 .5 b5 .5 e5 1',
        'r 4', 'r 1 d5 .5 f#5 .5 b5 .5 d6 .5 f#5 1',
        'r 4', 'r 1 b4 .5 d5 .5 g5 .5 b5 .5 d5 1',
        'r 4', 'r 1 f#5 .5 a#5 .5 c#5 .5 r .5 f#4 1',
        'r 2 f#5 .5 a5 .5 d5 1',
        'r 2 g#5 .5 b5 .5 e5 1',
        'r 2 f#5 .5 d5 .5 b4 1',
        'r 2 b4 .5 d5 .5 f#5 1',
        'r 3 b4 .5 d5 .5',
        'r 3 c#5 .5 e5 .5',
        'f#4 .5 a#4 .5 c#5 1 e5 .5 c#5 .5 a#4 1',
        'r 4',
    ],
    answer_bar=40, shadow_bar=56,
    # a bass that knocks twice on the root before it hops
    bass=[([0, 0, None, 12, None, 7, None, 12], .28, ('A', "A'", 'B2', "A''")),
          ([0, None, None, None, 7, None, None, None], .4, ('B1',)),
          ([0, None, 12, None, 0, None, 7, 12], .28, ('C1', 'C2'))],
    stabs=[([1.5, 2.5, 3.5], ('A', "A'", "A''")), ([.5, 2.5], ('B2', 'C1', 'C2'))],
    pad=[8, 9, 10, 11, 64, 65, 66, 67], pad_sections=('B1',),
)


def espurnes_perc(bar):
    hats = [(x, F.HAT, .5) for x in (.5, 1.5, 2.5, 3.5)]
    if bar in bars(ESPURNES, 'B1'):
        return F.tabal_bar(full=False) + [(1.5, F.HAT, .35), (3.5, F.HAT, .35)]
    if bar in (23, 39, 55, 71):
        return fill(2) + hats
    return F.tabal_bar(full=bar not in ESPURNES['pad']) + hats


ESPURNES['perc'] = espurnes_perc
SONGS = [CALIU, ESPURNES]


# ---------- build, with F1b's level per note and F1b_veus' mixes ----------

def bars(song, *names):
    return {b for n, lo, hi in song['sections'] if n in names for b in range(lo, hi)}


def lead_events(song, thinned):
    a = bars(song, *[n for n, _, _ in song['sections'] if n.startswith('A')])
    return F.melody([V.thin(x) if thinned and b in a else x for b, x in enumerate(song['lead'])], gate=.75, maxlen=1.1)


def use(song):
    """F1b_veus_gen reads the tempo, the length and the lead's score from its own globals: point them here."""
    V.BPM, V.NBARS = song['bpm'], song['nbars']
    V.N = int(round(V.NBARS * 4 * 60 / V.BPM * F.SR))
    V.lead_events = lambda thinned: lead_events(song, thinned)


def tracks(song, gain):
    ch, n = F.chords(song['chords']), song['nbars']
    assert len(ch) == len(song['lead']) == n and len(song['answer']) == 16, (len(ch), len(song['lead']))
    a, s = song['answer_bar'], song['shadow_bar']
    soft = (F.melody(song['answer'], vel=.75, gate=.75, maxlen=1.1, first_bar=a)
            + F.melody(song['lead'][s:s + 8], vel=.55, gate=.75, maxlen=1.1, first_bar=s, shift=-12))
    bass = [e for pat, dur, sec in song['bass'] for e in F.bass(ch, pat, .5, dur, bars=bars(song, *sec))]
    stabs = [e for beats, sec in song['stabs'] for e in F.triads(ch, beats, .2, bars=bars(song, *sec))]
    pad = set(song['pad']) | bars(song, *song['pad_sections'])
    out = [
        dict(name='bass', inst='bass', prog=38, pan=0, send=.08, ev=bass),
        dict(name='lead', inst='lead_boing', prog=80, pan=.15, send=B.LEAD_SEND, ev=lead_events(song, False)),
        dict(name='stabs', inst='stab', prog=81, pan=-.3, send=.3, ev=stabs),
        dict(name='pad', inst='pad', prog=89, pan=.2, send=.4, ev=F.triads(ch, [], 4, bars=pad, whole=True)),
        dict(name='tabal', inst='drum', send=.2, ev=F.drums(n, song['perc'])),
        dict(name='answer', inst='soft', prog=79, pan=-.35, send=.25, ev=soft),
    ]
    for t in out:  # the same gain per note as F1b, whatever the tempo and the number of notes
        t['rms'] = gain[t['name']] * rms(F.track_buf(t, song['bpm'], n))
    return out


def strays(song):
    """Lead and answer notes of a beat or more that are outside their chord (triad or its minor seventh)."""
    ch, out = F.chords(song['chords']), []
    parts = (('lead', song['lead'], 0), ('answer', song['answer'], song['answer_bar']))
    for label, score, first in parts:
        for beat, _, p, _ in F.melody([' '.join(x.split()) for x in score], gate=1, first_bar=first):
            bar, at = int(beat // 4), beat % 4
            tok, t, long = score[bar - first].split(), 0.0, False
            for d in tok[1::2]:
                long |= abs(t - at) < 1e-9 and float(d) >= 1
                t += float(d)
            pc, minor = ch[bar][int(at * len(ch[bar]) // 4)]
            if long and (p - pc) % 12 not in (0, 3 if minor else 4, 7, 10):
                out.append(f'{label} bar {bar + 1} beat {at + 1:g}')
    return out


if __name__ == '__main__':
    assert fill(1)[-1][0] == 3.75 and len(fill(2)) == 12
    gain = {t['name']: t['rms'] / rms(F.track_buf(t, B.BPM, B.NBARS)) for t in B.tracks()}
    rep, loud = [], {REF: B.lufs(os.path.join(F.OUT, REF + '.wav'))}
    for song in SONGS:
        use(song)
        assert not strays(song), strays(song)
        base_tracks = tracks(song, gain)
        boing_lufs = V.stem_lufs(V.stem(base_tracks, ['lead']))
        bar = 240 / song['bpm']
        rep.append(f'{song["name"]}  ({song["nbars"]} bars at {song["bpm"]} BPM = {song["nbars"] * bar:.3f}s)')
        rep += [f'  {n:4s} bars {lo + 1:2d}-{hi:2d}  {lo * bar:6.1f}-{hi * bar:6.1f} s' for n, lo, hi in song['sections']]
        for mix, lead in MIXES.items():
            tr = V.build(base_tracks, boing_lufs, lead, mix)
            base = V.write(f'{song["name"]}_{mix}', tr, V.MIXES[mix]['lufs'])
            loud[os.path.basename(base)] = B.lufs(base + '.wav')
            rep += [os.path.basename(base)] + ['  ' + s for s in F.check(base + '.mp3', base + '.wav')]
            rep.append(f'  loudness: wav {loud[os.path.basename(base)]:.1f} LUFS, mp3 {B.lufs(base + ".mp3"):.1f} LUFS '
                       f'(target {V.MIXES[mix]["lufs"]})')
            rep.append('  ' + V.balance(tr))
    joc = {k: v for k, v in loud.items() if k.endswith('_joc')}
    spread = max(joc.values()) - min(joc.values())
    rep.append('in-game tracks, wav loudness: ' + ', '.join(f'{k} {v:.1f}' for k, v in joc.items())
               + f' LUFS; spread {spread:.1f} LU')
    assert len(joc) == 3 and spread <= .5, joc
    print('\n'.join(rep))
    open(os.path.join(F.OUT, 'G_checks.txt'), 'w').write('\n'.join(rep) + '\n')
