"""Turn live data into a reel script. Each format = a hook + 4-6 beats.
A beat: say (spoken English), scene (what the engine draws), and scene params.
Formats rotate by day so the feed never repeats the same reel.
Rules: no income promises, no "guaranteed", every number comes from data.json,
a risk line on the CTA."""
import json, sys, datetime
from num2words import num2words


def usd(x, cents=False):
    return f"${x:,.2f}" if cents else f"${x:,.0f}"


def say_usd(x):
    return num2words(int(round(x))) + " dollars"


def say_n(x):
    return num2words(int(round(x)))


def cta(d):
    return {"say": "Want to try it first? The practice desk is free. Link in bio.",
            "scene": "cta", "p": {"line1": "Free practice desk", "line2": d["site"]}}


def f_zero_to_desk(d):
    c = d["cheapest"]
    m = d["markets"]
    return [
        {"say": f"You don't need {say_n(c['size'])} dollars to trade {say_n(c['size'])} dollars.",
         "scene": "hook", "p": {"big": usd(c["size"]), "small": "you don't need it", "strike": True}},
        {"say": f"Mintdesk gives you a funded trading desk on Solana, starting at {say_usd(c['price'])}.",
         "scene": "desk", "p": {"plan": c["plan"], "size": usd(c["size"]), "price": usd(c["price"])}},
        {"say": f"Hit the profit target, and you keep {say_n(d['traderSplit'] * 100)} percent of what you make.",
         "scene": "split", "p": {"you": round(d["traderSplit"] * 100)}},
        {"say": f"Trade {say_n(m['count'])} markets. Crypto, US stocks, gold and more, from one terminal.",
         "scene": "markets", "p": {}},
        {"say": f"Payouts go out on-chain, and the reserve is public. Right now it holds {say_usd(d['reserve']['total'])}.",
         "scene": "reserve", "p": {"total": d["reserve"]["total"]}},
        cta(d),
    ]


def f_reserve_proof(d):
    r = d["reserve"]; p = d["payouts"]
    return [
        {"say": "Most prop firms ask you to trust them. We show you the wallet.",
         "scene": "hook", "p": {"big": "Trust?", "small": "check the wallet"}},
        {"say": f"The Mintdesk reserve holds {say_usd(r['total'])} right now, in USDC and SOL.",
         "scene": "reserve", "p": {"total": r["total"]}},
        {"say": f"{say_n(p['count']).capitalize()} payouts sent so far. Every one has a Solana transaction you can open.",
         "scene": "payouts", "p": {}},
        {"say": "No bank wire. The USDC lands in your own wallet.",
         "scene": "split", "p": {"you": round(d["traderSplit"] * 100)}},
        cta(d),
    ]


def f_markets_tour(d):
    m = d["markets"]; b = m["byCat"]
    return [
        {"say": "Bitcoin, AMD and gold. On one funded desk.",
         "scene": "hook", "p": {"big": str(m["count"]), "small": "markets, one desk"}},
        {"say": f"Mintdesk lists {say_n(b.get('crypto', 0))} crypto markets and {say_n(b.get('equity', 0))} US stocks.",
         "scene": "markets", "p": {}},
        {"say": "Plus gold, silver, oil, forex and even pre-IPO names.",
         "scene": "markets", "p": {"focus": "other"}},
        {"say": f"Pass the target and keep {say_n(d['traderSplit'] * 100)} percent of the profit.",
         "scene": "split", "p": {"you": round(d["traderSplit"] * 100)}},
        cta(d),
    ]


def f_cost(d):
    c = d["cheapest"]
    return [
        {"say": f"What can {say_usd(c['price'])} actually get you in trading?",
         "scene": "hook", "p": {"big": usd(c["price"]), "small": "what does it buy?"}},
        {"say": f"On Mintdesk, a {say_n(c['size'])} dollar funded desk.",
         "scene": "desk", "p": {"plan": c["plan"], "size": usd(c["size"]), "price": usd(c["price"])}},
        {"say": "Your risk is the desk fee. Not your savings.",
         "scene": "hook", "p": {"big": usd(c["price"]), "small": "max you can lose"}},
        {"say": f"Make profit, keep {say_n(d['traderSplit'] * 100)} percent, paid on-chain in USDC.",
         "scene": "split", "p": {"you": round(d["traderSplit"] * 100)}},
        cta(d),
    ]


