// Run with a TZ env var. Prints raw results for that timezone.
const tz = process.env.TZ, p = (k, v) => console.log(`[TZ=${tz}] ${k} = ${v}`);
const IST = d => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// (1) local "00:30 on Dec 15" built from local fields
const d = new Date(2026, 11, 15, 0, 30);
p('1 toISOString().slice(0,10)', d.toISOString().slice(0, 10));
p('1 toString()', d.toString());
// (2) the fix: format in an explicit zone
p('2 toLocaleDateString(en-CA, Asia/Kolkata)', IST(d));

// (3) 48 half-hour steps from IST midnight 2026-12-15 (= 2026-12-14T18:30:00Z)
const t0 = Date.UTC(2026, 11, 14, 18, 30);
let diff = 0;
for (let i = 0; i < 48; i++) {
  const x = new Date(t0 + i * 30 * 60000);
  if (x.toISOString().slice(0, 10) !== IST(x)) diff++;
}
p('3 steps where UTC date != IST date (of 48)', diff);
p('3 hours = steps * 0.5', diff * 0.5);

// (4) date-only vs date-time string
const a = new Date('2026-12-15'), b = new Date('2026-12-15T00:00:00');
p('4 date-only getDate()', a.getDate());
p('4 date-only toString()', a.toString());
p('4 date-time getDate()', b.getDate());
p('4 date-time toString()', b.toString());

// (5) daily report key for an event at 00:30 IST on Dec 15 (= 2026-12-14T19:00:00.000Z)
const ev = new Date('2026-12-15T00:30:00+05:30');
const pad = n => String(n).padStart(2, '0');
const keyLocal = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
const keyStartOfDay = x => { const s = new Date(x); s.setHours(0, 0, 0, 0); return s.toISOString().slice(0, 10); };
p('5 instant', ev.toISOString());
p('5 key local getters (laptop style)', keyLocal(ev));
p('5 key startOfDay().toISOString().slice(0,10)', keyStartOfDay(ev));
p('5 key fix: en-CA + timeZone Asia/Kolkata', IST(ev));
