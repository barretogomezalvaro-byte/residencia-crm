# AI log

How I used AI (Claude, by Anthropic) to build this CRM: which prompts led to the decisions that mattered,
which outputs I rejected or changed, and why.

## What I asked for

I asked Claude to help me turn a business I know (student housing in Madrid) into a working CRM: to propose
the sources, the identity rule and the data model, to write the SQL, the invented data and the app, and to
explain each step so I could set up Supabase and Vercel myself. Every decision about what a customer is, how
two records become one person and who we market to was discussed first and decided by me.

## What it got confidently wrong, and how I caught it

The AI proposed, with total confidence, that the same phone plus the same surname or birth date meant the same
person. I caught it because I have brothers and sisters: in a family, the siblings often give the same family
mobile, and they always share the surname. With that rule, two siblings living in the residence would have
become one resident, with one consent and one history. I changed it to the same phone plus the same first name.
The test on the invented data confirms it: 6 pairs of siblings share a phone, and all 6 are kept apart.

## What I did by hand

I created the Supabase project and ran the three SQL files myself in the SQL editor. I connected the app in
Vercel, and set the two connection values as "Config" and not "Secret", because the publishable key is meant
to be public and the security is in the database rules. Then I checked that the numbers in the app were
exactly the same as in the test, that a segment export had the same number of people as its count (65), and
that the app opens on my phone in a private window with no login.

## One thing I learned

A CRM like this takes time to do well. It is not the easiest thing in the world, but it is a process where
you learn a lot, and the hard part is not the code: it is deciding what a customer is.

## Decisions where I overruled or changed the AI

| # | Date | What the AI proposed | What I decided | Why |
|---|------|----------------------|----------------|-----|
| 1 | 4 Dec 2026 | Place the residence in Salamanca or Granada, to link it to my student-housing business case | Madrid | It is where I live and the Spanish city I know best. It has grown a lot, it has the strongest pull for international students, and students from all over Spain come to study here. |
| 2 | 4 Dec 2026 | Model the parents who pay as their own records in the CRM (a `person_relations` table linking student and payer) | Parents are only an attribute of the stay (who pays), not people in the CRM | Very often the student pays, with money from the parents. Parents are never residents and we never market to them, so a separate identity for them adds complexity without a use. |
| 3 | 4 Dec 2026 | Identity rule 2: same phone **and** same surname or birth date means the same person | Same phone **and** same first name | Brothers and sisters often give the family mobile and share the surname, so the AI's first rule would have merged siblings into one resident. Requiring the first name keeps them apart. |
| 4 | 4 Dec 2026 | I first wanted to merge a portal lead without a phone with a web application automatically when the full name and move-in date match | Send it to an internal review queue | I had understood "review" as contacting the student. It is an internal check by staff. Almost everybody moves in on 1 September, so two people with a common name would be merged into one. |
| 5 | 12 Dec 2026 | My first audience was only "residents in their last term who have not renewed". The AI added two segments from the activation menu: priority room booking for the top 10% by value (no discount), and a conversion sequence for applicants who never signed (the only place for a discount) | Keep all three: the renewal journey plus the two segments | I thought about each one on its own and they make sense for a residence: we take every potential resident into account without taking anyone for granted or repeating messages, and the discount only goes where it is needed. |
| 6 | 12 Dec 2026 | In the invented data, make residents who renew come to more residence events | Accepted | Residents who renew have a longer-term view of their life in the residence, so they go to activities to integrate fully, because they are and will keep being part of that community. |
