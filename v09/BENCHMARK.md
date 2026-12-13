# v09 benchmark: a tiny model from scratch, and what the task needs

Measured 2026-12-12 on one Mac (Apple M4, 16 GB), Python 3.13, numpy only. Part 1 uses numpy only; Part 2 (section 5) uses mlx-lm.

## 1. Data (`python3 make_data.py`, seeded)
Sentences written by an AI assistant (Claude), filled in by code: 150 training sentences (30 per intent), 40 validation sentences, 100 hard-test sentences.
Rows: train 600, valid 100 (NEW sentences, ordinary wording), test_seen 100 (the TRAINING sentences with a different greeting, ending or id), test_unseen 100 (NEW sentences, each once, written to avoid the obvious words such as "refund" and "cancel", with urgency phrases that never appear in training: call it the HARD test). `check_pools()` asserts the three sentence pools do not overlap. Synthetic data, one AI author: real customers write messier text.

## 2. Keyword baseline (`python3 baseline.py`, no model; rules written from the TRAIN sentences)
| split | exact match | intent | order id | urgent | urgent if always false |
|---|---|---|---|---|---|
| test_seen (training sentences) | 91% | 91% | 100% | 100% | 69% |
| valid (new, ordinary wording) | 55% | 55% | 100% | 100% | 63% |
| test_unseen (new, hard wording) | 21% | 38% | 100% | 61% | 70% |
The seen test can largely be passed by keyword matching. Note the hard set's urgent score is worse than always answering false.

## 3. Tiny character model from scratch (`python3 scratch.py SEED`)
34,457 characters, vocabulary 65, 51,161 parameters, context 8, hidden 192, batch 128, Adam lr 0.003. First 90% of the training text trains. Two tests: SAME = the last 10% (same 150 sentences, other greeting/ending/id); NEW = valid.jsonl (sentences never trained on). Time excludes loss measurement.
Step 0 loss 4.174 = ln(65) = 4.174 (random guess).
| seed | SAME best (step) | SAME at 12,000 | NEW best (step) | NEW at 12,000 | train at 12,000 |
|---|---|---|---|---|---|
| 0 | 0.537 (3,600) | 0.699 | 1.471 (800) | 2.477 | 0.234 |
| 1 | 0.535 (3,200) | 0.694 | 1.474 (900) | 2.488 | 0.230 |
| 2 | 0.537 (2,700) | 0.706 | 1.464 (800) | 2.477 | 0.227 |
| median | **0.537 (3,200)** | **0.699** | **1.471 (800)** | **2.477** | 0.230 |
Training loss keeps falling while both held-out losses rise: overfitting, far stronger on new sentences (at 12,000 steps NEW 2.48 is worse than the 1.51 it had at 500 steps, seed 0). About 0.4 s to the best NEW point, 6.1 s for 12,000 steps. Part of the SAME-loss rise is the random order-id digits, which cannot be predicted.
The training text has no `{` and no `"` (it is customer messages only), so this model cannot write the JSON answer.

## 4. One setting at a time (`python3 knobs.py`, 3 seeds, median; 6,000 steps unless stated)
| setting | parameters | NEW best (step) | NEW at end | SAME best (step) | SAME at end |
|---|---|---|---|---|---|
| context 2 | 23,513 | 1.658 (3,400) | 1.696 | 1.367 (5,800) | 1.374 |
| context 4 | 32,729 | **1.399** (1,500) | 1.753 | 0.662 (5,700) | 0.684 |
| context 8 | 51,161 | 1.471 (800) | 2.110 | **0.537** (3,200) | 0.601 |
| context 16 | 88,025 | 1.573 (400) | 2.749 | 0.579 (1,700) | 0.798 |
| hidden 48 | 14,009 | **1.410** (1,100) | 2.076 | 0.575 (5,800) | 0.584 |
| hidden 192 | 51,161 | 1.471 (800) | 2.110 | **0.537** (3,200) | 0.601 |
| hidden 768 | 199,769 | 1.620 (300) | 2.119 | 0.612 (5,200) | 0.631 |
| lr 0.03 | 51,161 | 2.124 (100) | 4.019 | 1.503 (1,100) | 1.731 |
| lr 0.003 | 51,161 | 1.471 (800) | 2.110 | **0.537** (3,200) | 0.601 |
| lr 0.0003 | 51,161 | **1.397** (6,000) | 1.398 | 0.953 (6,000, still falling) | 0.953 |
| lr 0.0003, 30,000 steps | 51,161 | 1.388 (7,000) | 1.945 | 0.480 (20,900) | 0.492 |
| hidden 768, lr 0.0003, 20,000 steps | 199,769 | 1.512 (2,600) | 2.046 | 0.496 (18,400) | 0.508 |
Which setting "wins" depends on the test: on SAME text context 8 and hidden 192 look best; on NEW sentences context 4 and hidden 48 are slightly better, and the slower learning rate (run long enough) is best on both. One tiny dataset: do not generalise to large models. These knob choices were read off the NEW set itself, so NEW is a comparison set here, not a final untouched test.

