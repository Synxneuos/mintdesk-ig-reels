"""Royalty-free music bed made from scratch (no samples): soft synth pad + light pulse.
Different chord loop each day so reels don't sound identical."""
import sys, numpy as np, soundfile as sf, datetime
SR = 44100
PROGS = [[[57,60,64],[53,57,60],[48,52,55],[55,59,62]], [[50,53,57],[46,50,53],[48,52,55],[45,48,52]],
         [[52,55,59],[48,52,55],[43,47,50],[50,54,57]], [[45,48,52],[41,45,48],[43,47,50],[40,43,47]]]
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def main(dur, out="out/music.wav", seed=None):
    dur = float(dur); seed = datetime.date.today().toordinal() if seed is None else int(seed)
    prog = PROGS[seed % len(PROGS)]; bpm = 96; beat = 60 / bpm; bar = beat * 4
    t = np.arange(int(dur * SR)) / SR; y = np.zeros_like(t)
    for i in range(int(dur / bar) + 1):
        ch = prog[i % len(prog)]; s, e = int(i*bar*SR), min(int((i+1)*bar*SR + 0.6*SR), len(t))
        if s >= len(t): break
        tt = t[s:e] - i*bar; env = np.minimum(tt/0.8, 1) * np.exp(-np.maximum(tt - bar, 0) * 6)
        for n in ch + [ch[0] - 12]:
            f = hz(n); v = 0.5 * np.sin(2*np.pi*f*tt) + 0.22 * np.sin(2*np.pi*f*1.003*tt) + 0.1 * np.sin(2*np.pi*2*f*tt)
            y[s:e] += v * env * 0.10
    # soft eighth-note pulse on the root, ducked
    for k in range(int(dur / (beat/2))):
        s = int(k * beat/2 * SR); n = int(0.12*SR); 
        if s + n > len(t): break
        ch = prog[int(k*beat/2 // bar) % len(prog)]; tt = np.arange(n)/SR
        y[s:s+n] += 0.05 * np.sin(2*np.pi*hz(ch[0]+12)*tt) * np.exp(-tt*28)
    fade = np.minimum(1, np.minimum(t / 1.0, (dur - t) / 1.5)); y *= fade
    y /= max(np.abs(y).max(), 1e-6); sf.write(out, np.stack([y, y], 1) * 0.6, SR)
if __name__ == "__main__": main(*sys.argv[1:])
