"""Score model outputs: predictions.jsonl (one {"output": "..."} per test row) against data/<split>.jsonl.
Strict: the whole output (trimmed) must be one JSON object. Run with no args for the self-check."""
import json, re, sys

KEYS = ("intent", "order_id", "urgent")

def parse(text, lenient=False):
    """lenient: take the first {...} block, so a code fence or an extra sentence is not counted against the model.
    The expected JSON is flat, so the first closing brace ends it."""
    if lenient:
        m = re.search(r"\{.*?\}", text, re.S)
        text = m.group(0) if m else ""
    try:
        v = json.loads(text.strip())
        return v if isinstance(v, dict) else None
    except json.JSONDecodeError:
        return None

def score(golds, outputs, lenient=False):
    n = len(golds); r = dict(n=n, valid_json=0, exact=0, **{k: 0 for k in KEYS})
    for g, o in zip(golds, outputs):
        p = parse(o, lenient)
        if p is None:
            continue
        r["valid_json"] += 1
        hits = [k in p and p[k] == g[k] and type(p[k]) is type(g[k]) for k in KEYS]
        for k, h in zip(KEYS, hits):
            r[k] += h
        r["exact"] += all(hits) and set(p) == set(KEYS)
    return {k: (v if k == "n" else round(100 * v / n, 1)) for k, v in r.items()}

def self_check():
    g = [{"intent": "refund", "order_id": "ORD-1", "urgent": False}]
    ok = json.dumps(g[0])
    assert score(g, [ok])["exact"] == 100
    assert score(g, ["Sure! " + ok])["valid_json"] == 0              # chatter around the JSON does not count
    assert score(g, ['{"intent":"refund","order_id":"ORD-1","urgent":0}'])["urgent"] == 0  # 0 is not false
    assert score(g, [ok[:-1] + ', "extra": 1}'])["exact"] == 0       # extra keys are not an exact match
    assert score(g, ["```json\n" + ok + "\n```"], lenient=True)["exact"] == 100
    print("score.py self-check passed")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        self_check(); sys.exit()
    golds = [json.loads(json.loads(l)["messages"][2]["content"]) for l in open(sys.argv[1])]
    outs = [json.loads(l)["output"] for l in open(sys.argv[2])]
    assert len(golds) == len(outs), f"{len(outs)} predictions for {len(golds)} rows"
    print(json.dumps({"strict": score(golds, outs), "lenient": score(golds, outs, lenient=True)}))
