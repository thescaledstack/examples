"""Synthetic task data: customer message -> JSON {intent, order_id, urgent}. Seeded, so every run writes the same files.

Sentences were written by an AI assistant (Claude) and are filled in by code. Three separate sentence pools, so the splits mean something:
  TRAIN   -> train.jsonl, and test_seen.jsonl (same sentences, different greeting / ending / order id)
  VALID   -> valid.jsonl (sentences the model is not trained on, so validation can show overfitting)
  UNSEEN  -> test_unseen.jsonl (each sentence used once, with urgency phrases that appear nowhere in training)
Hard cases on purpose: order requests without an id, product questions that mention an order, "not urgent"
wording, typos and Hinglish."""
import json, pathlib, random, re

SYSTEM = ('You read one customer message and reply with JSON only, exactly these keys: '
          '{"intent": one of "order_status" | "refund" | "cancel_order" | "change_address" | "product_question", '
          '"order_id": the id like "ORD-12345" or null if the message has none, "urgent": true or false}. '
          'urgent is true when the customer asks for speed or says there is a time limit.')

def pool(text):
    return [line.strip() for line in text.strip().splitlines()]

TRAIN = {
"order_status": pool("""
Where is my order {id}?
Can you tell me the status of {id}?
I have not received order {id} yet.
Has {id} shipped?
Tracking for {id} please.
When will order {id} arrive?
What is happening with {id}?
Is {id} out for delivery?
Order {id} is late.
I am still waiting for {id}.
Can I get an update on {id}?
When was {id} dispatched?
{id} says delivered but I got nothing.
Please check where {id} is.
How long until {id} reaches me?
The tracking page for {id} has not changed.
Did you send {id}?
Give me the delivery date for {id}.
Mera order {id} kahan hai?
{id} abhi tak nahi aaya.
wheres my ordr {id}
My order has not arrived yet.
Where is my package?
I ordered last week and nothing has come.
Any update on my delivery?
When will my parcel be here?
I did not get my order.
Is my order on the way?
Can you find out where my stuff is?
The courier never showed up for {id}.
"""),
"refund": pool("""
I want a refund for order {id}.
Please return my money for {id}.
Order {id} arrived broken, refund it.
How do I get a refund on {id}?
Refund {id}, the size is wrong.
I was charged twice for {id}, please refund.
Money back for {id} please.
{id} was damaged, I want my money.
Can you refund {id}?
The item in {id} does not work, refund me.
I returned {id}, where is my refund?
Process a refund for {id}.
I paid for {id} but it never came, refund it.
Please credit the amount of {id}.
Order {id} is defective, I need a refund.
Start the refund for {id}.
{id} is not what I ordered, refund it.
I expect a full refund on {id}.
Mujhe {id} ka refund chahiye.
{id} ke paise wapas karo.
i need refnd for {id}
I want my money back.
How long does a refund take on my last order?
You owe me a refund.
The thing I bought is broken, refund please.
I was billed twice, return the extra amount.
Can I get a refund instead of a replacement?
Why has my refund not arrived?
I sent the item back, please pay me.
Refund the shipping fee on {id}.
"""),
"cancel_order": pool("""
Cancel order {id}.
I need to cancel {id}.
Please stop order {id} before it ships.
I ordered by mistake, cancel {id}.
Can {id} still be cancelled?
Do not send {id}, cancel it.
Cancel {id}, I found it cheaper.
I changed my mind about {id}.
Stop the shipment of {id}.
How do I cancel {id}?
Please withdraw order {id}.
{id} was a duplicate, cancel it.
Cancel my purchase {id}.
Abort order {id}.
I want {id} cancelled.
Remove order {id} from my account.
Do not process {id}.
Kill order {id}.
{id} cancel kar do.
Mera order {id} cancel karna hai.
pls cancle {id}
I want to cancel my order.
Please do not ship what I ordered today.
Cancel the last thing I bought.
I placed the order twice, cancel one.
How can I cancel my subscription order?
Stop my order.
I no longer need the items, cancel everything.
Can I cancel before delivery?
Do not charge me, I am cancelling {id}.
"""),
"change_address": pool("""
Change the delivery address for {id}.
I moved, update the address on {id}.
Send order {id} to my office instead.
The address on {id} is wrong.
Can I edit the shipping address of {id}?
Deliver {id} to a new address.
Update the pin code for {id}.
I typed the wrong street on {id}.
Please ship {id} to my new flat.
Can {id} go to a different city?
Correct the house number on {id}.
Change where {id} is being delivered.
My address changed after ordering {id}.
Use my work address for {id}.
I need a new delivery location for {id}.
The landmark on {id} is missing, add it.
Redirect {id} to my other address.
Fix the postcode on {id}.
{id} ka address badalna hai.
{id} ghar ki jagah office bhejo.
change adress of {id}
I need to change my delivery address.
I gave the wrong address.
Can you update where you are sending my package?
I have shifted to a new house.
My pin code was entered incorrectly.
Send my order somewhere else.
How do I change the shipping address?
The delivery should go to my neighbour.
Please add the floor number for {id}.
"""),
"product_question": pool("""
Is the blue kettle dishwasher safe?
Does this keyboard work with a Mac?
What is the warranty on the monitor?
Do you have the jacket in size L?
Is the charger included with the camera?
How heavy is the office chair?
What colours does the lamp come in?
Is the backpack waterproof?
How long does the speaker battery last?
Can the desk height be adjusted?
Does the phone support fast charging?
What is inside the starter kit?
Is this blender safe for hot liquids?
Are refills available for the pen?
What size is the large suitcase?
Does the watch count steps?
Is assembly needed for the shelf?
Will the case fit the new model?
Before I order, is the kettle made of steel?
Does order {id} include a charger?
What model is the headset in {id}?
Is the item in {id} covered by warranty?
I plan to order the desk, what are its dimensions?
Kya yeh chair adjustable hai?
Is monitor ke saath cable aata hai?
is the mouse wireles?
If I order today, which colours can I pick?
How do I pair the earbuds?
Can I wash the cushion cover?
Which voltage does the heater use?
"""),
}
VALID = {
"order_status": pool("""
Could you look up {id} for me?
Why is {id} taking so long?
Status check on {id}.
I have heard nothing about {id}.
Did my parcel get lost?
Track {id}.
Kab aayega {id}?
I expected the delivery yesterday.
"""),
"refund": pool("""
{id} stopped working, I want the payment returned.
Please reverse the charge for {id}.
Where is the money for {id}?
Refund request for {id}.
I did not like it, give my money back.
Kindly refund the order.
Paisa wapas chahiye {id} ka.
The return is done but no refund.
"""),
"cancel_order": pool("""
I would like to call off {id}.
Cancellation request for {id}.
Do not dispatch {id}.
Please halt my order.
Undo my purchase of {id}.
Order cancel karo {id}.
I clicked buy by accident.
Scratch {id} please.
"""),
"change_address": pool("""
{id} has my old address.
Please amend the destination of {id}.
I want delivery at my parents place for {id}.
The street name is wrong on my order.
Update delivery details for {id}, new address.
Address galat hai {id} par.
Can it be sent to my hostel?
I need it at a different location.
"""),
"product_question": pool("""
Is the toaster easy to clean?
Does the tablet have a memory card slot?
What is the mattress filled with?
Are spare blades sold for the trimmer?
Before ordering, can the fan be wall mounted?
Does {id} come with batteries?
Kitna bada hai yeh table?
How loud is the purifier?
"""),
}
UNSEEN = {
"order_status": pool("""
Any news on parcel {id}?
{id} seems stuck somewhere, can you check?
Kindly trace {id}.
I keep refreshing but {id} has not moved.
What is the ETA for {id}?
Has the warehouse released {id}?
{id}, is it coming this week?
Nothing has reached me for {id}.
Show me the progress of {id}.
The delivery window for {id} has passed.
Where did {id} go?
Am I getting {id} soon?
Ye {id} kidhar atka hai?
Still no sign of {id}.
The rider did not turn up with my package.
My neighbours did not receive it either, where is it?
Could someone confirm my shipment left?
It has been nine days and no parcel.
stauts of {id} pls
I cannot see any tracking number for my order.
"""),
"refund": pool("""
I would like my payment back for {id}.
{id} was a disaster, reimburse me.
Give me the amount for {id} back on my card.
Kindly reimburse {id}.
The quality of {id} is awful, I want my cash.
You took money for {id} and sent nothing, return it.
Credit my account for {id}.
{id} came in pieces, I expect compensation in money.
Please send back what I paid for {id}.
I am due money on {id}.
Reverse the payment on {id}.
The seal was broken on {id}, give the money back.
{id} ka paisa lautao.
I posted the parcel back last week, pay me now.
My bank shows the charge but I returned everything.
Repay me for the faulty lamp.
I overpaid at checkout, send the difference back.
No replacement please, just the money.
refudn my payment for {id}
The coupon was ignored, return the extra I paid.
"""),
"cancel_order": pool("""
Scrap purchase {id}.
I no longer want {id}, call it off.
Kindly void {id}.
{id} should not leave your warehouse.
Pull {id} before dispatch.
Forget about {id}, I will not be taking it.
Drop order {id}.
I am backing out of {id}.
Please terminate {id}.
Do not go ahead with {id}.
{id} rehne do, mat bhejo.
My child placed {id}, please revoke it.
Withdraw my request for {id}.
Put a stop to {id}.
I bought the wrong thing, undo it before it leaves.
Hold on, I do not want that order any more.
Please do not deliver anything to me, I changed my mind.
cancal my oder
Take my last purchase off the books.
There is no need to send the shoes now.
"""),
"change_address": pool("""
{id} needs to go to a different place.
Wrong flat number on {id}, fix where it goes.
Reroute {id} to my parents' home.
I will not be home, drop {id} at my office.
The courier has the old location for {id}.
Swap the shipping destination on {id}.
My society name is misspelt on {id}.
{id} should reach the Pune house, not Mumbai.
Please point {id} to my sister's flat.
We relocated, {id} must follow us.
The gate number is missing on {id}.
{id} ko naye pate par bhejo.
Deliver to reception rather than my door.
I entered my billing address as the delivery one by mistake.
The driver needs a different drop point.
Can the parcel be left at another building?
My pincode got autofilled wrongly.
chnage delivry location for {id}
I am travelling, post it to my hotel.
The locality in my order is incorrect.
"""),
"product_question": pool("""
Can the speaker be used outdoors?
Will the lamp fit a standard socket?
What material is the backpack made of?
Does the router cover two floors?
Is the pan suitable for induction?
How many USB ports does the hub have?
Are the shoes true to size?
Can the printer scan as well?
Is the sofa cover removable?
What is the refresh rate of the screen?
Before I pay, does the bike come assembled?
Is the bottle in {id} leak proof?
Which cable does the device in {id} need?
Kya cooker induction pe chalega?
Is there a left handed version?
Does it support two sim cards?
how big is the frigde
I might order two, do they stack?
Would the curtain block sunlight fully?
What is the maximum load for the ladder?
"""),
}
PREFIX_TRAIN = ["", "", "Hi, ", "Hello team, ", "Quick question: ", "Hey, ", "Good morning. ", "Sorry to bother you, ", "One thing: ", "Dear support, "]
PREFIX_UNSEEN = ["", "", "Hiya. ", "Excuse me, ", "Good evening, ", "To whom it may concern, "]
URGENT_TRAIN = ["This is urgent.", "Please reply ASAP.", "I need this today.", "Do it fast.", "It is an emergency.", "Jaldi karo.",
                "Please hurry.", "I need an answer immediately."]
