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


def cta_tape(d, say="Want to try it first? The practice desk is free. Link in bio."):
    return {"say": say, "scene": "cta", "p": {"line1": "Free practice desk", "line2": d["site"]}}


def risk_punch(line):
    return {"say": "On Mintdesk, a bad trade costs you the desk fee. Never your savings.",
            "scene": "punch", "p": {"line": line, "sub": "A bad trade costs the desk fee. Never your savings."}}


def meme(top, pattern, react, say, punch_line="Trade our capital."):
    def f(d):
        return [{"say": say, "scene": "meme", "p": {"top": top, "pattern": pattern, "react": react}},
                risk_punch(punch_line),
                {"say": "Practice free first. Link in bio.", "scene": "cta",
                 "p": {"line1": "Free practice desk", "line2": d["site"]}}]
    f.__name__ = "f_meme_" + pattern
    return f


f_meme_tp = meme("POV: price stops one tick before your take profit", "tp_miss", "NOOO",
                 "Price runs all the way to your take profit. Stops one tick short. Then dumps.")
f_meme_red = meme("Me: finally buys the dip. The dip:", "instant_red", "BRUH",
                  "You finally buy the dip. And it just keeps dipping.")
f_meme_exit = meme("The candle right after I close my trade:", "exit_pump", "WHY",
                   "You close the trade. And the very next candle sends it.")
f_meme_sl = meme("Me moving my stop loss just one more time", "sl_move", "RIP",
                 "You move your stop loss. Just one more time. Then again. And again.")


def f_tape_cost(d):
    c = d["cheapest"]
    mv = sorted(d.get("movers", []), key=lambda m: -abs(m["p"]))[:4]
    return [
        {"say": f"{say_usd(c['price']).capitalize()}. That's the price of a {say_n(c['size'])} dollar funded desk.",
         "scene": "bigline", "p": {"lines": [usd(c["price"]) + ".", "A " + usd(c["size"]), "funded desk."], "hi": 0}},
        {"say": "Your risk is the fee. Not your savings.",
         "scene": "stat", "p": {"label": "max you can lose", "value": c["price"], "prefix": "$", "sub": "The desk fee. Never your savings."}},
        {"say": f"Trade crypto, US stocks, gold and forex. {say_n(d['markets']['count']).capitalize()} markets.",
         "scene": "list", "p": {"title": "moving today", "rows": [[m["t"], ("+" if m["p"] >= 0 else "") + f"{m['p']:.2f}%", "#9cffcf" if m["p"] >= 0 else "#ff9d94"] for m in mv]}},
        {"say": f"Hit the target and keep {say_n(d['traderSplit'] * 100)} percent.",
         "scene": "stat", "p": {"label": "you keep", "value": round(d["traderSplit"] * 100), "suffix": "%", "sub": "of the profit, paid in USDC on Solana."}},
        cta_tape(d),
    ]


def f_tape_movers(d):
    mv = sorted(d.get("movers", []), key=lambda m: -abs(m["p"]))[:5]
    if len(mv) < 3:
        return f_tape_cost(d)
    top = mv[0]
    return [
        {"say": f"{top['t']} moved about {say_n(abs(top['p']))} percent today. Here's what else is moving.",
         "scene": "bigline", "p": {"lines": ["Today's", "movers.", "One desk."], "hi": 1}},
        {"say": "All of these trade on one Mintdesk desk.",
         "scene": "list", "p": {"title": "24h change", "rows": [[m["t"], ("+" if m["p"] >= 0 else "") + f"{m['p']:.2f}%", "#9cffcf" if m["p"] >= 0 else "#ff9d94"] for m in mv]}},
        {"say": f"{say_n(d['markets']['count']).capitalize()} markets. Crypto, US stocks, gold and forex.",
         "scene": "stat", "p": {"label": "markets", "value": d["markets"]["count"], "sub": "Crypto, US stocks, commodities, FX and pre-IPO."}},
        cta_tape(d),
    ]


