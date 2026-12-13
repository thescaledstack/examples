"""A keyword baseline, written from the TRAIN sentences only. It shows how much of the task needs no model at all."""
import json, pathlib, re
from score import score

RULES = [("cancel_order", r"cancel|cancle|stop|do not send|abort|withdraw|kill|do not process|do not ship"),
         ("refund", r"refund|refnd|money|paise|billed|charged|credit|pay me"),
         ("change_address", r"address|adress|pin ?code|postcode|redirect|shifted|moved|ship .* to|deliver .* to|somewhere else|neighbour|floor number"),
         ("order_status", r"where|status|shipped|tracking|arrive|deliver|late|waiting|update|dispatched|courier|kahan|aaya|parcel|on the way|did not get")]
URGENT = r"urgent|asap|today|fast|emergency|jaldi|hurry|immediately"
CALM = r"not urgent|not an emergency|no hurry|no rush"

def predict(text):
    t = text.lower()
    intent = next((name for name, rx in RULES if re.search(rx, t)), "product_question")
    oid = re.search(r"ORD-\d{5}", text)
    urgent = bool(re.search(URGENT, re.sub(CALM, "", t)))
    return json.dumps({"intent": intent, "order_id": oid.group(0) if oid else None, "urgent": urgent})

for split in ("test_seen", "valid", "test_unseen"):
    rows = [json.loads(l)["messages"] for l in open(pathlib.Path(__file__).parent / f"data/{split}.jsonl")]
    r = score([json.loads(m[2]["content"]) for m in rows], [predict(m[1]["content"]) for m in rows])
    calm = 100 * sum(not json.loads(m[2]["content"])["urgent"] for m in rows) / len(rows)
    print(split, json.dumps(r), "| always answering urgent=false would score", calm)
