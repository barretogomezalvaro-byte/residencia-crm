# AI log

How I used AI (Claude, by Anthropic) to build this CRM: which prompts led to the decisions that mattered,
which outputs I rejected or changed, and why.

| # | Date | What the AI proposed | What I decided | Why |
|---|------|----------------------|----------------|-----|
| 1 | 4 Dec 2026 | Place the residence in Salamanca or Granada, to link it to my student-housing business case | Madrid | It is where I live and the Spanish city I know best. It has grown a lot, it has the strongest pull for international students, and students from all over Spain come to study here. |
| 2 | 4 Dec 2026 | Model the parents who pay as their own records in the CRM (a `person_relations` table linking student and payer) | Parents are only an attribute of the stay (who pays), not people in the CRM | Very often the student pays, with money from the parents. Parents are never residents and we never market to them, so a separate identity for them adds complexity without a use. |
| 3 | 4 Dec 2026 | Identity rule 2: same phone **and** same surname or birth date means the same person | Same phone **and** same first name | Brothers and sisters often give the family mobile and share the surname, so the AI's first rule would have merged siblings into one resident. Requiring the first name keeps them apart. |
| 4 | 4 Dec 2026 | I first wanted to merge a portal lead without a phone with a web application automatically when the full name and move-in date match | Send it to an internal review queue | I had understood "review" as contacting the student. It is an internal check by staff. Almost everybody moves in on 1 September, so two people with a common name would be merged into one. |