def f_receipt_payouts(d):
    p = d["payouts"]
    if not p["recent"]:
        return f_zero_to_desk(d)
    return [
        {"say": "Screenshots can be faked. On-chain receipts can't. These are real Mintdesk payouts, paid in USDC on Solana.",
         "scene": "receipt", "p": {}},
        {"say": f"And the reserve that pays them is a public wallet. Right now it holds {say_usd(d['reserve']['total'])}.",
         "scene": "wallet", "p": {}},
        {"say": "Check it yourself. The practice desk is free. Link in bio.",
         "scene": "cta", "p": {"line1": "Free practice desk", "line2": d["site"]}},
    ]


def f_receipt_reserve(d):
    return [
        {"say": f"Most prop firms say trust us. Mintdesk shows you the wallet. {say_usd(d['reserve']['total']).capitalize()}, right now.",
         "scene": "wallet", "p": {}},
        {"say": "Every payout leaves a receipt on Solana. Open any one and check it.",
         "scene": "receipt", "p": {}},
        {"say": "Try it free first. Link in bio.", "scene": "cta", "p": {"line1": "Free practice desk", "line2": d["site"]}},
    ]


def f_board_cup(d):
    pc = d.get("practiceCup")
    if not pc or not pc.get("live") or len(pc.get("rows", [])) < 3:
        return f_tape_movers(d)
    return [
        {"say": "The Practice Cup is live. This is the leaderboard right now, on free practice desks.",
         "scene": "board", "p": {"title": "Practice Cup"}},
        {"say": "The top three each win a free five thousand dollar funded desk.",
         "scene": "prize", "p": {"big": "$5K DESK", "sub": "Top 3 each win a free One-Step Classic $5K desk."}},
        {"say": "It's free to join. Link in bio.", "scene": "cta", "p": {"line1": "Join the Practice Cup", "line2": d["site"]}},
    ]


def f_comment_practice(d):
    pc = d.get("practiceCup") or {}
    n = pc.get("entries") or 0
    beats = [
        {"say": "Want a free ten thousand dollar practice desk? Comment practice, and we'll send you your own link.",
         "scene": "bigline", "p": {"lines": ["Comment", "PRACTICE", "for a free desk."], "hi": 1}},
        {"say": "It's a practice desk on Solana. Crypto, US stocks and gold. No payment, no KYC.",
         "scene": "stat", "p": {"label": "free practice desk", "value": 10000, "prefix": "$", "sub": "No payment. No KYC. Sign in with a Solana wallet or your email."}},
    ]
    if n >= 20:
        beats.append({"say": f"{say_n(n).capitalize()} traders are already practicing on Mintdesk.",
                      "scene": "stat", "p": {"label": "traders practicing", "value": n, "sub": "Learn the rules for free before you ever buy a desk."}})
    beats.append({"say": "Comment practice below. Your link comes in your DMs.", "scene": "cta",
                  "p": {"line1": "Comment PRACTICE", "line2": "link comes in DM"}})
    return beats


def f_ad_offer(d):
    """Ad-ready: real prices from the live config, no income promises, risk line on screen."""
    c = d["cheapest"]
    same = sorted([x for x in d["plans"] if x["key"] == c["key"]], key=lambda x: x["size"])
    big = same[-1]
    tgt = c.get("target")
    rows = [[f"${x['size'] // 1000}K desk", usd(x["price"]), "#9cffcf"] for x in same][:5]
    beats = [
        {"say": f"{say_usd(c['price']).capitalize()}. That's the price of a {say_n(c['size'])} dollar funded trading desk.",
         "scene": "bigline", "p": {"lines": [usd(c["price"]) + ".", "A " + usd(c["size"]), "funded desk."], "hi": 0}},
        {"say": f"The most you can lose is the {say_n(c['price'])} dollar fee. Never your savings.",
         "scene": "stat", "p": {"label": "max you can lose", "value": c["price"], "prefix": "$", "sub": "The desk fee. Never your savings."}},
        {"say": f"Want more room? Desks go up to {say_n(big['size'])} dollars, for {say_usd(big['price'])}.",
         "scene": "list", "p": {"title": c["plan"] + " desks", "rows": rows}},
        {"say": (f"Hit a {say_n(round(tgt * 100))} percent target, and keep {say_n(d['traderSplit'] * 100)} percent of the profit, paid on-chain."
                 if tgt else f"Keep {say_n(d['traderSplit'] * 100)} percent of the profit, paid on-chain."),
         "scene": "stat", "p": {"label": "you keep", "value": round(d["traderSplit"] * 100), "suffix": "%", "sub": "of the profit, paid in USDC on Solana."}},
        {"say": f"Start from {say_usd(c['price'])}, or try the free practice desk first. Link in bio.", "scene": "cta",
         "p": {"line1": "Start from " + usd(c["price"]), "line2": d["site"]}},
    ]
    return beats


