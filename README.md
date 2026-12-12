# REB CRM · Residencias Estudiantiles Barreto

**Live app:** https://residencia-crm-lilac.vercel.app (no login)

A CRM for **REB**, a fictional 120-room student residence in Madrid. Every name, email and phone in this project is invented.

Individual project · Data Driven Marketing · ESIC University · 2026-27 · Álvaro Barreto

---

## The problem

A student reaches REB in three ways, and each one has its own idea of who that student is:

| Source | What it knows | What it lacks |
|---|---|---|
| **Web applications** | Name, email, phone, university, room, rent, who pays, email consent | Nothing from before or after the application |
| **Housing portals** (Spotahome, Uniplaces, HousingAnywhere) | Name, move-in date, often a phone | The real email: the portal gives a one-off relay address |
| **Front desk** | Check-ins, events, tours, incidents, check-outs | Any email at all; names typed by hand, often "SURNAME, NAME" |

So nobody at REB could answer three simple questions: **who renews, which portal brings people who actually move in, and who comes to events.** And tomorrow's most valuable audience, residents in their last term who have not renewed yet, could not be built without someone spending a day in spreadsheets.

## What the CRM does

1. Gives every person **one REB ID** (`REB-000123`), minted by the CRM, never taken from a source.
2. Keeps **prospects and residents in the same table**, with a lifecycle stage computed from the data: `lead → applicant → resident → renewing → alumni`.
3. Keeps the **source data untouched**. A source row reaches a person only through one link table, which records *how* it was matched.
4. Answers the three questions on the overview page, live.
5. Builds **audiences as rules** (saved as JSON), counted live, with **consent and a usable email enforced underneath every audience**, and exports them as a CSV with four fields only: REB ID, first name, email, stage.

Who pays (the student, the family or a scholarship) is recorded on each **stay**. Parents are never people in the CRM: they never live here and REB never markets to them.

## The model in one picture

```
  web applications ─┐
  portal leads ─────┼──<  contact_source_link  >──  contact (REB-000123)  ──<  contact_identifier
  front desk ───────┘     one row per source row      │  lifecycle, consent      every email / phone seen
     (raw, untouched)     pass · method · score        │
                                                       ├──< stay          one signed contract per year: room, rent, who pays
                                                       ├──< interaction   every application, enquiry, check-in, event, tour
                                                       ├──  review_queue  possible duplicates a person must decide on
                                                       └──  merged_into   a merged record is kept, pointing at the survivor
  contact_profile (derived attributes) ──> audience_base (consent + usable email) ──> segment (JSON rule, live count)
```

Full page with keys and cardinality: *Data model* in the app.

## The identity rule

Each source row goes through five passes; the first one that matches wins. Web applications go first, then portal leads, then the front desk.

1. **Same email** → same person. Portal relay emails never count.
2. **Same phone + same first name** → same person. Siblings share the family mobile, not the first name.
3. **Front desk with no phone: same full name + the room that person holds this academic year** → same person.
4. **No email and no phone, same full name + same move-in date** → *not* merged. A separate record is created and sent to a review queue; a person decides.
5. **Otherwise, a new person** — only if the row has a usable email or phone, or is a named portal enquiry. Anything else stays unresolved and is counted.

Before matching, every value is cleaned (emails lower-cased, phones to +34…, accents removed, "SURNAME, NAME" turned round). A value that cannot be cleaned becomes empty: the CRM never guesses.

**What it refuses to merge:** siblings with the same family phone; two people with a common name who both move in on 1 September; portal enquiries by their relay email.

When a reviewer approves a match, the second record is **kept**, marked `merged_into` the survivor, so its old ID still resolves.

## The numbers (12 Dec 2026)

**Rows taken by each pass** (1,678 source rows)

| Pass | Rule | Rows |
|---|---|---|
| 1 | Same email | 86 |
| 2 | Same phone + first name (or room) | 805 |
| 3 | Front desk: name + room + year | 389 |
| 4 | Sent to review | 31 |
| 5 | New person | 362 |
| – | Unresolved | 5 |