## 5. Fine-tuning a real model (2026-12-13, M4 16 GB; mlx-lm 0.32.2, mlx 0.32.5)
Model `mlx-community/Qwen2.5-0.5B-Instruct-4bit` (276 MB on disk, Apache-2.0). QLoRA: base weights 4-bit and frozen, LoRA on 16 layers, rank 8: 2.933M of 494.033M parameters trained (0.594%). Batch 4, learning rate 1e-5 (tool default), `--mask-prompt`. Greedy decoding everywhere. Score = exact match of all three fields, JSON only (strict and lenient scoring gave the same numbers). Part of the runs were on battery, so treat times as rough.

| method | seen | new | hard |
|---|---|---|---|
| keyword script (no model) | 91 | 55 | 21 |
| model, no examples | 50 | 31 | 20 |
| model, 10 fixed examples in the prompt | 52 | 39 | 35 |
| model, rules + 20 most similar examples (`smart_prompt.py`, 0.64 to 0.74 s per message) | 91 | 80 | 50 |
| fine-tuned, 300 iterations (median of 3 seeds) | **100** | **95** | **77** (73 to 82) |

Simple prompt settings (plain or with intent definitions; 0, 5, 10, 20 examples) were chosen on the new-sentence set only; best was the plain prompt with 10 examples. A reviewer then pushed prompting much further (over 40 variants, chosen on the same set): explicit field rules plus, for each message, the 20 most similar training messages. That reviewer could read the whole project, so its hard score may flatter prompting a little.
- With 10 examples the prompted model invented an order id for 4 of 42 hard messages that had none; all 4 ids were copied from the examples in the prompt.
- Training: 600 iterations took 9 minutes, 300 about 5 minutes, 75 under 1.5 minutes. Peak memory 2.47 GB. Adapter file 11.8 MB. Answering one message: about 0.15 s (no examples), 0.35 s (10 examples), 0.3 s (fine-tuned).

Steps (seed 0): 25: 67/57/48; 50: 93/80/66; 75: 99/88/65; 100: 97/92/78; 200: 100/95/78; 300: 100/95/82; 400: 100/95/82; 600: 100/95/82. No drop in score up to 600 iterations even though training loss reached 0.000.
Training rows (300 iterations, seed 0): 50: 86/78/70; 100: 97/85/77; 300: 100/93/74; 600: see the median above.
Variety: 600 rows but only 5 sentences per intent: 94/84/74.
Seeds differ by up to 9 points on the hard set, so single-seed differences smaller than that are noise.

## 6. Limits and what is NOT a finding
- `valid` ("new") has new sentence bodies but the TRAINING greetings and urgency endings, so its urgent score says nothing about new urgency wording. The hard set has new ones.
- The fine-tuned model learned the training urgency phrases: a reviewer swapped the hard set's endings for training phrases and its exact score went from 77-82 to 92-93. Intent on new sentences (about 90%) is the part that holds up.
- Seeds differ by up to 9 points on the hard set. Do NOT present as trends: the hard-set differences among 50 / 100 / 300 / 600 rows, variety 5, or among 100 to 600 iterations. Iterations 100 to 600 are checkpoints of one run.
- Solid: fine-tuned vs any prompt and vs keywords; 25 iterations vs 50 or more; on new sentences 50 and 100 rows below 600 (single seed each). The size runs also change the number of distinct sentences and epochs.
- One small model, one synthetic task with AI-written sentences, one Mac, partly on battery. Real messages are messier.
