# AI log

How I used AI (Claude, by Anthropic) to build this CRM: which prompts led to the decisions that mattered,
which outputs I rejected or changed, and why.

| # | Date | What the AI proposed | What I decided | Why |
|---|------|----------------------|----------------|-----|
| 1 | 4 Dec 2026 | Place the residence in Salamanca or Granada, to link it to my student-housing business case | Madrid | It is where I live and the Spanish city I know best. It has grown a lot, it has the strongest pull for international students, and students from all over Spain come to study here. |
| 2 | 4 Dec 2026 | Model the parents who pay as their own records in the CRM (a `person_relations` table linking student and payer) | Parents are only an attribute of the stay (who pays), not people in the CRM | Very often the student pays, with money from the parents. Parents are never residents and we never market to them, so a separate identity for them adds complexity without a use. |
