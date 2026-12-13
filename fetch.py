"""Pull live, public Mintdesk numbers for a reel. Writes out/data.json.
Only public endpoints, no keys."""
import json, os, sys, time, urllib.request

BASE = os.environ.get("MINTDESK_URL", "https://mintdesk.world")
UA = {"User-Agent": "Mozilla/5.0 (mintdesk-reels)", "Accept": "application/json"}


def get(path):
    req = urllib.request.Request(BASE + path, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())


def main(out="out/data.json"):
    cfg = get("/api/config")
    pool = get("/api/pool")
    tr = get("/api/transparency")
    mk = get("/api/markets")
    sup = get("/api/supply")
    stk = get("/api/staking")
    candles = get("/api/candles?coin=SOL&interval=15m")
    try:
        pc = get("/api/practice-cup")
    except Exception:
        pc = None
    try:
        hc = get("/api/cup")
    except Exception:
        hc = None

    sizes = []
    for p in cfg["plans"]:
        for s in p["sizes"]:
            if s["available"]:
                sizes.append({"plan": p["name"], "key": p["key"], "size": s["size"], "price": s["price"],
                              "target": p.get("target")})
    cheapest = min(sizes, key=lambda s: s["price"])
    pri = ["BTC", "ETH", "SOL", "XRP", "DOGE", "HYPE", "SUI", "JUP", "BONK", "kBONK", "NVDA", "AAPL", "TSLA", "META",
           "AMD", "NFLX", "AVGO", "ORCL", "GOLD", "SILVER", "WTIOIL", "SPY", "QQQ", "EURUSD", "ANT", "SPCX"]
    mk = sorted(mk, key=lambda m: pri.index(m["display"]) if m["display"] in pri else 999)
    cats = {}
    for m in mk:
        cats.setdefault(m["category"], []).append(m["display"])

    data = {
        "fetchedAt": int(time.time() * 1000),
        "traderSplit": cfg["economics"]["traderSplit"],
        "cheapest": cheapest,
        "plans": sizes,
        "markets": {"count": len(mk), "byCat": {k: len(v) for k, v in cats.items()},
                    "tickers": {k: v[:14] for k, v in cats.items()}},
        "reserve": {"total": pool["total"], "usdc": pool["usdc"], "sol": pool["sol"]["amount"],
                    "address": pool["address"]},
        "payouts": {"count": tr["payoutsCount"], "total": tr["payoutsTotal"],
                    "recent": [{"amount": p["trader_amount"], "tx": p["tx_hash"], "size": p["size"],
                                "plan": p["planName"], "at": p.get("paid_at")} for p in tr["recentPayouts"][:5]]},
        "supply": {"burned": sup["burnedSupply"], "total": sup["totalSupply"]},
        "staking": {"stakers": stk.get("stakers"), "paid": stk.get("paid"),
                    "aprMax": max(t["apr"] for t in stk["tiers"])},
        "candles": [[c["o"], c["h"], c["l"], c["c"]] for c in candles[-80:]],
        "movers": [{"t": m["display"].replace("kBONK", "BONK").replace("kPEPE", "PEPE").replace("kSHIB", "SHIB"),
                    "p": round((m["mark"] / m["prevDayPx"] - 1) * 100, 2)}
                   for m in mk if m.get("prevDayPx") and m.get("mark")][:40],
        "practiceCup": None if not pc else {
            "live": pc.get("phase") == "live", "prize": pc.get("prizeShort"), "end": pc.get("end"), "entries": pc.get("entries"),
            "rows": [{"rank": r["rank"], "trader": r["trader"], "gain": round(r["gain"] * 100, 2)}
                     for r in pc.get("rows", []) if r.get("rank") and not str(r["trader"]).lower().startswith(("probe", "test"))][:5]},
        "holderCup": None if not hc else {"live": hc.get("phase") == "live", "entries": hc.get("entries")},
        "burnedPct": round(sup["burnedSupply"] / 1e9 * 100, 2),
        "site": "mintdesk.world",
    }
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(data, open(out, "w"), indent=1)
    print("data ok:", out)


if __name__ == "__main__":
    main(*(sys.argv[1:2]))
