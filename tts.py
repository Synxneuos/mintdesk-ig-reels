"""English voiceover with Kokoro (open-source, Apache-2.0, runs on CPU, free).
Writes out/vo.wav and out/timing.json (beat start/end + word times)."""
import json, os, sys, re
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

MODEL = os.environ.get("KOKORO_DIR", "models")
import datetime
VOICES = ["af_heart", "am_michael", "af_bella", "bm_george", "af_nicole", "am_fenrir"]
VOICE = os.environ.get("VOICE") or VOICES[datetime.date.today().toordinal() % len(VOICES)]
SPEED = float(os.environ.get("VOICE_SPEED", "1.08"))
LEAD, GAP, TAIL = 0.35, 0.28, 1.4


def main(script="out/script.json"):
    s = json.load(open(script))
    k = Kokoro(f"{MODEL}/kokoro-v1.0.onnx", f"{MODEL}/voices-v1.0.bin")
    parts, t, beats, sr = [], LEAD, [], 24000
    parts.append(np.zeros(int(LEAD * sr), np.float32))
    for b in s["beats"]:
        audio, sr = k.create(b["say"], voice=VOICE, speed=SPEED, lang="en-gb" if VOICE.startswith("b") else "en-us")
        audio = trim(audio, sr)
        dur = len(audio) / sr
        words = re.findall(r"\S+", b["say"])
        w = [max(len(re.sub(r"[^\w$%]", "", x)), 2) + (3 if re.search(r"[.,?!]$", x) else 0) for x in words]
        tot, acc, wt = sum(w), 0, []
        for x, n in zip(words, w):
            wt.append([x, round(t + dur * acc / tot, 3), round(t + dur * (acc + n) / tot, 3)])
            acc += n
        beats.append({"start": round(t, 3), "end": round(t + dur, 3), "words": wt})
        parts += [audio.astype(np.float32), np.zeros(int(GAP * sr), np.float32)]
        t += dur + GAP
    parts.append(np.zeros(int(TAIL * sr), np.float32))
    vo = np.concatenate(parts)
    sf.write("out/vo.wav", vo, sr)
    # beats run until the next one starts; the last one holds through the tail
    for i, b in enumerate(beats):
        b["until"] = beats[i + 1]["start"] if i + 1 < len(beats) else round(len(vo) / sr, 3)
    json.dump({"duration": round(len(vo) / sr, 3), "beats": beats}, open("out/timing.json", "w"), indent=1)
    print("vo:", round(len(vo) / sr, 2), "s")


def trim(a, sr, th=0.01):
    idx = np.where(np.abs(a) > th)[0]
    if not len(idx):
        return a
    return a[max(idx[0] - int(0.03 * sr), 0): idx[-1] + int(0.08 * sr)]


if __name__ == "__main__":
    main(*(sys.argv[1:2]))
