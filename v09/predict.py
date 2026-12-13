"""Run a model over test splits and score it. Greedy decoding (same for every variant), so reruns match.
  python -I predict.py prompt                      # tries prompt variants on valid.jsonl only
  python -I predict.py run TAG [--prompt P] [--shots K] [--adapter DIR] [--splits a,b]"""
import argparse, json, pathlib, sys, time
HERE = pathlib.Path(__file__).resolve().parent
sys.path.append(str(HERE))
from score import score
from make_data import SYSTEM
from mlx_lm import load, generate

MODEL = str(HERE / "models/qwen2.5-0.5b-4bit")
SPLITS = ("valid", "test_seen", "test_unseen")
DEFINITIONS = (" Meanings: order_status = asking where an order is or when it arrives; refund = wants money back;"
               " cancel_order = wants an order stopped or cancelled; change_address = wants the delivery location changed;"
               " product_question = asking about a product itself.")
PROMPTS = {"plain": SYSTEM, "defined": SYSTEM + DEFINITIONS}

def rows(split):
    return [json.loads(l)["messages"] for l in open(HERE / f"data/{split}.jsonl")]

def shots(k):
    """k example pairs from the TRAINING file, cycling through the intents; the calm 'No rush.' trap is included when k >= 5."""
    train = rows("train"); by = {}
    for m in train:
        by.setdefault(json.loads(m[2]["content"])["intent"], []).append(m)
    picked = [by[i][n] for n in range(max(1, k)) for i in by][:k]
    if k >= 5:
        picked[-1] = next(m for m in train if "No rush." in m[1]["content"])
    return [x for m in picked for x in (m[1], m[2])]

def run(model, tok, split, system, k=0):
    ex = shots(k); golds, outs = [], []; t0 = time.perf_counter(); n_tok = 0
    for m in rows(split):
        msgs = [{"role": "system", "content": system}, *ex, m[1]]
        out = generate(model, tok, prompt=tok.apply_chat_template(msgs, add_generation_prompt=True), max_tokens=80, verbose=False)
        outs.append(out); golds.append(json.loads(m[2]["content"])); n_tok += len(tok.encode(out))
    secs = time.perf_counter() - t0
    return dict(strict=score(golds, outs), lenient=score(golds, outs, lenient=True), secs_per_message=round(secs / len(outs), 3),
                out_tokens_per_message=round(n_tok / len(outs), 1)), outs

def show(tag, split, r):
    s, l = r["strict"], r["lenient"]
    print(f"{tag:28} {split:12} strict exact {s['exact']:5.1f}  valid_json {s['valid_json']:5.1f} | lenient exact {l['exact']:5.1f}  intent {l['intent']:5.1f}  id {l['order_id']:5.1f}  urgent {l['urgent']:5.1f} | {r['secs_per_message']} s/msg", flush=True)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("mode"); ap.add_argument("tag", nargs="?")
    ap.add_argument("--prompt", default="plain"); ap.add_argument("--shots", type=int, default=0)
    ap.add_argument("--adapter"); ap.add_argument("--splits", default=",".join(SPLITS))
    a = ap.parse_args()
    (HERE / "data/predictions").mkdir(exist_ok=True)
    model, tok = load(MODEL, adapter_path=a.adapter)
    if a.mode == "prompt":
        for name, system in PROMPTS.items():
            for k in (0, 5, 10, 20):
                r, outs = run(model, tok, "valid", system, k)
                show(f"{name} shots={k}", "valid", r)
    else:
        for split in a.splits.split(","):
            r, outs = run(model, tok, split, PROMPTS[a.prompt], a.shots)
            show(a.tag, split, r)
            (HERE / f"data/predictions/{a.tag}-{split}.jsonl").write_text("".join(json.dumps({"output": o}, ensure_ascii=False) + "\n" for o in outs))
            (HERE / f"data/predictions/{a.tag}-{split}.json").write_text(json.dumps(r))
