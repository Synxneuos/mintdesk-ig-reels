"""Post out/story_*.jpg as Instagram Stories (Graph API, media_type=STORIES).
Env: IG_ACCESS_TOKEN, BASE_URL (public URL of the folder holding the jpgs, e.g. a release download URL). Never prints the token."""
import os, sys, time, glob
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from post import call, resolve_uid

ORDER = ["start", "payouts", "cups"]


def main():
    if not os.environ.get("IG_ACCESS_TOKEN"):
        print("IG_ACCESS_TOKEN not set: stories rendered, not posted."); return
    uid = resolve_uid()
    files = [k for k in ORDER if os.path.exists(f"out/story_{k}.jpg")]
    for k in files:
        url = f"{os.environ['BASE_URL']}/story_{k}.jpg"
        c = call("POST", f"{uid}/media", {"media_type": "STORIES", "image_url": url})
        cid = c["id"]
        for _ in range(30):
            st = call("GET", cid, {"fields": "status_code"})
            if st.get("status_code") in ("FINISHED", None):
                break
            if st.get("status_code") in ("ERROR", "EXPIRED"):
                raise SystemExit(f"story container failed: {st}")
            time.sleep(5)
        pub = call("POST", f"{uid}/media_publish", {"creation_id": cid})
        print("story", k, "published:", pub.get("id"))
        time.sleep(3)


if __name__ == "__main__":
    main()
