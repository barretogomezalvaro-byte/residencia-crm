"""
Generate the invented data for the REB CRM (Residencias Estudiantiles Barreto, a fictional
student residence in Madrid).

Every name, email and phone produced here is invented. Emails use reserved example domains
(.example), so none of them can belong to a real person.

Three sources, each with its own identifier and its own idea of who somebody is:
  data/web_applications.csv   applications made on the REB website (id WEB-xxxx)
  data/portal_leads.csv       enquiries from student-housing portals (id SPT-/UNP-/HAW-xxxx), relay emails
  data/frontdesk.csv          reception log: check-ins, events, tours, incidents (id FD-xxxxx), NO email

Defects are injected on purpose and counted. The counts are written to data/DEFECTS.md and the
true person behind every source row to data/ground_truth.csv, so the CRM's identity resolution
can be checked against the truth.

Run:  python3 scripts/generate_data.py      (deterministic: fixed seed)
"""
import csv, random, datetime as dt, os, collections

random.seed(20261204)
ROOT = os.path.join(os.path.dirname(__file__), '..')
DATA = os.path.join(ROOT, 'data')
os.makedirs(DATA, exist_ok=True)
D = collections.Counter()          # defect counters

# ---------------------------------------------------------------- vocabularies
ES_F = ['María', 'Lucía', 'Paula', 'Carmen', 'Sofía', 'Marta', 'Elena', 'Laura', 'Alba', 'Irene', 'Claudia', 'Inés', 'Julia', 'Noelia', 'Andrea', 'Ainhoa', 'Begoña', 'Nerea', 'Rocío', 'Leire']
ES_M = ['Álvaro', 'Javier', 'Pablo', 'Diego', 'Jorge', 'Hugo', 'Daniel', 'Adrián', 'Íñigo', 'Mario', 'Sergio', 'Rubén', 'Gonzalo', 'Iván', 'Óscar', 'Tomás', 'Ignacio', 'Rodrigo', 'Guillermo', 'Marcos']
ES_LAST = ['García', 'Fernández', 'González', 'Rodríguez', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz', 'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Alonso', 'Gutiérrez', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil', 'Ramírez', 'Serrano', 'Blanco', 'Molina', 'Castro', 'Ortiz', 'Rubio', 'Marín', 'Sanz', 'Núñez', 'Iglesias', 'Medina', 'Garrido', 'Cortés']
INTL = [  # (first names, last names, nationality, phone prefix)
    (['Giulia', 'Matteo', 'Chiara', 'Lorenzo', 'Francesca'], ['Rossi', 'Bianchi', 'Romano', 'Ricci', 'Greco'], 'IT', '+39'),
    (['Camille', 'Louis', 'Chloé', 'Hugo', 'Léa'], ['Martin', 'Bernard', 'Dubois', 'Moreau', 'Laurent'], 'FR', '+33'),
    (['Lena', 'Jonas', 'Mia', 'Felix', 'Hannah'], ['Müller', 'Schmidt', 'Fischer', 'Weber', 'Wagner'], 'DE', '+49'),
    (['Valentina', 'Santiago', 'Camila', 'Mateo', 'Isabella'], ['Hernández', 'Ramírez', 'Castillo', 'Vargas', 'Rojas'], 'MX', '+52'),
    (['Emily', 'James', 'Olivia', 'Ethan', 'Grace'], ['Smith', 'Johnson', 'Brown', 'Taylor', 'Miller'], 'US', '+1'),
]
UNIS = ['UCM', 'UAM', 'UPM', 'UC3M', 'URJC', 'ESIC', 'CEU San Pablo', 'Comillas', 'IE University', 'Nebrija']
ROOMS = {'individual': 950, 'individual premium': 1150, 'shared double': 690}
ROOM_NUMBERS = [f'{floor}{n:02d}' for floor in (1, 2, 3) for n in range(1, 41)]   # 120 rooms
YEARS = ['2024-25', '2025-26', '2026-27']
PERSONAL_DOMAINS = ['example.com', 'example.net', 'example.org', 'mail.example']
UNI_DOMAIN = 'alumnos.example.edu'
PORTALS = [('Spotahome', 'SPT', 'relay.spotahome.example'), ('Uniplaces', 'UNP', 'mail.uniplaces.example'), ('HousingAnywhere', 'HAW', 'reply.housinganywhere.example')]
TODAY = dt.date(2026, 12, 4)

