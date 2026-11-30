"""Rebuild the runtime WAVs in three/sound from the field recordings listed in SOURCES.md.

Usage: python tools/build_foley.py <folder>
<folder> holds the Freesound previews saved as <sound id>.mp3 plus scribble.ogg.
Authoring only: needs numpy and imageio-ffmpeg. The game itself needs neither.
"""
from pathlib import Path
import subprocess, sys, wave
import numpy as np
import imageio_ffmpeg

RATE = 44100
SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[1] / 'three/sound'
OUT.mkdir(exist_ok=True)
_cache = {}


def source(name):
    if name not in _cache:
        raw = subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-i', str(SRC / name),
                                       '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'])
        _cache[name] = np.frombuffer(raw, dtype='<f4').astype(float)
    return _cache[name]


def fade(x, head=.004, tail=.03):
    x = x.copy()
    a, b = min(len(x) // 2, int(RATE * head)), min(len(x) // 2, int(RATE * tail))
    x[:a] *= np.linspace(0, 1, a)
    x[len(x) - b:] *= np.linspace(1, 0, b) ** 2
    return x


def save(name, x, peak=.8):
    x = x - x.mean()
    x = x * peak / max(1e-6, np.abs(x).max())
    with wave.open(str(OUT / (name + '.wav')), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


def cut(name, src, start, length, tail=.03, head=.004):
    x = source(src)
    save(name, fade(x[int(start * RATE):int((start + length) * RATE)], head, tail))


def hit(name, src, lo, hi, length, tail=.05, pre=.006):
    """Cut one contact: start just before the loudest onset found between lo and hi seconds."""
    x = source(src)
    seg = np.abs(x[int(lo * RATE):int(hi * RATE)])
    c = np.concatenate([[0.], np.cumsum(seg)])
    env = np.pad((c[64:] - c[:-64]) / 64, (32, 31), mode='edge')
    first = int(np.argmax(env > env.max() * .22))
    start = lo + first / RATE - pre
    cut(name, src, max(0, start), length, tail)
    return start


def loop(name, src, start, length, cross=.6, level=.09, flatten=.7):
    """Seamless loop: the tail is blended under the head with an equal-power crossfade."""
    x = source(src)
    n, c = int(length * RATE), int(cross * RATE)
    seg = x[int(start * RATE):int(start * RATE) + n + c].copy()
    k = np.linspace(0, np.pi / 2, c)
    body = seg[:n].copy()
    body[:c] = seg[:c] * np.sin(k) + seg[n:n + c] * np.cos(k)
    body -= body.mean()
    # Even out slow swells so the loop does not audibly "breathe" each time it repeats.
    w = int(.35 * RATE)
    ring = np.concatenate([body[-w:], body, body[:w]])
    c = np.concatenate([[0.], np.cumsum(ring ** 2)])
    mean = (c[w:] - c[:-w]) / w                     # moving mean, O(n)
    env = np.sqrt(np.maximum(np.pad(mean, (w // 2, w - w // 2 - 1), mode='edge'), 1e-12))[w:-w]
    body = body / np.maximum(env, env.mean() * .25) ** flatten
    body *= level / max(1e-6, np.sqrt(np.mean(body ** 2)))
    save(name, np.tanh(body * 2.2) / 2.2, peak=min(.9, np.abs(body).max()))


# --- kitchen ---------------------------------------------------------------
loop('fry_loop', '709951.mp3', 10.4, 7.6)                       # steady sizzle after the egg has settled
hit('egg_in', '709951.mp3', 4.3, 5.0, 3.3, tail=1.5)            # egg white meets hot oil, then settles
hit('flip_sizzle', '709951.mp3', 4.3, 5.0, 1.25, tail=.75)
hit('ignite', '525273.mp3', 0.93, 1.05, .78, tail=.12, pre=.01)  # knob click, spark, burner catches
hit('knob', '525273.mp3', 1.55, 1.66, .13, tail=.05)
hit('crack', '336613.mp3', .93, 1.02, .13, tail=.04)             # shell tapped on the rim
hit('shell', '336613.mp3', 1.19, 1.27, .22, tail=.08)            # shell pulled apart
hit('scrape1', '546452.mp3', 1.10, 1.30, .30, tail=.10)
hit('scrape2', '546452.mp3', 2.70, 2.90, .30, tail=.10)
hit('scrape3', '546452.mp3', 7.40, 7.60, .24, tail=.10)
hit('metal', '546452.mp3', 4.88, 5.02, .22, tail=.08)            # spatula tap on the pan
hit('plate', '382643.mp3', 4.00, 4.20, .40, tail=.18)
# --- handling --------------------------------------------------------------
hit('put', '481870.mp3', 4.0, 4.2, .30, tail=.12)
hit('take', '481870.mp3', 8.0, 8.2, .22, tail=.10)
hit('chair', '475493.mp3', 8.0, 8.1, .62, tail=.25)
hit('chair_up', '475493.mp3', 12.75, 12.86, .45, tail=.2)
hit('paper', '320153.mp3', .95, 1.05, .55, tail=.2)
cut('page', '119126.mp3', .28, .55, tail=.15, head=.03)
cut('write', 'scribble.ogg', .026, .66)
cut('bite', '575856.mp3', 5.43, .19)
cut('chew', '575856.mp3', 2.36, .57)
cut('open', '403527.mp3', .33, .46)
cut('close', '403527.mp3', 3.47, .40)
cut('button', '567149.mp3', .053, .13)
# Four separate footfalls from one walk, so consecutive steps never repeat exactly.
walk = source('505832.mp3')
w20 = int(.02 * RATE)
_c = np.concatenate([[0.], np.cumsum(np.abs(walk))])
env = np.pad((_c[w20:] - _c[:-w20]) / w20, (w20 // 2, w20 - w20 // 2 - 1), mode='edge')
peaks = []
hop = int(.02 * RATE)
coarse = env[::hop]
for k in np.argsort(coarse)[::-1]:
    i = int(k) * hop
    if RATE < i < len(walk) - RATE and all(abs(i - p) > .32 * RATE for p in peaks):
        peaks.append(i)
    if len(peaks) == 4:
        break
for j, pk in enumerate(sorted(peaks)):
    start = pk - int(.045 * RATE)
    save('step%d' % (j + 1), fade(walk[start:start + int(.24 * RATE)], .01, .09))
# --- rest: bedroom, bathroom, front door -------------------------------------
loop('snore', '757240.mp3', 2.4, 8.4, cross=.8, level=.08, flatten=.25)   # two slow breaths in, out
loop('shower', '802544.mp3', 1.0, 6.0, cross=.6, level=.11, flatten=.8)
hit('curtain', '272034.mp3', .36, .50, .70, tail=.25)
hit('yawn', '151240.mp3', .36, .48, 1.30, tail=.4, pre=.02)
hit('door', '324509.mp3', 2.20, 2.40, 1.30, tail=.4)
hit('lock', '737284.mp3', .36, .44, .40, tail=.12)
cut('keys', '827504.mp3', .55, 1.05, tail=.3, head=.02)
# --- television ------------------------------------------------------------
cut('tv_on', '869535.mp3', 0, .5, tail=.2)
loop('tv_hum', '869535.mp3', 1.1, 2.0, cross=.4, level=.05, flatten=1.)
cut('tv_off', '648174.mp3', .02, .3, tail=.08)


# --- synthesized on purpose: what the cartridge console itself would generate ---
def tone(freq, n, duty=.25):
    t = np.arange(n) / RATE
    return np.where((t * freq) % 1 < duty, 1., -1.)


beat = 60 / 150 / 2
lead = [[72, 76, 79, 76, 84, 79, 76, 79], [69, 72, 76, 72, 81, 76, 72, 76], [65, 69, 72, 69, 77, 72, 69, 72], [67, 71, 74, 71, 79, 74, 71, 74],
        [76, 0, 79, 76, 72, 0, 74, 76], [72, 0, 76, 72, 69, 0, 71, 72], [69, 0, 72, 77, 76, 0, 72, 69], [74, 0, 79, 74, 71, 0, 74, 79]]
bass = [48, 45, 41, 43] * 2
n = int(beat * RATE)
song = np.zeros(n * 64)
rng = np.random.default_rng(1998)
for bar in range(8):
    for step in range(8):
        at = (bar * 8 + step) * n
        decay = np.floor(np.linspace(1, .25, n) * 8) / 8          # stepped volume, like a 4-bit envelope
        if lead[bar][step]:
            song[at:at + n] += .30 * tone(440 * 2 ** ((lead[bar][step] - 69) / 12), n) * decay
        if step % 2 == 0:
            f = 440 * 2 ** ((bass[bar] - 69) / 12)
            tri = 2 * np.abs(2 * ((np.arange(n) / RATE * f) % 1) - 1) - 1
            song[at:at + n] += .34 * np.round(tri * 7) / 7
        else:
            m = n // 5
            song[at:at + m] += .10 * np.sign(rng.normal(size=m)) * np.linspace(1, 0, m)
save('game_loop', song, peak=.5)


def mallet(freqs, gap=.11, length=.5):
    out = np.zeros(int((gap * (len(freqs) - 1) + length) * RATE))
    for j, f in enumerate(freqs):
        t = np.arange(int(length * RATE)) / RATE
        note = np.sin(2 * np.pi * f * t) * np.exp(-9 * t) + .3 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-26 * t)
        note[:int(.004 * RATE)] *= np.linspace(0, 1, int(.004 * RATE))
        at = int(j * gap * RATE)
        out[at:at + len(note)] += note
    return out


save('ui_gain', mallet([784, 1047]), peak=.5)
save('ui_caught', mallet([330, 262], gap=.15), peak=.6)
save('ui_wrong', mallet([196], length=.4), peak=.55)
save('ui_finish', mallet([523, 659, 784, 1047], gap=.13, length=.7), peak=.55)
print('wrote', len(list(OUT.glob('*.wav'))), 'wav files to', OUT)
