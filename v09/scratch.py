"""Part 1: a tiny character model trained from scratch (numpy only, manual backprop) on the customer messages.
Predict the next character from the previous 8. Shows the whole training loop: forward, loss, backward, update."""
import json, os, sys, time, pathlib, numpy as np

SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 0
rng = np.random.default_rng(SEED)
text = "".join(json.loads(l)["messages"][1]["content"] + "\n" for l in open(pathlib.Path(__file__).parent / "data/train.jsonl"))
chars = sorted(set(text)); idx = {c: i for i, c in enumerate(chars)}; V = len(chars)
data = np.array([idx[c] for c in text]); CTX, EMB, HID, BATCH, STEPS = int(os.getenv("CTX", 8)), 24, int(os.getenv("HID", 192)), 128, int(os.getenv("STEPS", 12000))
LR = float(os.getenv("LR", 0.003))
X = np.lib.stride_tricks.sliding_window_view(data[:-1], CTX); Y = data[CTX:]
new_text = "".join(json.loads(l)["messages"][1]["content"] + "\n" for l in open(pathlib.Path(__file__).parent / "data/valid.jsonl"))
assert set(new_text) <= set(chars), "valid.jsonl has a character the model has never seen"
new_ids = np.array([idx[c] for c in new_text])
NX = np.lib.stride_tricks.sliding_window_view(new_ids[:-1], CTX); NY = new_ids[CTX:]   # sentences never trained on
split = int(0.9 * len(Y)); tr, va = slice(0, split), slice(split, None)
P = [rng.normal(0, 0.1, (V, EMB)), rng.normal(0, 0.1, (CTX * EMB, HID)), np.zeros(HID), rng.normal(0, 0.01, (HID, V)), np.zeros(V)]
E, W1, b1, W2, b2 = P

def forward(x):
    e = E[x].reshape(len(x), -1); h = np.tanh(e @ W1 + b1); z = h @ W2 + b2
    z -= z.max(1, keepdims=True); p = np.exp(z); p /= p.sum(1, keepdims=True)
    return e, h, p

def loss(x, y):
    p = forward(x)[2]
    return float(-np.log(p[np.arange(len(y)), y] + 1e-12).mean())

def sample(n=160, seed=1):
    r = np.random.default_rng(seed); ctx = [idx["\n"]] * CTX; out = ""
    for _ in range(n):
        p = forward(np.array([ctx]))[2][0]; c = int(r.choice(V, p=p / p.sum()))
        out += chars[c]; ctx = ctx[1:] + [c]
    return out

params = sum(a.size for a in P)
print(f"chars {len(text):,}  vocabulary {V}  parameters {params:,}")
print(f"step 0  new-sentence loss {loss(NX, NY):.3f}  (random guess = {np.log(V):.3f})")
print("sample at step 0:", repr(sample(80)))
m = [np.zeros_like(a) for a in P]; v = [np.zeros_like(a) for a in P]; train_time = 0.0; curve = []
trX, trY = X[tr][::5], Y[tr][::5]                                        # a fixed sample of the training text
for step in range(1, STEPS + 1):
    t0 = time.perf_counter()
    i = rng.integers(0, split, BATCH); x, y = X[i], Y[i]
    e, h, p = forward(x)
    d = p; d[np.arange(BATCH), y] -= 1; d /= BATCH                      # gradient of the loss w.r.t. the logits
    dh = (d @ W2.T) * (1 - h * h); de = dh @ W1.T
    dE = np.zeros_like(E); np.add.at(dE, x, de.reshape(BATCH, CTX, EMB))
    grads = [dE, e.T @ dh, dh.sum(0), h.T @ d, d.sum(0)]
    for k, (a, g) in enumerate(zip(P, grads)):                          # Adam update
        m[k] = 0.9 * m[k] + 0.1 * g; v[k] = 0.999 * v[k] + 0.001 * g * g
        a -= LR * (m[k] / (1 - 0.9 ** step)) / (np.sqrt(v[k] / (1 - 0.999 ** step)) + 1e-8)
    train_time += time.perf_counter() - t0                              # measuring the loss is not counted
    if step % 100 == 0:
        curve.append((step, loss(trX, trY), loss(X[va], Y[va]), train_time, loss(NX, NY)))
    if step in (100, 500, 1000, 3000, 6000, STEPS):
        print(f"step {step}  train {loss(trX, trY):.3f}  same-sentences {loss(X[va], Y[va]):.3f}  new-sentences {loss(NX, NY):.3f}  after {train_time:.1f} s")
        print("  sample:", repr(sample(80)))
end = curve[-1]
for label, col in (("same", 2), ("new", 4)):
    best = min(curve, key=lambda c: c[col])
    print(f"RESULT seed={SEED} {label}: best={best[col]:.3f} step={best[0]} train_there={best[1]:.3f} secs={best[3]:.1f} final={end[col]:.3f} final_train={end[1]:.3f} total={end[3]:.1f}")
if not any(k in os.environ for k in ("CTX", "HID", "LR", "STEPS")):
    (pathlib.Path(__file__).parent / f"data/curve_seed{SEED}.json").write_text(json.dumps(curve))