def strip_acc(s):
    return s.translate(str.maketrans('ÁÉÍÓÚÜÑáéíóúüñçàèìòùâêîôûäëïöÄÖ', 'AEIOUUNaeiouuncaeiouaeiouaeioAO'))

def year_start(y):  # '2025-26' -> 1 Sep 2025
    return dt.date(int(y[:4]), 9, 1)

def rand_date(a, b):
    return a + dt.timedelta(days=random.randint(0, (b - a).days))

# ---------------------------------------------------------------- people (the truth)
people = []
used_emails = set()
def make_person(pid, family=None):
    if random.random() < 0.72 and family is None or (family and family['nat'] == 'ES'):
        fem = random.random() < 0.5
        first = random.choice(ES_F if fem else ES_M)
        last1 = family['last'] if family else random.choice(ES_LAST)
        last = f"{last1} {random.choice(ES_LAST)}" if random.random() < 0.6 else last1
        if family: last = family['last_full']
        nat, prefix = 'ES', '+34'
    else:
        firsts, lasts, nat, prefix = random.choice(INTL)
        first, last = random.choice(firsts), random.choice(lasts)
    base = strip_acc(f"{first}.{last.split()[0]}").lower().replace(' ', '')
    email = None
    for k in range(50):
        cand = f"{base}{random.randint(1, 99) if k else ''}@{random.choice(PERSONAL_DOMAINS)}"
        if cand not in used_emails:
            email = cand; used_emails.add(cand); break
    if prefix == '+34':
        phone = '+34' + random.choice('67') + ''.join(random.choice('0123456789') for _ in range(8))
    elif prefix == '+1':
        phone = '+1' + '555' + ''.join(random.choice('0123456789') for _ in range(7))
    else:
        phone = prefix + '3' + ''.join(random.choice('0123456789') for _ in range(9))
    birth = rand_date(dt.date(2000, 1, 1), dt.date(2008, 6, 30))
    return dict(pid=pid, first=first, last=last, nat=nat, email=email, phone=phone, birth=birth,
                uni=random.choice(UNIS), uni_email=f"{strip_acc(first[0] + last.split()[0]).lower()}{random.randint(10, 999)}@{UNI_DOMAIN}")

pid = 0
def new_person(**kw):
    global pid
    pid += 1
    p = make_person(f'P{pid:04d}', **kw)
    people.append(p)
    return p

# residents per year: 2024-25 (100), 2025-26 (110: 42 returning), 2026-27 (115: 48 returning)
stays = []  # (person, year, room, room_type, rent, payer)
def add_stay(p, y, renewal):
    rt = random.choices(list(ROOMS), [5, 2, 3])[0]
    payer = random.choices(['student', 'family', 'scholarship'], [55, 35, 10])[0]
    stays.append(dict(p=p, year=y, room_type=rt, rent=ROOMS[rt], payer=payer, renewal=renewal))

cohort = {}
cohort['2024-25'] = [new_person() for _ in range(100)]
returning = random.sample(cohort['2024-25'], 42)
cohort['2025-26'] = returning + [new_person() for _ in range(68)]
returning = random.sample(cohort['2025-26'], 48)
cohort['2026-27'] = returning + [new_person() for _ in range(67)]
for y in YEARS:
    rooms = random.sample(ROOM_NUMBERS, len(cohort[y]))
    prev = set(id(x) for x in cohort.get(YEARS[YEARS.index(y) - 1], [])) if y != '2024-25' else set()
    for p, r in zip(cohort[y], rooms):
        add_stay(p, y, id(p) in prev)
        stays[-1]['room'] = r

# siblings: 6 current residents have a sibling who also applied, sharing the family phone and surname
siblings = []
for p in random.sample([q for q in cohort['2026-27'] if q['nat'] == 'ES'], 6):
    fam = dict(nat='ES', last=p['last'].split()[0], last_full=p['last'])
    s = new_person(family=fam)
    while strip_acc(s['first']).lower() == strip_acc(p['first']).lower():
        s['first'] = random.choice(ES_F + ES_M)
    s['phone'] = p['phone']          # family mobile given by both
    siblings.append((p, s))
D['siblings sharing phone and surname (must NOT be merged)'] = len(siblings)

