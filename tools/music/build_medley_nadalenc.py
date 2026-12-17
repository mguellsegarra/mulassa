"""Medley de Nadales Catalanes (Eurodance / Festa Major): 5 traditional Catalan nadales (public domain), verified from
real scores, with a real walking/melodic bassline per carol (no monotonous single-note root drone) and clean techno mix.

Five traditional Catalan nadales:
  1. A Betlem me'n vull anar (G major, Diables de Lleida / Lo Sotrac)
  2. El dimoni escuat (C major, Diables de Lleida / Lo Sotrac)
  3. Fum, fum, fum (A minor, transposed from D minor Pau Puig / Lo Sotrac)
  4. Les dotze van tocant (C major, Diables de Lleida / Lo Sotrac — with its walking bassline)
  5. Allà dalt de la muntanya (D major, independent printed scores: Goigs i devocions populars 2016 & J. Lleonart,
     Cançoner de Nadal per a flabiol p. 5 — new harmony & off-beat bass) + new D major coda

Outputs: src/song-medley-nadalenc.json, public/music/medley-nadalenc.mp3 and,
for local preview only, output/medley-nadalenc/ (gitignored).
Run: uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido tools/music/build_medley_nadalenc.py [--json-only]
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
from synth import SR, hz, lp, midi_of, put, additive, adsr, note_gate, perc, swell, noise
from build_drac import reverb_ir, master

ROOT = Path(__file__).resolve().parents[2]
PKG = ROOT / 'music/medley-nadalenc'
PREVIEW = ROOT / 'output/medley-nadalenc'
MP3 = 'medley-nadalenc.mp3'
SONG_ID = 'medley-nadalenc'
REVISION = 6
SUB = 12
INTRO = 8

CH = {
    'G': (7, 11, 2), 'D7': (2, 6, 9, 0), 'D': (2, 6, 9), 'C': (0, 4, 7),
    'G7': (7, 11, 2, 5), 'F': (5, 9, 0), 'Dm': (2, 5, 9),
    'Am': (9, 0, 4), 'E7': (4, 8, 11, 2), 'Em': (4, 7, 11),
    'A7': (9, 1, 4, 7), 'Bm': (11, 2, 6), 'Gm': (7, 10, 2),
}

# Bass pitch class -> punchy techno register D2..C#3 (MIDI 38..49, 73-139 Hz: clear of the 48 Hz kick, audible on phones)
PC_MAP = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6,
          'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}


def bass_midi(note_name):
    pc = PC_MAP[note_name]
    return 36 + pc if pc >= 2 else 48 + pc  # D2(38)..C3(48)


# ------------------------------------------------------------------ verified traditional scores + walking bass per bar
# Each bar: (notes_str, chords, bass_notes, style)
# bass_notes: list of pitch-class names (1 per beat, or 1 for the whole bar) giving real melodic/inversion bass motion.
CAROLS = {
    'betlem': {
        'label': "A Betlem me'n vull anar",
        'pickup': 'B4:0.25 C5:0.25',
        'bass_groove': 'bounce',  # root -> fifth/octave playful Eurodance bounce
        'bars': [
            ('D5:0.5 D5:0.5 G5:0.5 E5:0.5', 'G', ['G', 'B'], 'A1'),
            ('D5:1.5 C5:0.25 B4:0.25', 'G', ['D', 'B'], 'A1'),
            ('A4:0.5 B4:0.5 C5:0.5 D5:0.5', 'D7', ['D', 'F#'], 'A1'),
            ('B4:1 G4:0.5 B4:0.25 C5:0.25', 'G', ['G', 'D'], 'A1'),
            ('D5:0.5 D5:0.5 G5:0.5 E5:0.5', 'G', ['G', 'B'], 'A1'),
            ('D5:1.5 C5:0.25 B4:0.25', 'G', ['D', 'B'], 'A1'),
            ('A4:0.5 B4:0.5 C5:0.5 D5:0.5', 'D7', ['D', 'F#'], 'A1'),
            ('G4:1 D5:0.5 E5:0.5', 'G', ['G', 'B'], 'A1'),
            ('D5:1.5 B4:0.5', 'G', ['G', 'D'], 'A2'),
            ('D5:0.5 C5:0.5 B4:0.5 A4:0.5', 'D7', ['F#', 'D'], 'A2'),
            ('B4:0.5 C5:0.5 D5:0.5 E5:0.5', 'G', ['G', 'B'], 'A2'),
            ('D5:1.5 B4:0.5', 'G', ['G', 'D'], 'A2'),
            ('D5:0.5 C5:0.5 B4:0.5 A4:0.5', 'D7', ['F#', 'D'], 'A2'),
            ('B4:1 G4:0.5 G4:0.5', 'G', ['G', 'B'], 'A2'),
            ('E5:0.5 E5:0.5 E5:0.5 E5:0.5', 'C', ['C', 'G'], 'A2'),
            ('E5:0.5 E5:0.25 F#5:0.25 G5:0.5 F#5:0.25 E5:0.25', ['C', 'G'], ['E', 'B'], 'A2'),
            ('D5:0.5 E5:0.25 F#5:0.25 G5:0.5 F#5:0.25 E5:0.25', 'G', ['G', 'B'], 'A2'),
            ('D5:0.5 C5:0.25 B4:0.25 C5:0.5 A4:0.5', 'D7', ['D', 'F#'], 'A2'),
            ('G4:1 R:1', ['G', 'G7'], ['G', 'G'], 'drop'),
        ],
    },
    'dimoni': {
        'label': 'El dimoni escuat',
        'pickup': 'G4:0.5',
        'bass_groove': 'octave',  # pumping root + octave Eurodance bass
        'bars': [
            ('C5:0.5 C5:0.5 C5:0.5 C5:0.5', 'C', ['C', 'G'], 'B'),
            ('C5:1 C5:0.5 E5:0.5', 'C', ['C', 'E'], 'B'),
            ('D5:0.5 C5:0.5 B4:0.5 A4:0.5', ['Dm', 'G7'], ['D', 'G'], 'B'),
            ('G4:0.75 G4:0.25 A4:0.75 A4:0.25', ['C', 'F'], ['E', 'F'], 'B'),
            ('G4:1 R:0.5 G4:0.5', ['C', 'G7'], ['G', 'G'], 'B'),
            ('C5:0.5 C5:0.5 C5:0.5 C5:0.5', 'C', ['C', 'G'], 'B'),
            ('C5:1 C5:0.5 E5:0.5', 'C', ['C', 'E'], 'B'),
            ('D5:0.5 C5:0.5 B4:0.5 A4:0.5', ['Dm', 'G7'], ['D', 'G'], 'B'),
            ('G4:0.75 G4:0.25 A4:0.75 A4:0.25', ['C', 'F'], ['E', 'F'], 'B'),
            ('G4:1 R:0.5 E5:0.5', 'C', ['C', 'E'], 'B'),
            ('D5:0.5 D5:0.5 G5:0.5 F5:0.5', 'G7', ['G', 'B'], 'B'),
            ('E5:0.75 D5:0.25 C5:0.5 D5:0.5', 'C', ['C', 'E'], 'B'),
            ('E5:0.75 D5:0.25 E5:0.5 D5:0.5', ['C', 'G7'], ['C', 'G'], 'B'),
            ('E5:0.75 D5:0.25 E5:0.5 D5:0.5', ['C', 'G7'], ['E', 'G'], 'B'),
            ('E5:0.5 R:0.5 G5:1', 'C', ['C', 'E'], 'B'),
            ('E5:0.5 C5:0.5 D5:0.5 B4:0.5', ['C', 'G7'], ['G', 'G'], 'B'),
            ('C5:1 R:1', ['C', 'E7'], ['C', 'E'], 'drop'),
        ],
    },
    'fum': {
        'label': 'Fum, fum, fum',
        'pickup': '',
        'bass_groove': 'offbeat',  # driving off-beat minor techno bass (distinct contrast!)
        'bars': [
            ('A4:0.75 G#4:0.25 A4:0.5 C5:0.5', 'Am', ['A', 'E'], 'C'),
            ('B4:0.5 A4:0.5 G#4:0.5 E4:0.5', ['Dm', 'E7'], ['D', 'E'], 'C'),
            ('A4:1 G#4:1', ['Am', 'E7'], ['A', 'G#'], 'C'),
            ('A4:1 R:1', 'Am', ['A', 'E'], 'C'),
            ('A4:0.75 G#4:0.25 A4:0.5 C5:0.5', 'Am', ['A', 'E'], 'C'),
            ('B4:0.5 A4:0.5 G#4:0.5 E4:0.5', ['Dm', 'E7'], ['D', 'E'], 'C'),
            ('A4:1 G#4:1', ['Am', 'E7'], ['A', 'G#'], 'C'),
            ('A4:1 R:0.5 G4:0.25 G4:0.25', ['Am', 'G7'], ['A', 'G'], 'C'),
            ('C5:0.5 C5:0.5 B4:0.5 B4:0.5', ['C', 'G7'], ['C', 'B'], 'C'),
            ('C5:0.5 C5:0.5 B4:0.5 B4:0.5', ['C', 'G7'], ['C', 'G'], 'C'),
            ('C5:0.5 C5:0.5 B4:0.5 B4:0.5', ['C', 'G7'], ['C', 'B'], 'C'),
            ('C5:1 R:0.5 B4:0.25 C5:0.25', 'C', ['C', 'E'], 'C'),
            ('D5:0.75 C5:0.25 B4:0.5 A4:0.5', ['Dm', 'Am'], ['D', 'C'], 'C'),
            ('G#4:0.5 E4:0.5 A4:0.5 G#4:0.5', ['E7', 'Am'], ['E', 'E'], 'C'),
            ('A4:0.5 C5:0.5 B4:0.5 A4:0.5 G#4:0.5 E4:0.5', ['Am', 'Dm', 'E7'], ['A', 'D', 'E'], 'C'),
            ('A4:1 G#4:1', ['Am', 'E7'], ['A', 'G#'], 'C'),
            ('A4:1 R:2', ['Am', 'Am', 'G7'], ['A', 'A', 'G'], 'drop'),
        ],
    },
    'dotze': {
        'label': 'Les dotze van tocant',
        'pickup': '',
        'bass_groove': 'walking',  # follows the real Lo Sotrac walking bassline!
        'bars': [
            ('E5:0.5 G5:0.5 E5:0.5 G5:0.5', 'C', ['C', 'C'], 'break'),
            ('F5:0.5 G5:0.5 F5:0.5 G5:0.5', 'G7', ['B', 'B'], 'break'),
            ('E5:0.5 G5:0.5 E5:0.5 G5:0.5', 'C', ['C', 'C'], 'break'),
            ('F5:1 R:0.5 G4:0.5', 'G7', ['G', 'G'], 'drop'),
            ('C5:0.75 B4:0.25 D5:0.5 C5:0.5', 'C', ['C', 'E'], 'B2'),
            ('A4:1 R:0.5 A4:0.5', 'F', ['F', 'E'], 'B2'),
            ('D5:0.75 E5:0.25 D5:0.5 C5:0.5', ['Dm', 'D7'], ['D', 'F#'], 'B2'),
            ('B4:0.5 G4:0.5 A4:0.5 B4:0.5', 'G7', ['G', 'F'], 'B2'),
            ('C5:0.5 D5:0.5 E5:0.5 F5:0.5', 'C', ['E', 'C'], 'B2'),
            ('D5:1 R:0.5 G5:0.5', 'G7', ['G', 'B'], 'B2'),
            ('E5:1 R:0.5 G5:0.5', 'C', ['C', 'E'], 'B2'),
            ('F5:1 R:0.5 G5:0.5', 'G7', ['D', 'G'], 'B2'),
            ('E5:0.5 G5:0.5 A5:0.5 F5:0.5', ['C', 'F'], ['E', 'F'], 'B2'),
            ('E5:1 D5:1', ['C', 'G7'], ['G', 'G'], 'B2'),
            ('E5:0.5 G5:0.5 A5:0.5 F5:0.5', ['Am', 'F'], ['A', 'F'], 'B2'),
            ('E5:1 D5:1', ['C', 'G7'], ['G', 'G'], 'B2'),
            ('C5:1 R:1', ['C', 'G7'], ['C', 'G'], 'drop'),
        ],
    },
    'muntanya': {
        'label': 'Allà dalt de la muntanya',
        'pickup': 'A4:0.5 D5:0.5',
        'bass_groove': 'offbeat',  # driving D major finale lift from independent printed scores
        'bars': [
            ('C#5:0.5 D5:0.5 E5:0.5 C#5:0.5', 'A7', ['A', 'E'], 'X'),
            ('D5:0.5 A4:0.5 A4:0.5 G4:0.5', ['D', 'G'], ['D', 'B'], 'X'),
            ('F#4:0.5 E4:0.5 F#4:0.5 G4:0.5', ['D', 'Bm'], ['F#', 'B'], 'X'),
            ('A4:1 A4:0.5 D5:0.5', ['A7', 'D'], ['E', 'F#'], 'X'),
            ('C#5:0.5 D5:0.5 E5:0.5 C#5:0.5', 'A7', ['G', 'E'], 'X'),
            ('D5:0.5 A4:0.5 A4:0.5 G4:0.5', ['D', 'G'], ['F#', 'G'], 'X'),
            ('F#4:0.5 E4:0.5 F#4:0.5 G4:0.5', ['Bm', 'D'], ['B', 'A'], 'X'),
            ('A4:1 A4:0.5 Bb4:0.5', ['A7', 'Dm'], ['E', 'D'], 'X'),
            ('A4:0.5 Bb4:0.5 A4:0.5 Bb4:0.5', ['Dm', 'F'], ['D', 'F'], 'X'),
            ('A4:1 A4:0.5 G4:0.25 F4:0.25', ['C', 'F'], ['E', 'C'], 'X'),
            ('E4:0.5 F4:0.5 G4:0.5 E4:0.5', ['C', 'A7'], ['C', 'C#'], 'X'),
            ('F4:0.5 D4:0.5 D4:0.5 E4:0.5', ['Dm', 'Gm'], ['D', 'Bb'], 'X'),
            ('F4:0.5 E4:0.5 F4:0.5 G4:0.5', ['F', 'Gm'], ['A', 'G'], 'X'),
            ('A4:1 D5:0.75 E5:0.25', ['A7', 'D'], ['C#', 'D'], 'X'),
            ('F#5:0.75 D5:0.25 E5:0.75 C#5:0.25', ['Bm', 'A7'], ['B', 'A'], 'X'),
            ('D5:2', 'D', ['D', 'A'], 'X'),
        ],
    },
    'coda': {
        'label': 'Final festiu (Globus)',
        'pickup': '',
        'bass_groove': 'octave',
        'bars': [
            ('A4:0.5 D5:0.5 F#5:1', 'D', ['D', 'F#'], 'roll'),
            ('E5:0.5 G5:0.5 A5:1', 'A7', ['A', 'C#'], 'roll'),
            ('A4:1 D5:2', 'D', ['D', 'D'], 'end'),
        ],
    },
}

ORDER = ['betlem', 'dimoni', 'fum', 'dotze', 'muntanya', 'coda']

FLAVOR = {
    'name': 'A · Eurodance / Festa Major · baixos revisats (132 -> 138 BPM)',
    'bpms': {'betlem': 132, 'dimoni': 134, 'fum': 135, 'dotze': 136, 'muntanya': 137, 'coda': 138},
    'end_bpm': 138,
    'duck': 0.58,
    'kick_drive': 1.5,
    'arp_styles': {'B', 'C', 'B2', 'X'},
    'stab_styles': {'A2', 'B', 'C', 'B2', 'X'},
    'gain': dict(lead=0.35, pad=0.055, stab=0.13, arp=0.16, bass=0.33, drums=0.58, taiko=0.30),
}


def parse_tokens(line):
    out, total = [], 0.0
    for tok in line.split():
        name, d = tok.split(':')
        d = float(d)
        if name != 'R':
            out.append((total, d, midi_of(name)))
        total += d
    return out, total


def voicing(name, low=52):
    return sorted(low + (pc - low) % 12 for pc in CH[name])


# ------------------------------------------------------------------ unfold form -> timeline
def unfold(order):
    melody, chords, seq, starts = [], [], [], {}
    chords.append((0.0, float(INTRO), 'G'))
    b = float(INTRO)
    bar_idx = 1
    for cid in order:
        c = CAROLS[cid]
        starts[cid] = b
        if c['pickup']:
            pnotes, pdur = parse_tokens(c['pickup'])
            pstart = b - pdur
            for m in melody:
                if m[0] < pstart < m[0] + m[1]:
                    m[1] = pstart - m[0]
            for off, d, pitch in pnotes:
                melody.append([pstart + off, d, pitch, cid])
        for line, ch, bnotes, st in c['bars']:
            notes, dur = parse_tokens(line)
            seq.append((bar_idx, cid, b, dur, st, bnotes, c['bass_groove']))
            if isinstance(ch, list):
                q = dur / len(ch)
                for i, cn in enumerate(ch):
                    chords.append((b + i * q, b + (i + 1) * q, cn))
            else:
                chords.append((b, b + dur, ch))
            for off, d, pitch in notes:
                melody.append([b + off, d, pitch, cid])
            b += dur
            bar_idx += 1
    melody.sort(key=lambda x: x[0])
    final = round(melody[-1][0])
    melody[-1][1] = 2.0
    chords.append((float(final), float(final + 4), 'D'))
    return seq, melody, chords, starts, final


def tempo_grid(starts, final, order, bpms, end_bpm):
    knots = [(0.0, bpms[order[0]])] + [(starts[p], bpms[p]) for p in order] + [(float(final), end_bpm)]
    xs, ys = zip(*knots)
    sub = np.arange((final + 5) * SUB) / SUB
    bpm = np.interp(sub + 0.5 / SUB, xs, ys)
    return np.r_[0.0, np.cumsum(60.0 / bpm / SUB)]


# ------------------------------------------------------------------ chart
# Original taiko-guide selection kept separate so build_accompaniment() and the MP3 stay bit-identical.
def taiko_guide(seq, melody, starts, final, order, balloon):
    a, z = balloon
    style_at = lambda beat: next((st for _, _, b0, dur, st, _, _ in seq if b0 <= beat + 1e-6 < b0 + dur), 'A1')
    bar_of = lambda beat: next((b0 for _, _, b0, dur, _, _, _ in seq if b0 <= beat + 1e-6 < b0 + dur), float(INTRO))
    by_bar = {}
    for e in melody:
        if e[0] < INTRO - 0.51 or (a < e[0] < z): continue
        b0 = bar_of(max(e[0], float(INTRO)))
        by_bar.setdefault(b0, []).append(e)
    level = {}
    for b0, notes in sorted(by_bar.items()):
        st = style_at(b0)
        light = st == 'A1'
        eighth = [e for e in notes if abs((e[0] - b0) * 2 - round((e[0] - b0) * 2)) < 1e-6]
        beat = [e for e in eighth if abs((e[0] - b0) - round(e[0] - b0)) < 1e-6]
        for e in eighth:
            if not light: level[e[0]] = 2
        for e in (beat or eighth):
            if light and (int(round(b0)) // 2) % 2 and (e[0] - b0) >= 1:
                level[e[0]] = 2
            else:
                level[e[0]] = 1
        if eighth:
            level[(beat or eighth)[0][0]] = 0
    taps = [dict(beat=e[0], beats=e[1], pitch=e[2], level=level[e[0]])
            for e in melody if e[0] in level and not (a < e[0] < z)]
    big = {next(e[0] for e in melody if e[0] >= starts[p] - 1e-6) for p in order if p != 'coda'}
    big |= {z, float(final)}
    for t in taps:
        t['big'] = any(abs(t['beat'] - gb) < 1e-6 for gb in big)
        if t['big']: t['level'] = 0
    last = None
    for t in taps:
        t['side'] = 'don' if last is None else 'ka' if t['pitch'] > last['pitch'] else 'don' if t['pitch'] < last['pitch'] else last['side']
        last = t
    return taps


def build_chart(seq, melody, starts, final, order, sec, balloon):
    a, z = balloon
    bar_info = {}
    carol_idx = {}
    for _, cid, b0, dur, st, _, _ in seq:
        idx = carol_idx.get(cid, 0)
        carol_idx[cid] = idx + 1
        bar_info[b0] = (cid, idx, dur, st)

    # Nine fums (3 x 3 one-beat notes), return of lights (dotze bar 3), minor turn (muntanya bar 8), carol starts, coda hits
    fums = {
        starts['fum'] + 4, starts['fum'] + 5, starts['fum'] + 6,
        starts['fum'] + 12, starts['fum'] + 13, starts['fum'] + 14,
        starts['fum'] + 31, starts['fum'] + 32, starts['fum'] + 33,
    }
    big = {starts[p] for p in order if p != 'coda'} | fums | {starts['dotze'] + 6, starts['muntanya'] + 16, z, float(final)}
    # Five 1-beat MANTEN holds on NORMAL/DIFICIL; drop the half-beat pickups at 25.5 and 31.5 for clean release room
    holds = {starts['betlem'] + 2, starts['betlem'] + 10, starts['betlem'] + 16, starts['betlem'] + 22, starts['muntanya'] + 30}
    drop_beats = {starts['betlem'] + 17.5, starts['betlem'] + 23.5}

    bar_of = lambda beat: next((b0 for _, _, b0, dur, _, _, _ in seq if b0 <= beat + 1e-6 < b0 + dur), float(INTRO))
    level = {}
    for e in melody:
        bt = e[0]
        if bt < INTRO - 1e-6 or (a <= bt < z) or any(abs(bt - d) < 1e-6 for d in drop_beats):
            continue
        b0 = bar_of(bt)
        cid, idx, dur, st = bar_info[b0]
        off = bt - b0
        # No sixteenths on any level: only whole beats and half beats
        if abs(off * 2 - round(off * 2)) > 1e-6:
            continue
        is_whole = abs(off - round(off)) < 1e-6
        is_first = abs(off) < 1e-6
        even_bar = (idx % 2 == 1)  # 2nd, 4th, 6th... bar of the carol (0-based odd)

        if any(abs(bt - gb) < 1e-6 for gb in big):
            level[bt] = 0
            continue

        if cid == 'coda':
            if is_whole:
                level[bt] = 0
            continue

        if cid == 'dotze' and st == 'break':
            # 12 eighth-note bell strokes: 3 on FACIL, 6 on NORMAL, 12 on DIFICIL
            level[bt] = 0 if is_first else 1 if is_whole else 2
            continue

        # Standard per-carol density ladder (strictly nested: FACIL c NORMAL c DIFICIL)
        rest_easy = (idx % 8 == 3)
        if cid == 'fum' and idx in (1, 5):
            rest_easy = True

        if is_first:
            level[bt] = 1 if rest_easy else 0
        elif is_whole:
            if cid == 'muntanya' and bt >= starts['muntanya'] + 16:
                level[bt] = 1
            elif even_bar or dur > 2:  # 3-beat bars (fum bar 14) keep their inner whole beats on NORMAL
                level[bt] = 1
            else:
                level[bt] = 2
        else:
            # Half beats: DIFICIL only, gated per carol
            if cid == 'betlem':
                if bt >= starts['betlem'] + 16 and even_bar:
                    level[bt] = 2
            elif cid == 'dimoni':
                if even_bar or bt >= starts['dimoni'] + 18:
                    level[bt] = 2
            else:
                level[bt] = 2

    taps = [dict(beat=e[0], beats=e[1], pitch=e[2], level=level[e[0]])
            for e in melody if e[0] in level and not (a <= e[0] < z)]
    for t in taps:
        t['big'] = any(abs(t['beat'] - gb) < 1e-6 for gb in big)
        if t['big']:
            t['level'] = 0
        t['end'] = t['beat'] + 1.0 if any(abs(t['beat'] - hb) < 1e-6 for hb in holds) else 0

    last = None
    for t in taps:
        t['side'] = 'don' if last is None else 'ka' if t['pitch'] > last['pitch'] else 'don' if t['pitch'] < last['pitch'] else last['side']
        last = t
    for lvl in range(3):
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
    return taps, [[r4(sec(t['beat'])), t['side'], t['level'], int(t['big']), r4(sec(t['end'])) if t['end'] else 0] for t in taps]


# ------------------------------------------------------------------ 909 drums & clean Eurodance synth voices
DRUM_CACHE = {}


def drum_909(kind, v, drive=1.5):
    key = (kind, round(drive, 2) if kind == 'kick' else 0)
    if key not in DRUM_CACHE:
        t = np.arange(int(0.8 * SR)) / SR
        nz = noise[:len(t)]
        if kind == 'kick':
            f = 48 + 150 * np.exp(-t / 0.017) + 40 * np.exp(-t / 0.065)
            body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.19) * np.minimum(1, t / 0.0012)
            click = lp(nz, 0.35) * np.exp(-t / 0.003) * 0.45
            x = np.tanh((body + click) * drive) / np.tanh(drive)
        elif kind == 'clap':
            e = sum(np.exp(-np.clip(t - k * 0.010, 0, None) / 0.011) * (t >= k * 0.010) for k in range(3))
            bp = lp(nz, 0.22) - lp(nz, 0.78)
            x = 0.65 * bp * (e + 0.9 * np.exp(-t / 0.09))
        elif kind == 'ohat':
            hp = nz - lp(nz, 0.68)
            x = 0.26 * hp * np.exp(-t / 0.14) * np.minimum(1, t / 0.002)
        elif kind == 'hat':
            hp = nz - lp(nz, 0.72)
            x = 0.22 * hp * np.exp(-t / 0.025)
        elif kind == 'snare':
            body = np.sin(2 * np.pi * (185 + 70 * np.exp(-t / 0.015)) * t) * np.exp(-t / 0.045)
            snap = (nz - lp(nz, 0.55)) * np.exp(-t / 0.085)
            x = 0.7 * (0.55 * body + 0.75 * snap)
        elif kind == 'crash':
            hp = nz - lp(nz, 0.42)
            x = 0.28 * hp * np.exp(-t / 0.65)
        else:
            x = perc(kind, 1.0)
        DRUM_CACHE[key] = x
    return v * DRUM_CACHE[key]


def supersaw_lead(f, dur, detune=0.0):
    w, t = additive(f, dur, tilt=1.30, bright_decay=4.2, detune=detune, fmax=4600)
    w = lp(w, 0.22)
    w = w + 0.16 * np.sin(2 * np.pi * (f * 0.5) * 2 ** (detune / 1200) * t)
    return w * adsr(t, dur, 0.005, 0.08, 0.68, 0.14)


def rave_stab(f, dur, detune=0.0):
    w, t = additive(f, dur, tilt=1.28, bright_decay=7.5, detune=detune, fmax=4200)
    w = np.tanh(lp(w, 0.22) * 1.35) / np.tanh(1.35)
    return w * adsr(t, dur, 0.005, 0.06, 0.30, 0.08)


def clean_techno_bass(f, dur):
    """Clean, round, punchy Eurodance synth bass — no harsh grit or mud."""
    w, t = additive(f, dur, tilt=1.48, bright_decay=5.5, fmax=2000)
    w = lp(w, 0.25)
    w = 0.65 * w + 0.75 * np.sin(2 * np.pi * f * t)
    w = np.tanh(w * 1.18) / np.tanh(1.18)
    return w * adsr(t, dur, 0.004, 0.03, 0.72, 0.09)


PAT_CLUB = {
    'A1':    dict(kick='x...x...', clap='....o...', ohat='..o...o.', hat='o.o.o.o.'),
    'A2':    dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='o.o.o.o.'),
    'B':     dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'C':     dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'break': dict(clap='....o...', ohat='..o...o.'),
    'B2':    dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'X':     dict(kick='x...x...', clap='....x...', ohat='..x...x.', hat='xoxoxoxo'),
    'drop':  dict(kick='x.......', clap='....x...', snare='....oxxx'),
    'roll':  dict(),
    'end':   dict(),
}

PAN = {'kick': 0, 'snare': 0.05, 'clap': -0.08, 'hat': 0.30, 'ohat': -0.25, 'crash': -0.25, 'don': -0.15, 'ka': 0.25}
BUS = dict(don='taiko', ka='taiko')


def build_accompaniment(seq, melody, chords, starts, final, taps, balloon, flv):
    chord_at = lambda beat: next(c for s, e, c in reversed(chords) if s <= beat + 1e-6)
    hits, bass, stabs, arp = [], [], [], []
    a, z = balloon

    # Intro (8 beats): club 909 four-on-the-floor build + walking G major intro bass (G -> A -> B -> D -> G!)
    intro_bass = ['G', 'G', 'A', 'B', 'C', 'B', 'D', 'D']
    for i in range(INTRO):
        rise = (i + 1) / INTRO
        hits.append((float(i), 'kick', 0.75 + 0.25 * rise))
        hits.append((i + 0.5, 'ohat', 0.45 + 0.50 * rise))
        if i >= 4 and i % 2 == 1:
            hits.append((float(i), 'clap', 0.8))
        bm = bass_midi(intro_bass[i])
        bass.append((float(i), 0.46, bm))
        bass.append((i + 0.5, 0.46, bm + 12))
    hits += [(INTRO - 1 + i / 8, 'snare', 0.45 + 0.55 * i / 8) for i in range(8)]
    hits.append((float(INTRO - 2), 'swell', 2.0))

    # Main carols: each carol uses its own walking bass notes & distinct Eurodance bass groove!
    for bar_idx, cid, b0, dur, st, bnotes, groove in seq:
        if st in ('roll', 'end'):
            continue
        steps = int(round(dur * 4))
        for kind, pat in PAT_CLUB.get(st, {}).items():
            for i in range(steps):
                c = pat[i % len(pat)]
                if c != '.':
                    hits.append((b0 + i / 4, kind, 1.0 if c == 'x' else 0.55))
        if abs(b0 - starts[cid]) < 1e-6:
            hits.append((b0, 'crash', 0.85))
        if st == 'drop':
            hits.append((b0, 'swell', dur))

        # Walking / melodic bassline per beat, with a distinct groove per carol
        nbeats = int(round(dur))
        if st == 'break':
            # Long sustained walking bass notes during Les dotze chimes breakdown
            bm = bass_midi(bnotes[0])
            bass.append((b0, dur - 0.1, bm))
        elif st == 'drop':
            bm = bass_midi(bnotes[0])
            bass.append((b0, 0.85, bm))
        else:
            for bi in range(nbeats):
                bn = bnotes[min(bi, len(bnotes) - 1)]
                bm = bass_midi(bn)
                bt = b0 + bi
                if groove == 'offbeat':
                    # Fum, fum, fum & Allà dalt: punchy off-beat techno bass (drops into the pocket between kicks!)
                    bass.append((bt + 0.5, 0.46, bm))
                    bass.append((bt + 0.5, 0.46, bm + 12))
                elif groove == 'walking':
                    # Les dotze: smooth 8th-note walking bass (low on beat, high octave echo on &, clean phrasing)
                    bass.append((bt, 0.46, bm))
                    bass.append((bt + 0.5, 0.42, bm + 12))
                elif groove == 'bounce':
                    # A Betlem: lighter playful bounce (root on beat 1, fifth/octave on &)
                    bass.append((bt, 0.46, bm))
                    if st == 'A2' or bi == 1:
                        bass.append((bt + 0.5, 0.42, bm + 12))
                else:
                    # El dimoni: classic Eurodance octave pump on every beat
                    bass.append((bt, 0.46, bm))
                    bass.append((bt + 0.5, 0.46, bm + 12))

        if st in flv['stab_styles']:
            for step in range(2, steps, 4):
                stabs.append((b0 + step / 4, chord_at(b0 + step / 4)))

        if st in flv['arp_styles']:
            for i in range(steps):
                b = b0 + i / 4
                tones = CH[chord_at(b)][:3]
                k = [0, 1, 2, 1, 2, 0, 1, 2][(bar_idx * 8 + i) % 8]
                pitch = 60 + tones[k % len(tones)] + (12 if k == 2 else 0)
                if not any(ms < b + 0.25 - 1e-6 and ms + md > b + 1e-6 and (pitch - mm) % 12 in (1, 11)
                           for ms, md, mm, _ in melody):
                    arp.append((b, pitch))

    for t in taps:
        if t['level'] <= 1 and t['beat'] >= INTRO - 1e-6:
            hits.append((t['beat'], t['side'], 0.65 if t['side'] == 'don' else 0.45))

    roll_len = z - a
    hits += [(a + i / 8, 'snare', (0.35 + 0.65 * i / (roll_len * 8)) * 0.9) for i in range(int(roll_len * 8))]
    hits += [(a + i / 4, 'kick', 0.5 + 0.5 * i / (roll_len * 4)) for i in range(int(roll_len * 4))]
    hits.append((a, 'swell', roll_len))
    for x in (z, float(final)):
        for k in ('crash', 'don', 'kick', 'clap'):
            hits.append((x, k, 1.0))
        stabs.append((x, 'D'))
    bass.append((z, 1.0, bass_midi('D')))
    bass.append((float(final), 2.0, bass_midi('D')))
    return hits, bass, stabs, arp


def render(melody, chords, hits, bass, stabs, arp, seq, sec, final, flv):
    N = int((sec(final + 2) + 2.0) * SR)
    stem = {k: np.zeros((N, 2)) for k in ('lead', 'pad', 'stab', 'arp', 'bass', 'drums', 'taiko')}
    span = lambda b, d: sec(b + d) - sec(b)
    voices_cfg = ((0, 0, 1.0), (7, -0.40, 0.35), (-7, 0.40, 0.35), (14, -0.75, 0.22), (-14, 0.75, 0.22))

    for s, d, m, _ in melody:
        dur = max(0.05, span(s, d) - 0.014)
        total = dur + 0.08
        for det, pan, g in voices_cfg:
            w = supersaw_lead(hz(m), total, det)
            if abs(s - final) < 1e-6:
                t = np.arange(len(w)) / SR
                w = w * np.clip(1 - t / total, 0, 1) ** 1.5
            put(stem['lead'], sec(s), w * g, pan)

    merged_ch = []
    for s, e, c in chords:
        if merged_ch and merged_ch[-1][2] == c and abs(merged_ch[-1][1] - s) < 1e-6:
            merged_ch[-1] = (merged_ch[-1][0], e, c)
        else:
            merged_ch.append((s, e, c))
    for s, e, c in merged_ch:
        dur = span(s, e - s)
        for m in voicing(c, 50):
            for det, pan in ((-10, -0.8), (10, 0.8)):
                w, t = additive(hz(m), dur + 0.2, 2.0, 1.0, det, fmax=2800)
                put(stem['pad'], sec(s), w * adsr(t, dur + 0.2, 0.14, 0.2), pan)

    for s, c in stabs:
        for m in voicing(c, 55)[:3]:
            for det, pan in ((-7, -0.45), (7, 0.45)):
                put(stem['stab'], sec(s), rave_stab(hz(m), 0.20, det), pan)

    for i, (s, m) in enumerate(arp):
        dur = span(s, 0.25)
        w, t = additive(hz(m), dur, 1.45, 9.5, fmax=4000)
        put(stem['arp'], sec(s), note_gate(w * np.exp(-t / 0.055), dur) * 0.55, -0.6 if i % 2 else 0.6)

    for s, d, m in bass:
        dur = max(0.04, span(s, d) - 0.010)
        put(stem['bass'], sec(s), clean_techno_bass(hz(m), dur + 0.025))

    kicks = []
    for b, kind, v in hits:
        if kind == 'swell':
            put(stem['drums'], sec(b), swell(v, span(b, v) / v) * 1.15)
            continue
        x = drum_909(kind, v, flv['kick_drive'])
        if kind == 'kick': kicks.append(b)
        put(stem[BUS.get(kind, 'drums')], sec(b), x, PAN.get(kind, 0))

    duck = np.ones(N)
    depth = flv['duck']
    for b in kicks:
        i = int(sec(b) * SR)
        n = min(int(0.22 * SR), N - i)
        duck[i:i + n] = np.minimum(duck[i:i + n], 1 - depth * np.exp(-np.arange(n) / SR / 0.075))
    for k in ('pad', 'stab', 'bass', 'arp'):
        stem[k] *= duck[:, None]

    dry = sum(stem[k] * g for k, g in flv['gain'].items())
    send = stem['lead'] * 0.24 + stem['pad'] * 0.05 + stem['stab'] * 0.08 + stem['arp'] * 0.08 + stem['drums'] * 0.06
    mix = master(dry, send, reverb_ir(), N) * (10 ** (-1.2 / 20))

    fade = int(1.3 * SR)
    tail = int((sec(final + 2) + 0.35) * SR)
    mix[tail:tail + fade] *= np.linspace(1, 0, fade)[:, None][:len(mix) - tail]
    mix[tail + fade:] = 0
    return mix


def mp3(mix, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    wav = path.with_suffix('.wav')
    sf.write(wav, mix, SR, subtype='PCM_24')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(wav), '-codec:a', 'libmp3lame', '-b:a', '192k', str(path)], check=True)
    wav.unlink()


def build(order, flv):
    seq, melody, chords, starts, final = unfold(order)
    ST = tempo_grid(starts, final, order, flv['bpms'], flv['end_bpm'])
    sec = lambda b: float(np.interp(b * SUB, np.arange(len(ST)), ST))
    chord_at = lambda beat: next(c for s, e, c in reversed(chords) if s <= beat + 1e-6)
    clashes = [(cid, s, m, chord_at(s)) for s, d, m, cid in melody
               if abs(s - round(s)) < 1e-6 and d >= 0.5 and any((m - c) % 12 == 1 for c in CH[chord_at(s)])]
    assert not clashes, f'Harmonic clashes on strong beats: {clashes[:8]}'
    balloon = (starts['coda'], float(final - 1))
    taps, notes = build_chart(seq, melody, starts, final, order, sec, balloon)
    guide = taiko_guide(seq, melody, starts, final, order, balloon)
    hits, bass, stabs, arp = build_accompaniment(seq, melody, chords, starts, final, guide, balloon, flv)
    # Also verify no bass note clashes a semitone with any melody note sounding on the same beat
    bass_clashes = []
    for bs, bd, bm in bass:
        for ms, md, mm, cid in melody:
            if ms < bs + bd - 1e-6 and ms + md > bs + 1e-6 and md >= 0.5 and (mm - bm) % 12 in (1, 11):
                bass_clashes.append((cid, round(bs, 2), bm, mm))
    assert not bass_clashes, f'Bass-melody semitone clashes: {bass_clashes[:8]}'
    return dict(seq=seq, melody=melody, chords=chords, starts=starts, final=final, ST=ST, sec=sec,
                taps=taps, notes=notes, balloon=balloon, hits=hits, bass=bass, stabs=stabs, arp=arp)


def song_json(s, order, flv, audio_sha):
    sec = s['sec']
    r4 = lambda x: round(x, 4)
    mid_b = s['starts']['fum']
    finale = s['starts']['muntanya'] + 16  # beat 166: Dm modulation in Allà dalt (21 beats to final hit)
    duration = sec(s['final'] + 2) + 2.0
    beats = [r4(sec(b)) for b in range(s['final'] + 5)]
    arrangement = [
        [0, 'intro'],
        [int(s['starts']['betlem']), 'A'],
        [int(s['starts']['dimoni']), 'B'],
        [int(s['starts']['fum']), 'C'],
        [int(s['starts']['dotze']), 'break', 0],
        [int(s['starts']['dotze']) + 8, 'D', 2],
        [int(s['starts']['muntanya']), 'E'],
    ]
    return {
        'song': SONG_ID, 'revision': REVISION,
        'stage': 'nadal',
        'bpm': flv['bpms'][order[0]],
        'duration': r4(duration),
        'end': r4(sec(s['final'])),
        'tail': float(np.floor(duration * 10) / 10),
        'finale': r4(sec(finale)),
        'arrangement': arrangement,
        'sections': [[0, 'A'], [r4(sec(mid_b)), 'B'], [r4(sec(finale)), 'B']],
        'beats': beats,
        'balloons': [[int(s['balloon'][0]), int(s['balloon'][1])]],
        'easyHolds': False,
        'notes': s['notes'],
        'audio': f'music/{MP3}?v={audio_sha[:12]}',
    }


def main():
    sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    out = ROOT / 'public/music' / MP3
    s = build(ORDER, FLAVOR)
    if '--json-only' not in sys.argv:
        mix = render(s['melody'], s['chords'], s['hits'], s['bass'], s['stabs'], s['arp'], s['seq'], s['sec'], s['final'], FLAVOR)
        mp3(mix, PREVIEW / 'mix-eurodance-v2.mp3')
        mp3(mix, out)
        json.dump({
            'name': FLAVOR['name'],
            'phrases': [[p, CAROLS[p]['label'], round(s['sec'](s['starts'][p]), 3)] for p in ORDER],
            'end': round(s['sec'](s['final']), 3),
            'duration': round(s['sec'](s['final'] + 2) + 2, 3),
        }, open(PREVIEW / 'mix-eurodance-v2.json', 'w'))
    sec, r4 = s['sec'], (lambda x: round(x, 4))
    timing = {
        'flavor': 'eurodance-v2', 'order': ORDER, 'introBeats': INTRO,
        'tempo': {'knots': [[s['starts'][p], FLAVOR['bpms'][p]] for p in ORDER] + [[s['final'], FLAVOR['end_bpm']]], 'linear': True},
        'phrases': [{'id': p, 'label': CAROLS[p]['label'], 'beat': s['starts'][p], 'time': r4(sec(s['starts'][p]))} for p in ORDER],
        'melody': [[b, d, m, cid, r4(sec(b)), r4(sec(b + d))] for b, d, m, cid in s['melody']],
        'finalBeat': s['final'],
    }
    song = song_json(s, ORDER, FLAVOR, sha(out) if out.exists() else '0' * 64)
    (ROOT / 'src/song-medley-nadalenc.json').write_text(json.dumps(song, separators=(',', ':')) + '\n')
    bs = [m for _, _, m in s['bass']]
    print(f'eurodance-v2: first {sec(INTRO):.2f}s, end {song["end"]}s, dur {song["duration"]}s, '
          f'bass MIDI {min(bs)}-{max(bs)} ({len(set(bs))} unique notes)')


if __name__ == '__main__':
    main()