Running it again attaches 0 rows and creates 0 people.

**Human review.** Of the 31 records sent to review, I approved 3 (same nationality, and the portal enquiry came a few months before the web application) and rejected 2 (a German and a Mexican enquiry with the same name as a Spanish resident). 26 are still open. The 3 approved records are kept, marked `merged_into` the surviving person.

**Data quality** (390 people)

| Number | Value |
|---|---|
| Usable email | 275 of 390 people (70.5%) |
| Email consent | 193 of 390 people (49.5%) |
| Duplicates merged | 1,283 of 1,673 linked rows were attached to someone who already existed (76.7%) |
| Unresolved source rows | 5 of 1,678 |
| No interaction in 24 months | 8 of 390 people |
| Reachable on no channel | 55 of 390 people (portal leads who never left a phone) |

**Checked against the truth.** The data generator writes down the real person behind every row (`data/ground_truth.csv`). Against it: **0 CRM records mix two different people**; 27 of the 31 review items really are the same person and 4 are look-alikes the rule was right not to merge. Details, before the human review, in [`data/EVALUATION.md`](data/EVALUATION.md); the defects injected on purpose are listed in [`data/DEFECTS.md`](data/DEFECTS.md).

## Activation plan

| | Audience | What REB does |
|---|---|---|
| Segment A | Top 10% by contracted rent, current residents, not yet re-applied | Priority room booking for 2027-28. No discount. |
| Segment B | Applied with consent, never signed, heard from in the last 18 months | Conversion sequence; the only audience where a discount is justified |
| Journey | Residents of 2026-27 who have not applied for 2027-28, from 1 Feb 2027 | Three renewal emails; exits on application; excludes recent incidents and segment A; fixed 10% control group by REB ID; success = +5 points in renewal applications by 31 Mar 2027 |

Full specification in the app, under *Activation plan*.

A saved segment stores the **rule**, not the list: reopening it runs it again, so the count changes as people apply, renew or leave. The CSV export has four fields only: REB ID (to trace any row back), first name (to personalise), email (the channel) and lifecycle stage (to choose the message). Phone, birth date, nationality, rent and who pays stay inside the CRM: a campaign does not need them, and every extra field is extra risk if the file leaks.

## What I would build next

1. **Ask for consent at the front desk**, at check-in. Reception sees every resident, but today only the web form collects consent, so half the base cannot be emailed.
2. **A review screen for staff** with approve and reject buttons and a login, instead of doing it in the database.
3. **Import the real portal exports and the booking system** on a schedule, so the CRM updates itself every night.
4. **Measure the renewal journey** against its control group in March 2027 and keep it only if it adds renewals.

## How it is built

- **Next.js + TypeScript + Tailwind**, deployed on **Vercel**; **Supabase** (Postgres) for the data.
- The app uses only the public anon key. It can read and save segments; it cannot change people or approve merges (database permissions in `supabase/schema.sql`, section 10).
- All identity logic is in SQL, in one file a marketer can read top to bottom: [`supabase/schema.sql`](supabase/schema.sql).

### Rebuild it from scratch

1. `python3 scripts/generate_data.py` — writes the invented CSVs, `DEFECTS.md` and the ground truth (fixed seed, same data every time).
2. `python3 scripts/build_seed.py` — turns the CSVs into `supabase/seed.sql`.
3. In the Supabase SQL editor run, in order: `supabase/schema.sql`, `supabase/seed.sql`, `supabase/resolve.sql`.
4. `node scripts/test_resolution.mjs` — runs the same SQL in an in-memory Postgres and scores it against the ground truth.
5. In Vercel set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## AI use

Built with Claude (Anthropic) for code, SQL and data generation. Every decision where I overruled it is in [`docs/ai-log.md`](docs/ai-log.md) and on the *AI log* page.
