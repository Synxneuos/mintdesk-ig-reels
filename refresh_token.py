"""Refresh the 60-day Instagram long-lived token (call weekly). Prints the new token only to a file
for the workflow to store back into the repo secret; never to the log."""
import json, os, urllib.request, urllib.parse
q = urllib.parse.urlencode({"grant_type": "ig_refresh_token", "access_token": os.environ["IG_ACCESS_TOKEN"]})
with urllib.request.urlopen("https://graph.instagram.com/refresh_access_token?" + q, timeout=30) as r:
    j = json.loads(r.read().decode())
open(os.environ.get("OUT", "/tmp/newtok"), "w").write(j["access_token"])
print("token refreshed, expires_in days:", int(j.get("expires_in", 0)) // 86400)
