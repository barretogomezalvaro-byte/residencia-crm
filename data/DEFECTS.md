# Injected defects (ground truth)

Written by `scripts/generate_data.py` (seed 20261204). All data is invented.

| Source | Rows |
|---|---|
| web_applications | 400 |
| portal_leads | 199 |
| frontdesk | 1294 |
| **total source rows** | **1893** |

**Real people behind those rows: 356.** The CRM should end with a number close to this, and every gap is explained by the defects below.

| Defect injected | Count |
|---|---|
| siblings sharing phone and surname (must NOT be merged) | 6 |
| web emails in mixed case or with spaces | 96 |
| returning residents who re-applied with a different (university) email | 36 |
| renewal applications for 2027-28 already submitted | 22 |
| web double submissions (same content, new application_id) | 9 |
| web rows with an empty email | 7 |
| web rows with an invalid email (no domain ending) | 6 |
| web rows with an empty phone | 8 |
| portal leads: every email is a one-off relay address (never usable for matching) | 199 |
| portal leads without phone for people who also applied on the web (same name and move-in date -> review queue) | 27 |
| portal-only people who enquired on two portals (same phone) | 20 |
| false friends: different person, same full name and move-in date as a resident, no phone (must NOT be merged) | 4 |
| front desk names with accents dropped | 137 |
| front desk rows with no phone (identifiable only by room + name + academic year, or not at all) | 568 |
| front desk names written "SURNAME, NAME" in capitals | 316 |
| front desk rows with the phone typed into the name field and the phone column empty | 7 |

Phones are written in five formats (+34 612 345 678 · 612345678 · 0034 612-345-678 · (+34) 612 34 56 78 · +34612345678). Dates: web ISO (yyyy-mm-dd), portal ISO, front desk dd/mm/yyyy hh:mm, birth dates dd/mm/yyyy.