applicants_only = [new_person() for _ in range(38)] + [s for _, s in siblings]   # applied, never signed
portal_only = [new_person() for _ in range(55)]                                    # only ever a portal lead
tour_only = [new_person() for _ in range(18)]                                      # visited on a tour, nothing else

# ---------------------------------------------------------------- source 1: web applications
web, gt = [], []
wid = 0
def fmt_phone(ph):
    """Write a phone the way a person types it."""
    if not ph.startswith('+34'):
        return ph if random.random() < 0.7 else ph.replace('+', '00')
    n = ph[3:]
    style = random.randint(0, 4)
    return [f'+34 {n[:3]} {n[3:6]} {n[6:]}', n, f'0034 {n[:3]}-{n[3:6]}-{n[6:]}', f'(+34) {n[:3]} {n[3:5]} {n[5:7]} {n[7:]}', f'+34{n}'][style]

def messy_email(e):
    r = random.random()
    if r < 0.12: D['web emails in mixed case or with spaces'] += 1; return '  ' + e.upper() + ' '
    if r < 0.22: D['web emails in mixed case or with spaces'] += 1; return e[0].upper() + e[1:]
    return e

def add_web(p, submitted, year, status, room=None, room_type=None, rent=None, payer=None, email=None, phone='same', consent=None):
    global wid
    wid += 1
    row = dict(application_id=f'WEB-{wid:04d}', submitted_at=submitted.isoformat(), first_name=p['first'], last_name=p['last'],
               email=messy_email(email or p['email']), phone=fmt_phone(p['phone']) if phone == 'same' else phone,
               birth_date=p['birth'].strftime('%d/%m/%Y'), nationality=p['nat'], university=p['uni'], academic_year=year,
               room_type=room_type or random.choice(list(ROOMS)), move_in_date=year_start(year).isoformat(), status=status,
               room_number=room or '', monthly_rent_eur=rent or '', payer=payer or '',
               consent_email=consent if consent is not None else random.choices(['yes', 'no'], [68, 32])[0],
               how_heard=random.choice(['Google', 'Instagram', 'A friend', 'University', 'Spotahome', 'Uniplaces', 'Open day']))
    web.append(row); gt.append(('web', row['application_id'], p['pid']))
    return row

# one signed application per stay; returning residents re-apply, some with their university email
for s in sorted(stays, key=lambda s: (s['year'], s['room'])):
    p = s['p']
    sub = rand_date(year_start(s['year']) - dt.timedelta(days=200), year_start(s['year']) - dt.timedelta(days=20))
    email = None
    if s['renewal'] and random.random() < 0.35:
        email = p['uni_email']; D['returning residents who re-applied with a different (university) email'] += 1
    add_web(p, sub, s['year'], 'contract_signed', s['room'], s['room_type'], s['rent'], s['payer'], email=email)
for p in applicants_only:
    y = random.choice(['2025-26', '2026-27']); p['app_year'] = y
    add_web(p, rand_date(year_start(y) - dt.timedelta(days=200), year_start(y) - dt.timedelta(days=20)), y,
            random.choices(['submitted', 'accepted', 'withdrawn'], [3, 2, 4])[0])
# renewals for 2027-28 already submitted by 22 current residents
renewers = random.sample(cohort['2026-27'], 22)
for p in renewers:
    add_web(p, rand_date(dt.date(2026, 10, 15), dt.date(2026, 12, 3)), '2027-28', 'submitted')
D['renewal applications for 2027-28 already submitted'] = 22
# double submissions: same form sent twice, seconds apart (different application_id)
for row in random.sample(web, 9):
    dup = dict(row); wid_ = len(web) + 1
    dup['application_id'] = f'WEB-{len(web) + 1:04d}'
    web.append(dup); gt.append(('web', dup['application_id'], next(g[2] for g in gt if g[1] == row['application_id'])))
D['web double submissions (same content, new application_id)'] = 9
# empty and broken emails
for row in random.sample([r for r in web if r['status'] == 'contract_signed'], 7):
    row['email'] = ''; D['web rows with an empty email'] += 1
for row in random.sample([r for r in web if r['email'] and '@' in r['email']], 6):
    row['email'] = row['email'].strip().split('@')[0] + '@' + row['email'].strip().split('@')[1].split('.')[0]; D['web rows with an invalid email (no domain ending)'] += 1