def f_preipo(d):
    t = d["markets"]["tickers"].get("preipo", [])
    if not t:
        return f_markets_tour(d)
    return [
        {"say": "Most people can't touch a company before it goes public. Traders on Mintdesk can.",
         "scene": "hook", "p": {"big": "Pre-IPO", "small": "before the listing"}},
        {"say": "Pre-IPO markets sit next to Bitcoin, US stocks and gold in the same terminal.",
         "scene": "markets", "p": {"focus": "other"}},
        {"say": f"All on a funded desk, starting at {say_usd(d['cheapest']['price'])}.",
         "scene": "desk", "p": {"plan": d["cheapest"]["plan"], "size": usd(d["cheapest"]["size"]), "price": usd(d["cheapest"]["price"])}},
        {"say": f"Profit target hit? You keep {say_n(d['traderSplit'] * 100)} percent.",
         "scene": "split", "p": {"you": round(d["traderSplit"] * 100)}},
        cta(d),
    ]


def f_payout_receipts(d):
    p = d["payouts"]
    if not p["recent"]:
        return f_reserve_proof(d)
    top = max(q["amount"] for q in p["recent"])
    return [
        {"say": "Screenshots can be faked. Blockchain receipts can't.",
         "scene": "hook", "p": {"big": "Receipts", "small": "not screenshots"}},
        {"say": f"These are real Mintdesk payouts. The biggest recent one was {say_usd(top)}, sent in USDC on Solana.",
         "scene": "payouts", "p": {}},
        {"say": "Open any transaction and check it yourself.",
         "scene": "reserve", "p": {}},
        {"say": f"Pass the target, keep {say_n(d['traderSplit'] * 100)} percent of the profit.",
         "scene": "split", "p": {"you": round(d["traderSplit"] * 100)}},
        cta(d),
    ]


FORMATS = [f_zero_to_desk, f_reserve_proof, f_markets_tour, f_cost, f_preipo, f_payout_receipts]


def build(data_path="out/data.json", out="out/script.json", which=None):
    d = json.load(open(data_path))
    if which is None:
        which = datetime.date.today().toordinal() % len(FORMATS)
    f = FORMATS[int(which)]
    beats = f(d)
    caption = caption_for(f.__name__, d)
    json.dump({"format": f.__name__, "beats": beats, "caption": caption, "data": d}, open(out, "w"), indent=1)
    print("script:", f.__name__, len(beats), "beats")


def caption_for(name, d):
    c = d["cheapest"]
    lines = {
        "f_zero_to_desk": f"A {usd(c['size'])} funded desk from {usd(c['price'])}. Keep {round(d['traderSplit']*100)}% of the profit.",
        "f_reserve_proof": f"Reserve right now: {usd(d['reserve']['total'])}. Every payout is on-chain.",
        "f_markets_tour": f"{d['markets']['count']} markets on one funded desk: crypto, US stocks, gold, FX.",
        "f_cost": f"{usd(c['price'])} for a {usd(c['size'])} funded desk. The fee is your max risk.",
        "f_preipo": "Pre-IPO markets next to BTC, US stocks and gold, on one funded desk.",
        "f_payout_receipts": f"{d['payouts']['count']} payouts, every one on-chain. Check the transactions yourself.",
    }[name]
    return (lines + "\n\nFree practice desk at mintdesk.world (link in bio).\n\n"
            "Trading involves risk. Not financial advice.\n\n"
            "#propfirm #fundedtrader #solana #daytrading #crypto #trading")


if __name__ == "__main__":
    build(which=sys.argv[1] if len(sys.argv) > 1 else None)
