# Mintdesk Reels

Fully automatic Instagram Reels for Mintdesk. Every day at 14:41 UTC a GitHub Action:

1. pulls live public numbers from mintdesk.world (desk prices, reserve, payouts, markets),
2. writes a short script from one of 6 formats (rotates daily, so no two days look the same),
3. makes an English voiceover with Kokoro (free, open source, runs on the GitHub runner),
4. renders a 1080x1920 reel with word-by-word captions and a music bed made from scratch,
5. posts it to Instagram through the official Instagram API.

Cost: 0. No paid service, no paid API. Every number in a reel comes from the live site.

## One-time setup

1. This repo must be **public** (Instagram has to download the video from a public URL; the
   reel is attached to a GitHub release and old ones are deleted after 14). No secrets live in code.
2. Mintdesk Instagram must be a **Professional** account (Business or Creator).
3. In developers.facebook.com create an app → add **Instagram** → "API setup with Instagram login" →
   add the Mintdesk Instagram account → generate a token (needs `instagram_business_basic` +
   `instagram_business_content_publish`). Copy the token and the Instagram user ID.
4. Repo → Settings → Secrets and variables → Actions → add:
   - `IG_USER_ID`
   - `IG_ACCESS_TOKEN`
   - `GH_PAT` (optional, fine-grained token with "Secrets: write" on this repo; lets the workflow
     refresh the 60-day Instagram token every Sunday by itself)
5. Actions tab → daily-reel → Run workflow with **dry_run** ticked to test. Then run once without it.

## Run locally

```
pip install -r requirements.txt && npm i --no-save playwright && npx playwright install chromium
mkdir -p models  # put kokoro-v1.0.onnx and voices-v1.0.bin here (see workflow)
python fetch.py && python script.py 0 && python tts.py && node render.cjs && python mux.py
```
`node render.cjs --stills 1,5,9` makes a contact sheet to check frames fast.

## Files
- `fetch.py` live data → `out/data.json`
- `script.py` formats (hooks + beats + caption). Add a new format = add a function to `FORMATS`.
- `tts.py` Kokoro voiceover, voice rotates daily
- `engine/` the drawing engine (canvas), fonts (OFL), logo
- `render.cjs` frames → video; `music.py` + `mux.py` sound; `post.py` Instagram publish

Rules baked in: no income promises, no "guaranteed", risk line in every caption.
Fonts: Inter and JetBrains Mono, SIL Open Font License.
