"""The strongest prompt-only baseline we found: explicit field rules, plus the 20 training messages most similar to each
incoming message as examples (retrieval by character n-grams). No training. Chosen on the new-sentence set only.
Note: the rules were worded by an AI reviewer that could read the whole project, so the hard-test score may flatter this
baseline a little (which makes the fine-tuning comparison more conservative, not less).  Run: python -I smart_prompt.py"""
import collections, json, math, pathlib, re, sys, time
HERE = pathlib.Path(__file__).resolve().parent
sys.path.append(str(HERE))
from predict import MODEL, rows, show, load, generate
from score import score

RULES = """You are a precise information extractor for a shop's support inbox. Read ONE customer message and reply with ONE JSON object and nothing else:
{"intent": "...", "order_id": "..." or null, "urgent": true or false}

intent - pick exactly one:
- "order_status": asks where an order or parcel is, whether it shipped, tracking, when it arrives, it has not arrived.
- "refund": wants money back, a refund, reimbursement, a charge reversed (even if the item is broken or wrong).
- "cancel_order": wants an order stopped, cancelled, called off, not sent.
- "change_address": wants the delivery address or drop location changed or corrected.
- "product_question": asks about a product's features, size, material, compatibility, warranty (even if an order id is mentioned).

order_id - copy the code that looks like ORD-12345 exactly, digit by digit. If the message has no such code, use null. Never invent one.

urgent - true ONLY if the message asks for speed or states a time limit (urgent, ASAP, today, hurry, immediately, emergency, jaldi, deadline). Otherwise false. "No rush", "not urgent", "no hurry", "not an emergency", "thanks" mean false. A complaint alone is not urgent."""

TRAIN = rows("train")

def grams(t):
    t = " " + re.sub(r"\s+", " ", re.sub(r"ORD-\d+", "ORD", t).lower()) + " "
    return collections.Counter(t[i:i + n] for n in (3, 4, 5) for i in range(len(t) - n + 1))

DF = collections.Counter(g for m in TRAIN for g in grams(m[1]["content"]))

def vec(t):
    v = {g: c * math.log(len(TRAIN) / (1 + DF[g])) for g, c in grams(t).items()}
    n = math.sqrt(sum(x * x for x in v.values())) or 1
    return {g: x / n for g, x in v.items()}

TV = [vec(m[1]["content"]) for m in TRAIN]

def similar(text, k=20):
    v = vec(text)
    best = sorted(range(len(TRAIN)), key=lambda i: -sum(x * TV[i].get(g, 0) for g, x in v.items()))[:k]
    return [TRAIN[i] for i in best][::-1]  # most similar last

if __name__ == "__main__":
    model, tok = load(MODEL)
    (HERE / "data/predictions").mkdir(exist_ok=True)
    for split in ("valid", "test_seen", "test_unseen"):
        golds, outs = [], []; t0 = time.perf_counter()
        for m in rows(split):
            msgs = [{"role": "system", "content": RULES}]
            for ex in similar(m[1]["content"]):
                msgs += [{"role": "user", "content": "Message: " + ex[1]["content"]}, ex[2]]
            msgs.append({"role": "user", "content": "Message: " + m[1]["content"]})
            ids = tok.apply_chat_template(msgs, add_generation_prompt=True)
            outs.append(generate(model, tok, prompt=ids, max_tokens=60, verbose=False)); golds.append(json.loads(m[2]["content"]))
        r = dict(strict=score(golds, outs), lenient=score(golds, outs, lenient=True), secs_per_message=round((time.perf_counter() - t0) / len(outs), 3))
        show("smart-prompt", split, r)
        (HERE / f"data/predictions/smart-{split}.jsonl").write_text("".join(json.dumps({"output": o}, ensure_ascii=False) + "\n" for o in outs))
        (HERE / f"data/predictions/smart-{split}.json").write_text(json.dumps(r))
