# Puts the music under the site's own sounds. Run in the film folder: needs dawra.wav (audio.py) and music.wav (the track, 48 kHz stereo).
# Track: "Gimme that Groove!" by Michael Ramir C., Mixkit Stock Music Free License.
import numpy as np
from scipy.io import wavfile
SR = 48000
HOLD = 27 / 30                  # the ticket stays this much longer before the end card
DUR = 1512 / 30 + HOLD + 105 / 30
BAR = 4 * 60 / 112
START = 1.08                    # the first big beat (2.13 s in the song) lands at 1.05 s, when the four mlewis have dropped
CUT = 2.13 + 18 * BAR           # on a downbeat: 16 bars are left out here, so the song really ends with the film
SKIP = 16 * BAR
MUSIC, SITE, DUCK = 0.62, 0.80, 0.42   # music level, site sounds level, how far the music steps back

N = int(DUR * SR)
sfx = wavfile.read('dawra.wav')[1].astype(float) / 32768
sfx = np.pad(sfx, ((0, max(0, N - len(sfx))), (0, 0)))[:N]
m = wavfile.read('music.wav')[1].astype(float) / 32768
# Just before the downbeat, so its attack stays whole; a short cross-fade hides the join.
x = int(0.012 * SR); a = int((CUT - 0.02) * SR); b = int((CUT - 0.02 + SKIP) * SR)
k = np.linspace(0, 1, x)[:, None]
m = np.concatenate([m[int(START * SR):a], m[a:a + x] * np.cos(k * np.pi / 2) + m[b:b + x] * np.sin(k * np.pi / 2), m[b + x:]])
m = np.pad(m, ((0, max(0, N - len(m))), (0, 0)))[:N]

# How loud the site is right now: quick to notice, slow to let go.
step = 240
lev = np.array([np.sqrt((sfx[i:i + 960, 0] ** 2).mean()) for i in range(0, N, step)])
env = np.zeros_like(lev); e = 0
for i, v in enumerate(lev): e = v if v > e else e * 0.982 + v * 0.018; env[i] = e
# Quiet site sounds (taps, harissa, printer) come up, by 11 dB at most; loud ones stay.
lift = 10 ** (np.clip((-24 - 20 * np.log10(env + 1e-6)) * 0.65, 0, 11) / 20)
sfx = sfx * np.interp(np.arange(N), np.arange(len(lift)) * step, lift)[:, None]
need = np.clip((20 * np.log10(env + 1e-6) + 48) / 22, 0, 1)      # nothing under -48 dB, all of it from -26 dB
need = np.convolve(need, np.ones(5) / 5, 'same')
duck = 1 - DUCK * np.interp(np.arange(N), np.arange(len(need)) * step, need)
mix = MUSIC * m * duck[:, None] + SITE * sfx
mix[:int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))[:, None]
mix[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
top = 0.80; over = np.abs(mix) > top                               # round off the few highest peaks
mix[over] = np.sign(mix[over]) * (top + (0.89 - top) * np.tanh((np.abs(mix[over]) - top) / (0.89 - top)))
wavfile.write('mix.wav', SR, (mix * 32767).astype(np.int16))
on = np.interp(np.arange(0, N, SR // 2), np.arange(N), duck)
print('seconds', round(DUR, 2), 'final hit at', round(87.58 - SKIP - START, 2), '| rounded peaks', int(over.any(1).sum()), '| music level by half second:', ' '.join(f'{v:.1f}' for v in on))
