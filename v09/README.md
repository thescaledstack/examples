# v09: train a tiny model from scratch, then fine-tune a real one

Demo for The Scaled Stack L9 (`scripts/v09-train-and-finetune-llm-on-macbook.md`). Results: [BENCHMARK.md](BENCHMARK.md).

```bash
python3 make_data.py   # writes data/ (seeded)
python3 score.py       # scorer self-check
python3 baseline.py    # keyword baseline, no model
python3 scratch.py 0   # tiny character model from scratch (needs numpy)
python3 knobs.py       # context / size / learning-rate experiments (about 2 minutes)
```
Fine-tuning (needs `pip install "mlx-lm[train]"` in a venv and the model in `models/qwen2.5-0.5b-4bit`, about 290 MB from Hugging Face):
```bash
python -I predict.py prompt                       # choose prompt settings on new sentences only
python -I predict.py run fewshot10 --shots 10
python -m mlx_lm lora --model models/qwen2.5-0.5b-4bit --train --data data --num-layers 16 --batch-size 4 --iters 600 --mask-prompt --save-every 100 --adapter-path adapters/full
python -I predict.py run ft600 --adapter adapters/full
python -I smart_prompt.py                          # the strongest prompt-only baseline we found
python -I experiments.py                          # seeds, training size, variety, steps (about 1 hour)
```
