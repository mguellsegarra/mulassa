"""Pixel Fire's music files (owner, 8 Dec 2026): the chosen renders into src/jocs/games/pixel-fire/ as mp3s with a second
past the loop point (as the other menus' files) and their loop points in music.json. The renders come first, in order:

    for g in F_gen F1b_gen F1b_veus_gen G_gen; do
      uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido python -I tools/music/pixel-fire/$g.py; done
    uv run --python 3.11 --with soundfile python -I tools/music/pixel-fire/build_music.py
"""
import json
import os
import subprocess

import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
RENDERS = os.path.join(HERE, '../../../tmp/audio/pixel-fire')
GAME = os.path.join(HERE, '../../../src/jocs/games/pixel-fire')
# file in the game -> render: the home's whistle lead, then play's three tunes (bell lead behind the bed), one per level
FILES = {'music-menu': 'F1b_xiulet_menu', 'music-joc-1': 'F1b_campaneta_joc', 'music-joc-2': 'G2_caliu_joc', 'music-joc-3': 'G3_espurnes_joc'}

loops = {}
for out, render in FILES.items():
    wav = os.path.join(RENDERS, render + '.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-filter_complex',
                    '[0]asplit[a][b];[b]atrim=0:1[h];[a][h]concat=n=2:v=0:a=1', '-c:a', 'libmp3lame', '-b:a', '112k',
                    os.path.join(GAME, out + '.mp3')], check=True)
    loops[out] = {'start': 0, 'end': round(sf.info(wav).frames / sf.info(wav).samplerate, 4)}
json.dump({'menu': loops['music-menu'], 'joc': [loops[f'music-joc-{k}'] for k in (1, 2, 3)]},
          open(os.path.join(GAME, 'music.json'), 'w'))
print(json.dumps(loops, indent=1))