# a few phones left empty
for row in random.sample(web, 8):
    row['phone'] = ''; D['web rows with an empty phone'] += 1

# ---------------------------------------------------------------- source 2: portal leads
portal = []
pcount = collections.Counter()
def add_lead(p, portal_name, received, move_in, with_phone=True, name=None):
    name_, pre, dom = next(x for x in PORTALS if x[0] == portal_name)
    pcount[pre] += 1
    row = dict(lead_id=f'{pre}-{pcount[pre]:04d}', portal=portal_name, received_at=received.isoformat(),
               full_name=name or f"{p['first']} {p['last']}", contact_email=f"u{random.randint(10**6, 10**7 - 1)}@{dom}",
               phone=fmt_phone(p['phone']) if with_phone else '', nationality=p['nat'], move_in_date=move_in.isoformat(),
               budget_eur=random.choice([600, 700, 800, 900, 1000, 1200]), message=random.choice(['Is a single room available?', 'Do you have availability from September?', 'What does the price include?', 'Can I visit before booking?', '']))
    portal.append(row); gt.append(('portal', row['lead_id'], p['pid']))
    return row
D['portal leads: every email is a one-off relay address (never usable for matching)'] = 0
# people who first came through a portal and later applied: 120 residents/applicants
came_via_portal = random.sample([s['p'] for s in stays if not s['renewal']] + applicants_only, 120)
nophone_true = 0
for p in came_via_portal:
    y = next((s['year'] for s in stays if s['p'] is p), p.get('app_year', '2026-27'))
    with_phone = random.random() > 0.22
    if not with_phone: nophone_true += 1
    add_lead(p, random.choice(PORTALS)[0], rand_date(year_start(y) - dt.timedelta(days=260), year_start(y) - dt.timedelta(days=60)), year_start(y), with_phone,
             name=(p['first'] + ' ' + p['last']).upper() if random.random() < 0.15 else None)
D['portal leads without phone for people who also applied on the web (same name and move-in date -> review queue)'] = nophone_true
# portal-only people, some enquiring on two portals
for p in portal_only:
    mv = year_start(random.choice(['2025-26', '2026-27', '2027-28']))
    add_lead(p, random.choice(PORTALS)[0], rand_date(mv - dt.timedelta(days=260), mv - dt.timedelta(days=30)), mv, random.random() > 0.3)
    if random.random() < 0.3:
        add_lead(p, random.choice(PORTALS)[0], rand_date(mv - dt.timedelta(days=200), mv - dt.timedelta(days=30)), mv, True)
        D['portal-only people who enquired on two portals (same phone)'] += 1
# false friends: a different person with the same common full name and the same move-in date as a web applicant
ff = 0
for target in random.sample([r for r in web if r['status'] == 'contract_signed' and r['academic_year'] == '2026-27'], 4):
    p = new_person()
    p['first'], p['last'] = target['first_name'], target['last_name']
    portal_only.append(p)
    add_lead(p, random.choice(PORTALS)[0], dt.date(2026, 5, random.randint(1, 28)), dt.date(2026, 9, 1), with_phone=False)
    ff += 1
D['false friends: different person, same full name and move-in date as a resident, no phone (must NOT be merged)'] = ff
D['portal leads: every email is a one-off relay address (never usable for matching)'] = len(portal)

# ---------------------------------------------------------------- source 3: front desk (no email)
fd = []
fid = 0
def fd_name(p):
    r = random.random()
    if r < 0.25: return f"{p['last'].upper()}, {p['first'].upper()}"         # surname first, as on an ID card
    if r < 0.45:
        n = f"{p['first']} {p['last']}"
        if strip_acc(n) != n: D['front desk names with accents dropped'] += 1
        return strip_acc(n)                                                     # accents lost
    return f"{p['first']} {p['last']}"
def add_fd(p, when, room, rtype, detail, with_phone):
    global fid
    fid += 1
    row = dict(record_id=f'FD-{fid:05d}', recorded_at=when.strftime('%d/%m/%Y %H:%M'), full_name=fd_name(p),
               phone=fmt_phone(p['phone']) if with_phone else '', room_number=room, record_type=rtype, detail=detail)
    fd.append(row); gt.append(('frontdesk', row['record_id'], p['pid']))
    return row
