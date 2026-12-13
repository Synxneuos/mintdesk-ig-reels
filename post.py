"""Publish out/reel.mp4 as an Instagram Reel through the official Instagram Graph API (Facebook Page route).
Needs env: IG_ACCESS_TOKEN (Meta system-user token, never expires), VIDEO_URL (public https URL of the mp4).
IG_USER_ID is optional: when missing it is read from the Page the token can manage.
Never prints the token."""
import json, os, sys, time, urllib.parse, urllib.request

API = os.environ.get("IG_API", "https://graph.facebook.com/v23.0")


def call(method, path, params, page=False):
    params = dict(params, access_token=os.environ["_PAGE_TOKEN"] if page else os.environ["IG_ACCESS_TOKEN"])
    data = urllib.parse.urlencode(params).encode()
    url = f"{API}/{path}" + ("" if method == "POST" else "?" + data.decode())
    req = urllib.request.Request(url, data=data if method == "POST" else None, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:600]
        raise SystemExit(f"Instagram API {e.code} on {path}: {body}")


def resolve_uid():
    uid = os.environ.get("IG_USER_ID") or ""
    if not uid:
        pages = call("GET", "me/accounts", {"fields": "id,name,access_token,instagram_business_account,connected_instagram_account"}).get("data", [])
        print("pages visible to token:", len(pages))
        for pg in pages:
            ig = pg.get("instagram_business_account") or pg.get("connected_instagram_account")
            if not ig and pg.get("access_token"):
                # ask again with the Page's own token, which sees the Instagram account linked to the Page
                os.environ["_PAGE_TOKEN"] = pg["access_token"]
                info = call("GET", pg["id"], {"fields": "instagram_business_account,connected_instagram_account"}, page=True)
                ig = info.get("instagram_business_account") or info.get("connected_instagram_account")
                if ig:
                    os.environ["IG_ACCESS_TOKEN"] = pg["access_token"]  # post with the Page token
            if ig:
                uid = ig["id"]
                if pg.get("access_token"):
                    os.environ["IG_ACCESS_TOKEN"] = pg["access_token"]  # the Page token carries the Page's own rights over its linked Instagram
                break
        if not uid:
            raise SystemExit("no Instagram account found on the Page this token manages")
        print("instagram account found through the Page")
    return uid


def main():
    if not os.environ.get("IG_ACCESS_TOKEN"):
        print("IG_ACCESS_TOKEN secret not set yet: reel rendered, not posted.")
        return
    uid = resolve_uid()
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
