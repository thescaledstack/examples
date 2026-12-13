"""Fine-tuning experiments. Every run is scored with predict.py on all three tests; results go to data/predictions/<tag>-<split>.json.
  seeds:   the main setting (600 rows, 300 iterations) with seeds 1 and 2 (seed 0 = checkpoint 300 of the full run)
  size:    50 / 100 / 300 training rows (first N rows of train.jsonl, balanced by intent)
  variety: 600 rows but only 5 different sentences per intent
  steps:   checkpoints at 25 / 50 / 75 iterations (100, 200, 300 ... come from the full run)"""
import json, pathlib, random, shutil, subprocess, sys, time
HERE = pathlib.Path(__file__).resolve().parent
sys.path.append(str(HERE))
import make_data as md
PY = sys.executable

def data_dir(name, train_lines):
    d = HERE / f"data/variants/{name}"; d.mkdir(parents=True, exist_ok=True)
    (d / "train.jsonl").write_text("".join(train_lines))
    for f in ("valid.jsonl", "test.jsonl"):
        shutil.copy(HERE / "data" / f, d / f)
    return d

def train(tag, data, iters, seed=0, save_every=100):
    out = HERE / f"adapters/{tag}"; t0 = time.time()
    r = subprocess.run([PY, "-I", "-m", "mlx_lm", "lora", "--model", str(HERE / "models/qwen2.5-0.5b-4bit"), "--train", "--data", str(data),
                        "--fine-tune-type", "lora", "--num-layers", "16", "--batch-size", "4", "--iters", str(iters), "--mask-prompt", "--seed", str(seed),
                        "--steps-per-report", "50", "--steps-per-eval", "100", "--val-batches", "25", "--save-every", str(save_every),
                        "--adapter-path", str(out)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr[-800:]
    print(f"TRAINED {tag}: iters={iters} seed={seed} wall={time.time() - t0:.0f}s", flush=True)
    return out

def score_adapter(tag, adapter):
    r = subprocess.run([PY, "-I", str(HERE / "predict.py"), "run", tag, "--adapter", str(adapter)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr[-800:]
    print("\n".join(l for l in r.stdout.splitlines() if "strict exact" in l), flush=True)

def checkpoint(tag, source, step):
    d = HERE / f"adapters/{tag}"; d.mkdir(parents=True, exist_ok=True)
    shutil.copy(source / f"{step:07d}_adapters.safetensors", d / "adapters.safetensors")
    shutil.copy(source / "adapter_config.json", d / "adapter_config.json")
    return d

if __name__ == "__main__":
    lines = (HERE / "data/train.jsonl").read_text().splitlines(keepends=True)
    score_adapter("ft300-seed0", checkpoint("ft300-seed0", HERE / "adapters/full", 300))
    for seed in (1, 2):
        score_adapter(f"ft300-seed{seed}", train(f"ft300-seed{seed}", HERE / "data", 300, seed))
    for n in (50, 100, 300):
        score_adapter(f"rows{n}", train(f"rows{n}", data_dir(f"rows{n}", lines[:n]), 300))
    # variety: same number of rows, far fewer distinct sentences
    rng = random.Random(7); few = {i: s[:5] for i, s in md.TRAIN.items()}
    rows = md.make(rng, 120, few, md.PREFIX_TRAIN, md.URGENT_TRAIN, md.CALM_TRAIN, set())
    score_adapter("variety5", train("variety5", data_dir("variety5", [json.dumps(r, ensure_ascii=False) + "\n" for r in rows]), 300))
    short = train("short", HERE / "data", 75, save_every=25)
    for step in (25, 50, 75):
        score_adapter(f"iter{step}", checkpoint(f"iter{step}", short, step))
    for step in (200, 400):
        score_adapter(f"iter{step}", checkpoint(f"iter{step}", HERE / "adapters/full", step))
    print("DONE", flush=True)
