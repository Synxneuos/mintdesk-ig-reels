"""Publish out/reel.mp4 as an Instagram Reel through the official Instagram Graph API (Facebook Page route).
Needs env: IG_ACCESS_TOKEN (Meta system-user token, never expires), VIDEO_URL (public https URL of the mp4).
IG_USER_ID is optional: when missing it is read from the Page the token can manage.
Never prints the token."""
import json, os, sys, time, urllib.parse, urllib.request

API = os.environ.get("IG_API", "https://graph.facebook.com/v23.0")


def call(method, path, params):
    params = dict(params, access_token=os.environ["IG_ACCESS_TOKEN"])
    data = urllib.parse.urlencode(params).encode()
    url = f"{API}/{path}" + ("" if method == "POST" else "?" + data.decode())
    req = urllib.request.Request(url, data=data if method == "POST" else None, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:600]
        raise SystemExit(f"Instagram API {e.code} on {path}: {body}")


def main():
    if not os.environ.get("IG_ACCESS_TOKEN"):
        print("IG_ACCESS_TOKEN secret not set yet: reel rendered, not posted.")
        return
    uid = os.environ.get("IG_USER_ID") or ""
    if not uid:
        pages = call("GET", "me/accounts", {"fields": "name,instagram_business_account"}).get("data", [])
        ig = [p["instagram_business_account"]["id"] for p in pages if p.get("instagram_business_account")]
        if not ig:
            raise SystemExit("no Instagram account found on the Page this token manages")
        uid = ig[0]
        print("instagram account found through the Page")
    caption = json.load(open("out/script.json"))["caption"]
    lim = call("GET", f"{uid}/content_publishing_limit", {"fields": "quota_usage,config"})
    print("publishing limit:", json.dumps(lim.get("data", lim))[:200])
    c = call("POST", f"{uid}/media", {"media_type": "REELS", "video_url": os.environ["VIDEO_URL"],
                                      "caption": caption, "share_to_feed": "true", "thumb_offset": "1500"})
    cid = c["id"]; print("container", cid)
    for _ in range(60):  # up to ~10 min
        st = call("GET", cid, {"fields": "status_code,status"})
        print("status", st.get("status_code"))
        if st.get("status_code") == "FINISHED":
            break
        if st.get("status_code") in ("ERROR", "EXPIRED"):
            raise SystemExit(f"container failed: {st}")
        time.sleep(10)
    else:
        raise SystemExit("container not ready in time")
    pub = call("POST", f"{uid}/media_publish", {"creation_id": cid})
    print("published media id:", pub.get("id"))
    open("out/published.json", "w").write(json.dumps({"media_id": pub.get("id"), "at": int(time.time())}))


if __name__ == "__main__":
    main()