# (format, style). Neighbours never share a style, so two days in a row never look alike.
ORDER = [(f_meme_tp, "meme"), (f_zero_to_desk, "desk"), (f_receipt_payouts, "receipt"), (f_tape_cost, "tape"),
         (f_meme_red, "meme"), (f_board_cup, "board"), (f_markets_tour, "desk"), (f_meme_exit, "meme"),
         (f_receipt_reserve, "receipt"), (f_tape_movers, "tape"), (f_meme_sl, "meme"), (f_preipo, "desk")]
FORMATS = [f for f, _ in ORDER]
NAMED = {"comment": f_comment_practice, "ad": f_ad_offer}


def build(data_path="out/data.json", out="out/script.json", which=None):
    d = json.load(open(data_path))
    if which in NAMED:
        f = NAMED[which]
    else:
        if which is None or which == "":
            which = datetime.date.today().toordinal() % len(ORDER)
        f, style = ORDER[int(which) % len(ORDER)]
    beats = f(d)
    # a fallback format keeps its own look
    if any(b["scene"] in ("meme", "punch") for b in beats): style = "meme"
    elif any(b["scene"] in ("bigline", "stat", "list") for b in beats): style = "tape"
    elif any(b["scene"] in ("receipt", "wallet") for b in beats): style = "receipt"
    elif any(b["scene"] in ("board", "prize") for b in beats): style = "board"
    else: style = "desk"
    name = getattr(f, "__name__", "meme")
    caption = caption_for(name, d, beats)
    json.dump({"format": name, "style": style, "beats": beats, "caption": caption, "data": d}, open(out, "w"), indent=1)
    print("script:", f.__name__, len(beats), "beats")


def caption_for(name, d, beats):
    c = d["cheapest"]
    first = {
        "f_zero_to_desk": f"A {usd(c['size'])} funded desk from {usd(c['price'])}. Keep {round(d['traderSplit']*100)}% of the profit.",
        "f_markets_tour": f"{d['markets']['count']} markets on one funded desk: crypto, US stocks, gold, FX.",
        "f_preipo": "Pre-IPO markets next to BTC, US stocks and gold, on one funded desk.",
        "f_tape_cost": f"{usd(c['price'])} for a {usd(c['size'])} funded desk. The fee is your max risk.",
        "f_tape_movers": "Today's movers, all on one funded desk.",
        "f_receipt_payouts": f"{d['payouts']['count']} payouts, every one on-chain. Check the transactions yourself.",
        "f_receipt_reserve": f"Reserve right now: {usd(d['reserve']['total'])}. Public wallet, check it on Solscan.",
        "f_board_cup": "Practice Cup is live. Top 3 win a free $5K desk.",
        "f_ad_offer": f"A {usd(c['size'])} funded trading desk for {usd(c['price'])}. The fee is the most you can lose.\n\nDesks up to {usd(max(x['size'] for x in d['plans'] if x['key'] == c['key']))}. Keep {round(d['traderSplit']*100)}% of the profit, paid in USDC on Solana. Or start with a free practice desk.\n\nmintdesk.world",
        "f_comment_practice": "Comment PRACTICE 👇 and we'll DM you your own link to a free $10K practice desk.\n\nNo payment. No KYC. Sign in with any Solana wallet or just your email.",
    }.get(name)
    if not first:  # memes: short, ask for a comment
        first = beats[0]["p"].get("top", "") + "\n\nBe honest, how many times? 👇"
    tail = ("\n\n" if name == "f_comment_practice" else
            "\n\nComment PRACTICE and we'll DM you a free $10K practice desk link.\n\n")
    return (first + tail +
            "Trading involves risk. Not financial advice.\n\n"
            "#propfirm #fundedtrader #solana #daytrading #tradingmemes #crypto")


if __name__ == "__main__":
    build(which=sys.argv[1] if len(sys.argv) > 1 else None)
