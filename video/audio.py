# The sound of the Dawra video: the site's own sounds at the moments they played, taps, and a soft darbuka beat.
# Everything is synthesised here: no recordings, no music by anyone else.
import json, math
import numpy as np
from scipy.signal import lfilter
from scipy.io import wavfile

SR = 48000
L = json.load(open('log.json'))
t0 = L['t0']; F = L['frames']
END = 105  # end card frames
dur = (len(F) + END) / 30
N = int(dur * SR) + SR
sfx = np.zeros(N); beat = np.zeros(N)
rng = np.random.default_rng(7)

def env(n, attack, gain):
    # WebAudio: exponential up to gain in `attack`, then exponential down to 0.0001 at the end.
    t = np.arange(n) / SR; a = max(attack, 1e-4); T = n / SR
    up = 0.0001 * (gain / 0.0001) ** np.clip(t / a, 0, 1)
    down = gain * (0.0001 / gain) ** np.clip((t - a) / max(T - a, 1e-4), 0, 1)
    return np.where(t < a, up, down)

def biquad(x, kind, f, q):
    w = 2 * math.pi * min(f, SR * 0.45) / SR; al = math.sin(w) / (2 * q); c = math.cos(w)
    if kind == 'bandpass': b, a = [al, 0, -al], [1 + al, -2 * c, 1 - al]
    elif kind == 'highpass': b, a = [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]
    else: b, a = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x)

def put(buf, at, x):
    i = int(at * SR)
    if i < 0: x, i = x[-i:], 0
    j = min(N, i + len(x)); buf[i:j] += x[: j - i]

def tone(f0, f1, time, gain, kind='sine'):
    n = int(time * SR); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / time); ph = 2 * math.pi * np.cumsum(f) / SR
    w = np.sin(ph) if kind == 'sine' else 2 / math.pi * np.arcsin(np.sin(ph))
    return w * env(n, 0.006, gain)

def noise(time, gain, pitch, q=0.8, kind='bandpass'):
    n = int(time * SR)
    x = biquad(rng.uniform(-1, 1, n + 2000), kind, pitch, q)[2000:]
    return x * env(n, min(0.02, time / 4), gain)

def when(t): return (t - t0) / 1000 - 1 / 30

# The site's sounds, as logged.
fries = []
for s in L['sounds']:
    k, t = s[0], when(s[1])
    if k == 'tone': f0, f1, time, gain, kind, delay = s[2:8]; put(sfx, t + delay, tone(f0, f1, time, gain, kind))
    elif k == 'noise': time, gain, pitch, q, delay, kind = s[2:8]; put(sfx, t + delay, noise(time, gain, pitch, q, kind))
    elif k == 'swish':
        time, gain = s[2], s[3]; n = int(time * SR); tt = np.arange(n) / SR
        x = rng.uniform(-1, 1, n + 2000); y = np.zeros(n)
        for i in range(0, n, 480):
            f = 1400 * (380 / 1400) ** (tt[i] / time); seg = biquad(x[i:i + 2480], 'lowpass', f, 0.3)[2000:]; y[i:i + len(seg)] = seg[: n - i]
        put(sfx, t, y * np.interp(tt, [0, time * 0.35, time], [0, gain, 0]))
    elif k == 'fry': fries.append([t, s[2]])
    elif k == 'hush' and fries: fries[-1].append(t)
for fr in fries:
    t, time = fr[0], fr[1]; stop = fr[2] if len(fr) > 2 and fr[2] > t else t + time
    n = int(time * SR); tt = np.arange(n) / SR
    g = np.interp(tt, [0, 0.06, time * 0.7, time], [0.0001, 0.075, 0.03, 0.0001])
    x = biquad(rng.uniform(-1, 1, n + 2000), 'highpass', 3600, 0.7)[2000:] * g
    x[int((stop - t) * SR):] *= 0
    put(sfx, t, x)

# Taps: a soft click when the finger touches.
was = False
for fr in F:
    down = bool(fr['dot'] and fr['dot']['down'])
    if False and down and not was: put(sfx, fr['f'] / 30, tone(2200, 1100, 0.03, 0.05)); put(sfx, fr['f'] / 30, noise(0.02, 0.03, 3000, 1.2))
    was = down

# Darbuka, maqsum rhythm: dum tek . tek dum . tek . (eighths), 96 beats a minute.
def mixed(*xs):
    out = np.zeros(max(len(x) for x in xs))
    for x in xs: out[:len(x)] += x
    return out
def dum(g=1.0):
    return mixed(tone(110, 52, 0.42, 0.55 * g), noise(0.06, 0.18 * g, 180, 0.7, 'lowpass'))
def tek(g=1.0):
    return mixed(noise(0.07, 0.32 * g, 3400, 1.1), tone(820, 700, 0.05, 0.08 * g))
def ka(g=1.0):
    return noise(0.05, 0.18 * g, 4200, 1.4)
def riq(g=1.0):
    return noise(0.09, 0.07 * g, 7500, 2.5)
bpm = 96; eighth = 60 / bpm / 2
pattern = ['D', 'T', '-', 'T', 'D', '-', 'T', '-']
start, stop = 0.25, dur - 0.6
i = 0
while start + i * eighth < stop:
    t = start + i * eighth; p = pattern[i % 8]; bar = i // 8
    swing = 0.012 if i % 2 else 0
    if p == 'D': put(beat, t, dum(1.0 if i % 8 == 0 else 0.8))
    elif p == 'T': put(beat, t + swing, tek(0.9 if bar % 2 else 0.75))
    elif bar % 2 == 1 and i % 8 == 5: put(beat, t + swing, ka(0.7))
    put(beat, t + swing, riq(0.9 if i % 2 else 0.5))
    i += 1
# The end card lands on a last dum.
card = len(F) / 30
put(beat, card + 0.45, dum(1.3))

# Mix: the beat sits low and steps back while the site makes a sound.
def smooth(x, s):
    k = int(s * SR); return np.convolve(np.abs(x), np.ones(k) / k, mode='same')
duck = 1 - 0.55 * np.clip(smooth(sfx, 0.08) / (np.percentile(smooth(sfx, 0.08), 99.5) + 1e-9), 0, 1)
fade = np.clip(np.arange(N) / SR / 0.6, 0, 1) * np.clip((dur - np.arange(N) / SR) / 1.8, 0, 1)
sfx_n = sfx / (np.max(np.abs(sfx)) + 1e-9)
beat_n = beat / (np.max(np.abs(beat)) + 1e-9)
# Rayen chose the site's own sounds only: no beat, no tap clicks.
mix = 0.9 * sfx_n

mix = mix[: int(dur * SR)]
st = np.stack([mix, mix], 1)
wavfile.write('dawra.wav', SR, (st * 0.89 * 32767).astype(np.int16))
print('seconds', round(dur, 2), 'site sounds', len(L['sounds']), 'fries', len(fries))
