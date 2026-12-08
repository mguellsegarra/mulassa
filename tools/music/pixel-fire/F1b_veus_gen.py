"""F1b «Banyetes llarga» with three other lead voices, each in a menu mix and an in-game («joc») mix.

uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido python -I F1b_veus_gen.py
Same score, bed and circular render as F1b_gen.py; F1 and F1b files are not written here.
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I drops the script's folder
import F1b_gen as B  # noqa: E402
import F_gen as F  # noqa: E402

SR, BPM, NBARS = F.SR, B.BPM, B.NBARS
N = int(round(NBARS * 4 * 60 / BPM * SR))
BED = ('bass', 'stabs', 'pad', 'tabal')
MIXES = {  # lead and answer gain in dB, lead lowpass in Hz, thin the lead in the A sections, loudness target
    'menu': dict(lead_db=0, answer_db=0, lowpass=None, thin=False, lufs=-16.0),
    'joc': dict(lead_db=-9, answer_db=-5, lowpass=1500, thin=True, lufs=-18.0),
}

# the lead is rendered here (a glide needs the note before), so a track may bring its own buffer
_track_buf = F.track_buf
F.track_buf = lambda tr, bpm, nbars: tr['buf'].copy() if 'buf' in tr else _track_buf(tr, bpm, nbars)


def additive(fi, amps):
    """Band-limited sum of partials over an instantaneous frequency curve."""
    ph = 2 * np.pi * np.cumsum(fi) / SR
    return sum(a * np.sin(k * ph) for k, a in amps if k * fi.max() < 15000)


def adsr(t, dur, a, d, s, r):
    return np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d)) * np.clip((dur + r - t) / r, 0, 1)


def xiulet(f, dur, vel, glide):
    """Rounded whistle: near-sine with two soft overtones, a breath of noise on the attack, late vibrato."""
    r = .09
    t = np.arange(int((dur + r) * SR)) / SR
    fi = f * 2 ** (-.8 / 12 * np.exp(-t / .035)) * (1 + .008 * np.sin(2 * np.pi * 5.8 * t) * np.clip((t - .1) / .15, 0, 1))
    y = additive(fi, [(1, 1), (2, .22), (3, .07), (4, .02)])
    chiff = F.noise(len(t), f * .8, min(f * 2.5, 9000)) * np.exp(-t / .03)
    return (y + .5 * chiff) * adsr(t, dur, .018, .12, .85, r) * vel ** 1.5


def campaneta(f, dur, vel, glide):
    """Glassy FM pluck: a bright tine (4x) that dies in 35 ms over a rounder body, short decay."""
    r = .16
    t = np.arange(int((dur + r) * SR)) / SR
    y = 0
    for det in (1, 1.0015):  # two carriers a hair apart, for a little shimmer
        w = 2 * np.pi * f * det * t
        y = y + np.sin(w + 1.1 * np.exp(-t / .2) * np.sin(w) + 1.3 * vel * np.exp(-t / .035) * np.sin(4 * w))
    return y * np.exp(-t / .26) * np.clip(t / .002, 0, 1) * np.clip((dur + r - t) / r, 0, 1) * vel ** 1.5


def vellut(f, dur, vel, glide):
    """Mellow filtered saw, two voices slightly apart, soft attack; slides in from the note before."""
    r = .12
    t = np.arange(int((dur + r) * SR)) / SR
    bend = np.clip(glide, -5, 5) if glide is not None else -.3  # semitones, eased out over ~60 ms
    fi = f * 2 ** (bend / 12 * np.exp(-t / .06))
    fc = 1100 * (.6 + .4 * vel)
    amps = [(k, 1 / k / (1 + (k * f / fc) ** 2)) for k in range(1, 26)]
    y = additive(fi, amps) + additive(fi * 1.003, amps)
    return y * adsr(t, dur, .03, .15, .7, r) * vel ** 1.5


LEADS = {'xiulet': (xiulet, 78), 'campaneta': (campaneta, 4), 'vellut': (vellut, 81)}  # synth, GM program


def lead_buf(ev, synth, lowpass=None):
    """The lead in the circular buffer; each note knows the interval from the one before if they nearly touch."""
    spb, total = 60 / BPM, NBARS * 4
    ev = sorted(ev)
    buf = np.zeros(N)
    for i, (beat, dur, p, vel) in enumerate(ev):
        pb, pd, pp, _ = ev[i - 1]  # i = 0 looks back across the loop point
        glide = pp - p if (beat - pb - pd) % total < .3 else None
        sig = synth(440 * 2 ** ((p - 69) / 12), dur * spb, vel, glide)
        np.add.at(buf, (int(round(beat * spb * SR)) + np.arange(len(sig))) % N, sig)
    if lowpass:  # zero-phase and circular, like the master
        fr = np.fft.rfftfreq(N, 1 / SR)
        buf = np.fft.irfft(np.fft.rfft(buf) / np.sqrt(1 + (fr / lowpass) ** 4), N)
    return buf


def thin(bar):
    """Drop the passing eighths: a note of half a beat or less, off the beat, right after another note."""
    tok, t, out, prev_note = bar.split(), 0.0, [], False
    for name, d in zip(tok[::2], tok[1::2]):
        drop = name != 'r' and float(d) <= .5 and t % 1 == .5 and prev_note
        out += ['r' if drop else name, d]
        prev_note, t = name != 'r', t + float(d)
    return ' '.join(out)


def lead_events(thinned):
    a = B.bars('A', "A'", "A''")
    return F.melody([thin(x) if thinned and b in a else x for b, x in enumerate(B.LEAD)], gate=.75, maxlen=1.1)


def stem(tracks, names):
    """Dry mono sum of some tracks at their mix level (before pan, reverb and master)."""
    out = np.zeros(N)
    for t in tracks:
        if t['name'] in names:
            buf = F.track_buf(t, BPM, NBARS)
            out += buf * t['rms'] / np.sqrt(np.mean(buf ** 2))
    return out


def stem_lufs(x):
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        sf.write(tmp.name, x, SR, subtype='FLOAT')
        return B.lufs(tmp.name)


def db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)))


def build(base_tracks, boing_lufs, lead, mix):
    synth, prog = LEADS[lead]
    m = MIXES[mix]
    out = []
    for t in base_tracks:
        t = dict(t)
        if t['name'] == 'lead':
            t.update(inst=lead, prog=prog, ev=lead_events(False))
            t['buf'] = lead_buf(t['ev'], synth)
            # same K-weighted loudness as F1b's lead, so each voice sits as far in front in the menu mix
            t['rms'] *= 10 ** ((boing_lufs - stem_lufs(stem([t], ['lead']))) / 20)
            if m['thin'] or m['lowpass']:
                t['ev'] = lead_events(m['thin'])
                t['buf'] = lead_buf(t['ev'], synth, m['lowpass'])
            t['rms'] *= 10 ** (m['lead_db'] / 20)
        elif t['name'] == 'answer':
            t['rms'] *= 10 ** (m['answer_db'] / 20)
        out.append(t)
    return out


def write(name, tr, target):
    base = os.path.join(F.OUT, name)
    F.write_midi(base + '.mid', tr, BPM)
    level = .1
    for _ in range(5):  # the soft knee is not linear, so close in on the loudness target
        sf.write(base + '.wav', F.render(tr, BPM, NBARS, B.PRESENCE_DB, level), SR, subtype='PCM_16')
        got = B.lufs(base + '.wav')
        if abs(got - target) < .1:
            break
        level *= 10 ** ((target - got) / 20)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-b:a', '192k', base + '.mp3'], check=True)
    return base


def balance(tr):
    lead, bed = stem(tr, ['lead']), stem(tr, BED)
    return (f'lead vs bed ({"+".join(BED)}), dry stems: {stem_lufs(lead) - stem_lufs(bed):+.1f} LU, '
            f'{db(lead) - db(bed):+.1f} dB RMS; lead notes {len([t for t in tr if t["name"] == "lead"][0]["ev"])}')


if __name__ == '__main__':
    assert thin(B.A1) == 'r .5 d5 .5 f5 .5 r .5 a5 1 r .5 f5 .5', thin(B.A1)  # the hook keeps its off-beat entry
    base_tracks = B.tracks()
    boing_lufs = stem_lufs(stem(base_tracks, ['lead']))
    rep = [f'F1b voices  ({NBARS} bars at {BPM} BPM = {NBARS * 240 / BPM:.3f}s)',
           f'F1b_banyetes_llarga (square lead, for reference)\n  {balance(base_tracks)}']
    for lead in LEADS:
        for mix, m in MIXES.items():
            tr = build(base_tracks, boing_lufs, lead, mix)
            base = write(f'F1b_{lead}_{mix}', tr, m['lufs'])
            rep += [os.path.basename(base)] + ['  ' + s for s in F.check(base + '.mp3', base + '.wav')]
            rep.append(f'  loudness: wav {B.lufs(base + ".wav"):.1f} LUFS, mp3 {B.lufs(base + ".mp3"):.1f} LUFS (target {m["lufs"]})')
            rep.append('  ' + balance(tr))
    print('\n'.join(rep))
    open(os.path.join(F.OUT, 'F1b_veus_checks.txt'), 'w').write('\n'.join(rep) + '\n')