URGENT_UNSEEN = ["It cannot wait.", "Without any delay.", "I am out of time.", "Time is running out.", "Top priority for me.",
                 "Before noon or it is useless.", "Get on it now.", "Turant dekhiye.", "Every minute counts.", "Treat this as critical.",
                 "I leave in an hour.", "Deadline is tonight.", "Quickly, I beg you.", "This has to happen first thing.", "I cannot lose another day."]
# calm endings, including ones that contain urgency words but mean the opposite
CALM_TRAIN = ["", "", "", "Thanks.", "No rush.", "This is not urgent.", "Whenever you can.", "No hurry at all.", "Not an emergency."]
CALM_UNSEEN = ["", "", "", "Cheers.", "Take your time.", "It need not be done today.", "Nothing pressing.", "Tomorrow is fine, no need to rush."]

def make_row(rng, intent, sentence, prefixes, urgent_words, calm_words):
    oid = f"ORD-{rng.randint(10000, 99999)}" if "{id}" in sentence else None
    urgent = rng.random() < 0.3
    tail = rng.choice(urgent_words) if urgent else rng.choice(calm_words)
    text = (rng.choice(prefixes) + sentence.replace("{id}", oid or "") + " " + tail).strip()
    gold = json.dumps({"intent": intent, "order_id": oid, "urgent": urgent})
    return {"messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}, {"role": "assistant", "content": gold}]}

def make(rng, per_intent, sentences, prefixes, urgent_words, calm_words, taken):
    """per_intent rows for each intent, walking through that intent's sentences in order so all of them are used."""
    rows = {}
    for intent, pool_ in sentences.items():
        order = rng.sample(pool_, len(pool_)); out = []; k = 0
        while len(out) < per_intent:
            r = make_row(rng, intent, order[k % len(order)], prefixes, urgent_words, calm_words); k += 1
            if r["messages"][1]["content"] not in taken:
                taken.add(r["messages"][1]["content"]); out.append(r)
        rows[intent] = out
    # interleave intents, so the first 50 / 100 / 300 rows of train are balanced subsets
    return [rows[i][n] for n in range(per_intent) for i in sentences]

def norm(s):
    return re.sub(r"\W+", " ", s.replace("{id}", " ")).strip().lower()

def check_pools():
    names = {"TRAIN": TRAIN, "VALID": VALID, "UNSEEN": UNSEEN}
    sets = {n: {norm(s) for v in p.values() for s in v} for n, p in names.items()}
    for a in names:
        assert len(sets[a]) == sum(len(v) for v in names[a].values()), f"duplicate sentence inside {a}"
        for b in names:
            assert a == b or not sets[a] & sets[b], f"{a} and {b} share a sentence: {sets[a] & sets[b]}"
    assert not set(URGENT_TRAIN) & set(URGENT_UNSEEN) and not set(PREFIX_UNSEEN) & (set(PREFIX_TRAIN) - {""})

if __name__ == "__main__":
    check_pools()
    rng, taken = random.Random(7), set()
    d = pathlib.Path(__file__).parent / "data"; d.mkdir(exist_ok=True)
    plan = (("train", 120, TRAIN, PREFIX_TRAIN, URGENT_TRAIN, CALM_TRAIN),
            ("valid", 20, VALID, PREFIX_TRAIN, URGENT_TRAIN, CALM_TRAIN),
            ("test_seen", 20, TRAIN, PREFIX_TRAIN, URGENT_TRAIN, CALM_TRAIN),
            ("test_unseen", 20, UNSEEN, PREFIX_UNSEEN, URGENT_UNSEEN, CALM_UNSEEN))
    for name, per_intent, sentences, prefixes, urgent_words, calm_words in plan:
        rows = make(rng, per_intent, sentences, prefixes, urgent_words, calm_words, taken)
        (d / f"{name}.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
        print(name, len(rows), "rows,", sum(len(v) for v in sentences.values()), "sentences in pool")
    (d / "test.jsonl").write_text((d / "test_seen.jsonl").read_text())  # mlx_lm expects test.jsonl
