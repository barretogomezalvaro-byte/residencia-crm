"""Turn data/*.csv into supabase/seed.sql (plain INSERTs, pasted into the Supabase SQL editor)."""
import csv, os
ROOT = os.path.join(os.path.dirname(__file__), '..')
def q(v): return "'" + v.replace("'", "''") + "'"
with open(os.path.join(ROOT, 'supabase', 'seed.sql'), 'w', encoding='utf-8') as out:
    out.write("-- REB CRM · invented source data (from data/*.csv, built by scripts/build_seed.py). Run after schema.sql.\n")
    for table, f in [('src_web_applications', 'web_applications.csv'), ('src_portal_leads', 'portal_leads.csv'), ('src_frontdesk', 'frontdesk.csv')]:
        rows = list(csv.DictReader(open(os.path.join(ROOT, 'data', f), encoding='utf-8')))
        cols = list(rows[0].keys())
        for i in range(0, len(rows), 200):
            out.write(f"insert into {table} ({', '.join(cols)}) values\n")
            out.write(",\n".join("(" + ", ".join(q(r[c]) for c in cols) + ")" for r in rows[i:i + 200]))
            out.write("\non conflict do nothing;\n")
print('seed.sql written')