EVENTS = ['Welcome party', 'Halloween dinner', 'Christmas dinner', 'Padel tournament', 'Study night', 'Movie night', 'Paella Sunday', 'Language exchange', 'Football match screening']
for s in stays:
    p, y = s['p'], s['year']; ys = year_start(y)
    tm = lambda d: dt.datetime.combine(d, dt.time(random.randint(9, 21), random.choice([0, 15, 30, 45])))
    add_fd(p, tm(ys + dt.timedelta(days=random.randint(0, 6))), s['room'], 'check_in', 'Keys and welcome pack', random.random() > 0.25)
    end = min(dt.date(ys.year + 1, 6, 30), TODAY)
    # residents who end up renewing are, on average, more involved in residence life
    w = [8, 15, 25, 25, 15, 12] if (y == '2026-27' and any(p is r for r in renewers)) else [35, 25, 20, 10, 6, 4]
    for _ in range(random.choices([0, 1, 2, 3, 4, 5], w)[0]):
        d = rand_date(ys + dt.timedelta(days=10), end)
        add_fd(p, tm(d), s['room'], 'event', random.choice(EVENTS), random.random() > 0.55)
    if random.random() < 0.12:
        add_fd(p, tm(rand_date(ys + dt.timedelta(days=20), end)), s['room'], 'incident', random.choice(['Noise complaint', 'Broken heater', 'Lost key', 'Late payment']), random.random() > 0.4)
    if y != '2026-27':
        add_fd(p, tm(dt.date(ys.year + 1, 6, random.randint(20, 30))), s['room'], 'check_out', 'Room inspection done', random.random() > 0.3)
# tours by prospects (some applied later, some never did)
for p in random.sample(applicants_only, 14) + tour_only:
    add_fd(p, dt.datetime.combine(rand_date(dt.date(2025, 3, 1), dt.date(2026, 11, 30)), dt.time(random.randint(10, 19), 0)), '', 'tour', 'Visit with prospective student', random.random() > 0.15)
D['front desk rows with no phone (identifiable only by room + name + academic year, or not at all)'] = sum(1 for r in fd if not r['phone'])
D['front desk names written "SURNAME, NAME" in capitals'] = sum(1 for r in fd if ', ' in r['full_name'])
# phone typed into the name field
for row in random.sample([r for r in fd if r['phone']], 7):
    row['full_name'] = row['phone']; row['phone'] = ''
    D['front desk rows with the phone typed into the name field and the phone column empty'] += 1

# ---------------------------------------------------------------- write
def write(name, rows):
    with open(os.path.join(DATA, name), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator='\n'); w.writeheader(); w.writerows(rows)
web.sort(key=lambda r: r['application_id']); portal.sort(key=lambda r: (r['received_at'], r['lead_id'])); fd.sort(key=lambda r: r['record_id'])
write('web_applications.csv', web); write('portal_leads.csv', portal); write('frontdesk.csv', fd)
with open(os.path.join(DATA, 'ground_truth.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['source_name', 'source_row_id', 'true_person']); w.writerows(gt)

persons_in_sources = len({g[2] for g in gt})
with open(os.path.join(DATA, 'DEFECTS.md'), 'w', encoding='utf-8') as f:
    f.write('# Injected defects (ground truth)\n\nWritten by `scripts/generate_data.py` (seed 20261204). All data is invented.\n\n')
    f.write(f'| Source | Rows |\n|---|---|\n| web_applications | {len(web)} |\n| portal_leads | {len(portal)} |\n| frontdesk | {len(fd)} |\n| **total source rows** | **{len(web) + len(portal) + len(fd)}** |\n\n')
    f.write(f'**Real people behind those rows: {persons_in_sources}.** The CRM should end with a number close to this, and every gap is explained by the defects below.\n\n')
    f.write('| Defect injected | Count |\n|---|---|\n')
    for k, v in D.items():
        f.write(f'| {k} | {v} |\n')
    f.write(f'\nPhones are written in five formats (+34 612 345 678 · 612345678 · 0034 612-345-678 · (+34) 612 34 56 78 · +34612345678). Dates: web ISO (yyyy-mm-dd), portal ISO, front desk dd/mm/yyyy hh:mm, birth dates dd/mm/yyyy.\n')
print('web', len(web), 'portal', len(portal), 'frontdesk', len(fd), 'people', persons_in_sources)
for k, v in D.items(): print(f'  {v:4d}  {k}')
