"""Silent video + voiceover + music bed -> out/reel.mp4 (IG Reels spec: H.264, AAC 48k, 1080x1920, 30fps)."""
import json, subprocess, os, sys
d = json.load(open("out/timing.json"))["duration"]
subprocess.run([sys.executable, "music.py", str(d)], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "out/silent.mp4", "-i", "out/vo.wav", "-i", "out/music.wav",
  "-filter_complex", "[2:a]volume=0.16[m];[1:a]aresample=48000,volume=1.0[v];[v][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
  "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart",
  "out/reel.tmp.mp4"], check=True)
os.replace("out/reel.tmp.mp4", "out/reel.mp4"); print("wrote out/reel.mp4")
