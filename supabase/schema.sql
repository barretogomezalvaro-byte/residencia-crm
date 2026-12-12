-- =====================================================================================
-- REB CRM · Residencias Estudiantiles Barreto (a fictional student residence in Madrid)
-- Database schema for Supabase (PostgreSQL 15+). Run this file once, then seed.sql,
-- then resolve.sql. Every row of data in this project is invented.
--
-- Layers
--   1. Raw sources       src_*                    loaded as text, never edited
--   2. Normalisation     norm_* functions         return NULL instead of guessing
--   3. Identity          contact, contact_identifier, contact_source_link, review_queue,
--                        unresolved_source_row    source rows reach a person ONLY through
--                                                 contact_source_link
--   4. Business views    stay, interaction, contact_profile, audience_base, dq_panel
--   5. Activation        segment (JSON rule definitions), segment_preview(), segment_funnel()
-- =====================================================================================

-- ------------------------------------------------------------------ 0. clean re-run
drop view if exists insight_channel, insight_renewal, insight_events, dq_panel, resolution_summary, audience_base, contact_profile, interaction, stay cascade;
drop table if exists segment, review_queue, unresolved_source_row, contact_source_link, contact_identifier, contact, settings cascade;
drop table if exists src_web_applications, src_portal_leads, src_frontdesk cascade;

-- ------------------------------------------------------------------ 1. raw sources (untouched)
create table src_web_applications (
  application_id   text primary key,          -- WEB-0001
  submitted_at     text, first_name text, last_name text, email text, phone text,
  birth_date       text,                       -- dd/mm/yyyy
  nationality      text, university text, academic_year text, room_type text,
  move_in_date     text, status text,          -- submitted | accepted | contract_signed | withdrawn
  room_number      text, monthly_rent_eur text,
  payer            text,                       -- student | family | scholarship  (parents are an attribute of the stay, never a person)
  consent_email    text,                       -- yes | no  (the only source of marketing consent)
  how_heard        text,
  loaded_at        timestamptz not null default now()
);
create table src_portal_leads (
  lead_id          text primary key,           -- SPT-0001 / UNP-0001 / HAW-0001
  portal text, received_at text, full_name text,
  contact_email    text,                       -- one-off relay address: never used for identity
  phone text, nationality text, move_in_date text, budget_eur text, message text,
  loaded_at        timestamptz not null default now()
);
create table src_frontdesk (
  record_id        text primary key,           -- FD-00001
  recorded_at      text,                       -- dd/mm/yyyy hh:mm
  full_name        text,                       -- sometimes "SURNAME, NAME", sometimes a phone number
  phone text, room_number text,
  record_type      text,                       -- check_in | event | tour | incident | check_out
  detail text,
  loaded_at        timestamptz not null default now()
);

-- ------------------------------------------------------------------ 2. normalisation (NULL, never a guess)
create or replace function norm_text(raw text) returns text language sql immutable as $$
  select case when x ~ '[a-z]' then x end
  from (select btrim(regexp_replace(lower(translate(coalesce(raw, ''),
          'ÁÀÂÄÃÉÈÊËÍÌÎÏÓÒÔÖÕÚÙÛÜÑÇáàâäãéèêëíìîïóòôöõúùûüñç',
          'AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc')), '\s+', ' ', 'g')) as x) t
$$;

-- A valid, personal email. Portal relay addresses are rejected: they change on every enquiry.
create or replace function norm_email(raw text) returns text language sql immutable as $$
  select case
           when e ~ '@(relay\.spotahome|mail\.uniplaces|reply\.housinganywhere)\.example$' then null
           when e ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' then e
         end
  from (select lower(btrim(coalesce(raw, ''))) as e) t
$$;

-- E.164. Bare 9-digit Spanish mobiles get +34; anything that does not look like a phone is NULL.
create or replace function norm_phone(raw text) returns text language sql immutable as $$
  select case
           when d like '+34%' then case when d ~ '^\+34[6789][0-9]{8}$' then d end
           when d ~ '^\+[1-9][0-9]{7,14}$' then d
           when d ~ '^[6789][0-9]{8}$' then '+34' || d
         end
  from (select regexp_replace(regexp_replace(coalesce(raw, ''), '[^0-9+]', '', 'g'), '^00', '+') as d) t
$$;

create or replace function looks_like_phone(raw text) returns boolean language sql immutable as $$
  select coalesce(raw ~ '^[0-9+() .-]{7,}$', false)
$$;

-- "SURNAME, NAME" or "Name Surname1 Surname2" -> normalised first name / last name. A phone typed in the name field -> NULL.
create or replace function name_first(raw text) returns text language sql immutable as $$
  select case when looks_like_phone(raw) then null
              when strpos(raw, ',') > 0 then norm_text(split_part(raw, ',', 2))
              else split_part(norm_text(raw), ' ', 1) end
$$;
create or replace function name_last(raw text) returns text language sql immutable as $$
  select case when looks_like_phone(raw) then null
              when strpos(raw, ',') > 0 then norm_text(split_part(raw, ',', 1))
              else nullif(substr(norm_text(raw), length(split_part(norm_text(raw), ' ', 1)) + 2), '') end
$$;
-- Same, for display: keeps accents, fixes capitals ("GARCÍA LÓPEZ, MARÍA" -> María / García López)
create or replace function name_first_display(raw text) returns text language sql immutable as $$
  select case when looks_like_phone(raw) then null
              when strpos(raw, ',') > 0 then initcap(btrim(split_part(raw, ',', 2)))
              else initcap(split_part(btrim(raw), ' ', 1)) end
$$;
create or replace function name_last_display(raw text) returns text language sql immutable as $$
  select case when looks_like_phone(raw) then null
              when strpos(raw, ',') > 0 then initcap(btrim(split_part(raw, ',', 1)))
              else nullif(initcap(btrim(substr(btrim(raw), length(split_part(btrim(raw), ' ', 1)) + 2))), '') end
$$;

create or replace function parse_date(raw text) returns date language plpgsql immutable as $$
begin
  if raw ~ '^\d{4}-\d{2}-\d{2}' then return substr(raw, 1, 10)::date;
  elsif raw ~ '^\d{2}/\d{2}/\d{4}' then return to_date(substr(raw, 1, 10), 'DD/MM/YYYY');
  end if;
  return null;
exception when others then return null;
end $$;

create or replace function parse_ts(raw text) returns timestamp language plpgsql immutable as $$
begin
  if raw ~ '^\d{2}/\d{2}/\d{4} \d{2}:\d{2}$' then return to_timestamp(raw, 'DD/MM/YYYY HH24:MI')::timestamp; end if;
  return parse_date(raw)::timestamp;
exception when others then return null;
end $$;

-- 1 Sep 2026 .. 31 Aug 2027 -> '2026-27'
create or replace function academic_year(d date) returns text language sql immutable as $$
  select case when d is null then null
              when extract(month from d) >= 9 then extract(year from d)::int || '-' || lpad(((extract(year from d)::int + 1) % 100)::text, 2, '0')
              else (extract(year from d)::int - 1) || '-' || lpad((extract(year from d)::int % 100)::text, 2, '0') end
$$;

-- ------------------------------------------------------------------ 3. identity layer
create table settings (key text primary key, value text not null);
insert into settings values ('current_year', '2026-27'), ('next_year', '2027-28');

create table contact (
  id                bigserial primary key,
  reb_id            text generated always as ('REB-' || lpad(id::text, 6, '0')) stored unique,   -- minted by the CRM, never by a source
  first_name        text, last_name text,
  first_name_norm   text, last_name_norm text,
  email_norm        text, phone_norm text,
  birth_date        date, nationality text, university text,
  lifecycle_stage   text not null default 'lead' check (lifecycle_stage in ('lead', 'applicant', 'resident', 'renewing', 'alumni')),
  consent_email     boolean not null default false,
  consent_source    text, consent_date date,
  merged_into       bigint references contact(id),       -- set when this record was merged; the row is kept
  merged_at         timestamptz,
  created_by_pass   int not null,
  created_at        timestamptz not null default now(),
  check (merged_into is null or merged_into <> id)
);
create index on contact (first_name_norm, last_name_norm);

create table contact_identifier (                         -- every email and phone ever seen for a person
  contact_id   bigint not null references contact(id),
  kind         text not null check (kind in ('email', 'phone')),
  value        text not null,
  source_name  text not null,
  first_seen   timestamptz not null default clock_timestamp(),
  primary key (kind, value, contact_id)
);

create table contact_source_link (                        -- the ONLY bridge between a source row and a person
  source_name          text not null check (source_name in ('web', 'portal', 'frontdesk')),
  source_row_id        text not null,
  contact_id           bigint not null references contact(id),
  original_contact_id  bigint not null references contact(id),
  pass                 int not null check (pass between 1 and 5),
  match_method         text not null,
  match_score          numeric generated always as (case pass when 1 then 1.0 when 2 then 0.9 when 3 then 0.8 when 4 then 0.5 end) stored,
                                                      -- how sure the rule is: email 1.0, phone+name 0.9, room 0.8, review 0.5, new person none
  linked_at            timestamptz not null default clock_timestamp(),
  primary key (source_name, source_row_id)
);
create index on contact_source_link (contact_id);

create table review_queue (                               -- pass 4: a human decides, the machine never merges
  id                    bigserial primary key,
  source_name           text not null, source_row_id text not null,
  new_contact_id        bigint not null references contact(id),
  candidate_contact_id  bigint not null references contact(id),
  reason                text not null,
  status                text not null default 'open' check (status in ('open', 'approved', 'rejected')),
  created_at            timestamptz not null default now(), decided_at timestamptz,
  unique (source_name, source_row_id, candidate_contact_id)
);

create table unresolved_source_row (                      -- rows the rule refuses to attach to anyone
  source_name text not null, source_row_id text not null, reason text not null,
  primary key (source_name, source_row_id)
);

-- ------------------------------------------------------------------ 4. business views (always computed from the links)
-- A stay = one signed contract per person per academic year. Who pays is an attribute of the stay.
create view stay with (security_invoker = true) as
select distinct on (l.contact_id, w.academic_year)
       l.contact_id, w.academic_year, w.room_number, w.room_type,
       nullif(w.monthly_rent_eur, '')::numeric as monthly_rent_eur, w.payer, w.application_id
from contact_source_link l
join src_web_applications w on l.source_name = 'web' and w.application_id = l.source_row_id
where w.status = 'contract_signed'
order by l.contact_id, w.academic_year, w.application_id;

create view interaction with (security_invoker = true) as
select l.contact_id, 'web'::text as source_name, w.application_id as source_row_id,
       parse_date(w.submitted_at)::timestamp as occurred_at, 'application'::text as kind,
       w.academic_year || ' · ' || w.room_type || ' · ' || w.status as detail
from contact_source_link l join src_web_applications w on l.source_name = 'web' and w.application_id = l.source_row_id
union all
select l.contact_id, 'portal', p.lead_id, parse_date(p.received_at)::timestamp, 'portal_enquiry',
       p.portal || coalesce(' · ' || nullif(p.message, ''), '')
from contact_source_link l join src_portal_leads p on l.source_name = 'portal' and p.lead_id = l.source_row_id
union all
select l.contact_id, 'frontdesk', f.record_id, parse_ts(f.recorded_at), f.record_type, f.detail
from contact_source_link l join src_frontdesk f on l.source_name = 'frontdesk' and f.record_id = l.source_row_id;

-- ------------------------------------------------------------------ 5. resolution
create or replace function _new_contact(p_first text, p_last text, p_pass int) returns bigint language plpgsql as $$
declare c bigint;
begin
  insert into contact (first_name, last_name, first_name_norm, last_name_norm, created_by_pass)
  values (p_first, p_last, norm_text(p_first), norm_text(p_last), p_pass) returning id into c;
  return c;
end $$;

create or replace function _attach(p_source text, p_row text, p_contact bigint, p_pass int, p_method text, p_email text, p_phone text)
returns void language plpgsql as $$
begin
  insert into contact_source_link (source_name, source_row_id, contact_id, original_contact_id, pass, match_method)
  values (p_source, p_row, p_contact, p_contact, p_pass, p_method) on conflict do nothing;
  if p_email is not null then insert into contact_identifier (contact_id, kind, value, source_name) values (p_contact, 'email', p_email, p_source) on conflict do nothing; end if;
  if p_phone is not null then insert into contact_identifier (contact_id, kind, value, source_name) values (p_contact, 'phone', p_phone, p_source) on conflict do nothing; end if;
end $$;

-- One source row through the five passes. Returns the pass that took it (or 'unresolved').
create or replace function _resolve_row(p_source text, p_row text, p_email text, p_phone text,
                                        p_first_disp text, p_last_disp text, p_room text, p_year text, p_move_in date)
returns text language plpgsql as $$
declare
  c bigint; n int; cands bigint[]; cand bigint;
  p_first text := norm_text(p_first_disp);
  p_last  text := norm_text(p_last_disp);
begin
  if exists (select 1 from contact_source_link where source_name = p_source and source_row_id = p_row) then return 'already linked'; end if;

  -- Pass 1 · same normalised email
  if p_email is not null then
    select ci.contact_id into c from contact_identifier ci join contact k on k.id = ci.contact_id
    where ci.kind = 'email' and ci.value = p_email and k.merged_into is null order by ci.contact_id limit 1;
    if c is not null then perform _attach(p_source, p_row, c, 1, 'email', p_email, p_phone); return 'pass 1'; end if;
  end if;

  -- Pass 2 · same phone AND same first name (siblings share the family mobile, not the first name)
  --          at the front desk, when the name field holds the phone: same phone AND same room this academic year
  if p_phone is not null then
    select count(distinct k.id), min(k.id) into n, c
    from contact_identifier ci join contact k on k.id = ci.contact_id
    where ci.kind = 'phone' and ci.value = p_phone and k.merged_into is null and k.first_name_norm = p_first;
    if n = 1 then perform _attach(p_source, p_row, c, 2, 'phone + first name', p_email, p_phone); return 'pass 2'; end if;
    if p_first is null and p_room is not null then
      select count(distinct k.id), min(k.id) into n, c
      from contact_identifier ci join contact k on k.id = ci.contact_id
      join stay s on s.contact_id = k.id and s.academic_year = p_year and s.room_number = p_room
      where ci.kind = 'phone' and ci.value = p_phone and k.merged_into is null;
      if n = 1 then perform _attach(p_source, p_row, c, 2, 'phone + room this year', p_email, p_phone); return 'pass 2'; end if;
    end if;
  end if;

  -- Pass 3 · front desk: same full name AND the room that person holds this academic year
  if p_room is not null and p_first is not null and p_last is not null then
    select count(distinct k.id), min(k.id) into n, c
    from stay s join contact k on k.id = s.contact_id
    where k.merged_into is null and s.academic_year = p_year and s.room_number = p_room
      and k.first_name_norm = p_first
      and (k.last_name_norm = p_last or k.last_name_norm like p_last || ' %' or p_last like k.last_name_norm || ' %');
    if n = 1 then perform _attach(p_source, p_row, c, 3, 'name + room + academic year', p_email, p_phone); return 'pass 3'; end if;
  end if;

  -- Pass 4 · no email, no phone, same full name AND same move-in date as a web applicant -> review queue, NOT a merge
  if p_email is null and p_phone is null and p_first is not null and p_last is not null and p_move_in is not null then
    select array_agg(distinct k.id order by k.id) into cands
    from contact k
    join contact_source_link l on l.contact_id = k.id and l.source_name = 'web'
    join src_web_applications w on w.application_id = l.source_row_id
    where k.merged_into is null and k.first_name_norm = p_first and k.last_name_norm = p_last
      and parse_date(w.move_in_date) = p_move_in;
    if cands is not null then
      c := _new_contact(p_first_disp, p_last_disp, 4);
      perform _attach(p_source, p_row, c, 4, 'new record · same name + move-in date sent to review', null, null);
      foreach cand in array cands loop
        insert into review_queue (source_name, source_row_id, new_contact_id, candidate_contact_id, reason)
        values (p_source, p_row, c, cand, 'Same full name and same move-in date (' || p_move_in || '), no email or phone to confirm')
        on conflict do nothing;
      end loop;
      return 'pass 4';
    end if;
  end if;

  -- Pass 5 · a new person: needs a usable email or phone, or a named portal enquiry
  if p_email is not null or p_phone is not null or (p_source = 'portal' and p_first is not null) then
    c := _new_contact(p_first_disp, p_last_disp, 5);
    perform _attach(p_source, p_row, c, 5, 'new person', p_email, p_phone);
    return 'pass 5';
  end if;

  insert into unresolved_source_row values (p_source, p_row,
    case when p_first is null then 'no usable name, email or phone'
         when p_room is null then 'no email or phone and no room to match on'
         else 'no email or phone, and nobody with that name holds that room this year' end)
  on conflict do nothing;
  return 'unresolved';
end $$;

-- Golden record: every contact field is recomputed from its linked source rows (latest web application wins).
create or replace function refresh_contacts() returns void language plpgsql as $$
declare cur text := (select value from settings where key = 'current_year');
        nxt text := (select value from settings where key = 'next_year');
begin
  update contact k set
    first_name     = coalesce(g.first_name, k.first_name),
    last_name      = coalesce(g.last_name, k.last_name),
    first_name_norm= norm_text(coalesce(g.first_name, k.first_name)),
    last_name_norm = norm_text(coalesce(g.last_name, k.last_name)),
    email_norm     = g.email_norm,
    phone_norm     = g.phone_norm,
    birth_date     = g.birth_date, nationality = g.nationality, university = g.university,
    consent_email  = coalesce(g.consent, false),
    consent_source = case when g.consent is not null then 'web application ' || g.consent_app end,
    consent_date   = case when g.consent is not null then g.consent_date end,
    lifecycle_stage = case
        when exists (select 1 from stay s where s.contact_id = k.id and s.academic_year = cur)
         and exists (select 1 from contact_source_link l join src_web_applications w on w.application_id = l.source_row_id
                     where l.source_name = 'web' and l.contact_id = k.id and w.academic_year = nxt and w.status <> 'withdrawn') then 'renewing'
        when exists (select 1 from stay s where s.contact_id = k.id and s.academic_year = cur) then 'resident'
        when exists (select 1 from stay s where s.contact_id = k.id) then 'alumni'
        when exists (select 1 from contact_source_link l where l.contact_id = k.id and l.source_name = 'web') then 'applicant'
        else 'lead' end
  from (
    select c.id,
      lw.first_name, lw.last_name, parse_date(lw.birth_date) as birth_date, lw.nationality, lw.university,
      (select norm_email(w.email) from contact_source_link l join src_web_applications w on w.application_id = l.source_row_id
        where l.source_name = 'web' and l.contact_id = c.id and norm_email(w.email) is not null
        order by w.submitted_at desc, w.application_id desc limit 1) as email_norm,
      coalesce(
        (select norm_phone(w.phone) from contact_source_link l join src_web_applications w on w.application_id = l.source_row_id
          where l.source_name = 'web' and l.contact_id = c.id and norm_phone(w.phone) is not null
          order by w.submitted_at desc, w.application_id desc limit 1),
        (select ci.value from contact_identifier ci where ci.contact_id = c.id and ci.kind = 'phone' order by ci.first_seen limit 1)) as phone_norm,
      lw.consent_email = 'yes' as consent, lw.application_id as consent_app, parse_date(lw.submitted_at) as consent_date
    from contact c
    left join lateral (
      select w.* from contact_source_link l join src_web_applications w on w.application_id = l.source_row_id
      where l.source_name = 'web' and l.contact_id = c.id
      order by w.submitted_at desc, w.application_id desc limit 1) lw on true
    where c.merged_into is null
  ) g
  where g.id = k.id;
end $$;

create or replace function resolve_identities()
returns table (pass text, rows_taken bigint) language plpgsql as $$
declare r record; res text;
begin
  delete from unresolved_source_row;                       -- re-evaluated every run (new data may resolve them)
  create temp table if not exists _run (res text) on commit drop;
  delete from _run;

  for r in select * from src_web_applications order by submitted_at, application_id loop
    res := _resolve_row('web', r.application_id, norm_email(r.email), norm_phone(r.phone),
                        btrim(r.first_name), btrim(r.last_name), nullif(btrim(r.room_number), ''), r.academic_year, parse_date(r.move_in_date));
    insert into _run values (res);
  end loop;

  for r in select * from src_portal_leads order by received_at, lead_id loop
    res := _resolve_row('portal', r.lead_id, null, norm_phone(r.phone),
                        name_first_display(r.full_name), name_last_display(r.full_name), null, null, parse_date(r.move_in_date));
    insert into _run values (res);
  end loop;

  for r in select * from src_frontdesk order by parse_ts(recorded_at), record_id loop
    res := _resolve_row('frontdesk', r.record_id, null,
                        coalesce(norm_phone(r.phone), case when looks_like_phone(r.full_name) then norm_phone(r.full_name) end),
                        name_first_display(r.full_name), name_last_display(r.full_name),
                        nullif(btrim(r.room_number), ''), academic_year(parse_ts(r.recorded_at)::date), null);
    insert into _run values (res);
  end loop;

  perform refresh_contacts();
  return query select _run.res, count(*) from _run group by _run.res order by 1;
end $$;
-- ------------------------------------------------------------------ 6. human review (pass 4)
-- Approving merges the new record INTO the existing person: the dead id stays, with merged_into -> survivor.
-- Run from the Supabase SQL editor only (not exposed to the public app):  select approve_review(1);  select reject_review(2);
create or replace function approve_review(p_id bigint) returns void language plpgsql as $$
declare q review_queue;
begin
  select * into q from review_queue where id = p_id and status = 'open' for update;
  if not found then raise exception 'review % is not open', p_id; end if;
  update contact set merged_into = q.candidate_contact_id, merged_at = now() where id = q.new_contact_id and merged_into is null;
  update contact_source_link set contact_id = q.candidate_contact_id, match_method = match_method || ' · merged after human review'
   where contact_id = q.new_contact_id;
  insert into contact_identifier (contact_id, kind, value, source_name)
    select q.candidate_contact_id, kind, value, source_name from contact_identifier where contact_id = q.new_contact_id
    on conflict do nothing;
  update review_queue set status = 'approved', decided_at = now() where id = p_id;
  update review_queue set status = 'rejected', decided_at = now() where new_contact_id = q.new_contact_id and id <> p_id and status = 'open';
  perform refresh_contacts();
end $$;

create or replace function reject_review(p_id bigint) returns void language plpgsql as $$
begin
  update review_queue set status = 'rejected', decided_at = now() where id = p_id and status = 'open';
  if not found then raise exception 'review % is not open', p_id; end if;
end $$;

-- ------------------------------------------------------------------ 7. derived attributes
create view contact_profile with (security_invoker = true) as
select k.id, k.reb_id, k.first_name, k.last_name, k.email_norm as email, k.phone_norm as phone,
       k.birth_date, k.nationality, k.university, k.lifecycle_stage,
       k.consent_email, k.consent_source, k.consent_date, k.created_by_pass,
       i.first_seen, i.last_seen,
       case when i.last_seen is not null then
         (extract(year from age(current_date, i.last_seen::date)) * 12 + extract(month from age(current_date, i.last_seen::date)))::int end
         as months_since_last_interaction,
       coalesce(i.interactions, 0)::int  as interactions,
       coalesce(i.events_12m, 0)::int    as events_12m,
       coalesce(i.incidents_12m, 0)::int as incidents_12m,
       coalesce(st.stays, 0)::int        as stays_count,
       coalesce(st.contracted_rent, 0)   as contracted_rent_eur,          -- monthly rent x 10 months, all stays
       case when coalesce(st.contracted_rent, 0) > 0 then                 -- 1 = top 10% of everyone who ever lived here
         ceil(cume_dist() over (partition by coalesce(st.contracted_rent, 0) > 0 order by st.contracted_rent desc) * 10)::int end as value_decile,
       cs.room_number as current_room, cs.room_type as current_room_type, cs.payer as current_payer,
       exists (select 1 from contact_source_link l join src_web_applications w on w.application_id = l.source_row_id
               where l.source_name = 'web' and l.contact_id = k.id
                 and w.academic_year = (select value from settings where key = 'next_year') and w.status <> 'withdrawn') as applied_next_year,
       src.sources,
       coalesce(src.portal, case when 'web' = any(src.sources) then 'web' else 'front desk' end) as acquisition_channel,
       (k.email_norm is not null) as has_email,
       (k.phone_norm is not null) as has_phone,
       (('x' || substr(md5(k.reb_id), 1, 7))::bit(28)::int % 10 = 0) as in_holdout   -- fixed 10% control group
from contact k
left join lateral (
  select min(occurred_at) as first_seen, max(occurred_at) as last_seen, count(*) as interactions,
         count(*) filter (where kind = 'event'    and occurred_at >= current_date - interval '12 months') as events_12m,
         count(*) filter (where kind = 'incident' and occurred_at >= current_date - interval '12 months') as incidents_12m
  from interaction x where x.contact_id = k.id) i on true
left join lateral (
  select count(*) as stays, sum(monthly_rent_eur * 10) as contracted_rent from stay s where s.contact_id = k.id) st on true
left join stay cs on cs.contact_id = k.id and cs.academic_year = (select value from settings where key = 'current_year')
left join lateral (
  select array_agg(distinct l.source_name order by l.source_name) as sources,
         (select p.portal from contact_source_link l2 join src_portal_leads p on p.lead_id = l2.source_row_id
           where l2.source_name = 'portal' and l2.contact_id = k.id order by p.received_at limit 1) as portal
  from contact_source_link l where l.contact_id = k.id) src on true
where k.merged_into is null;

-- Consent and reachability are enforced HERE, at the bottom of every audience query.
create view audience_base with (security_invoker = true) as
select * from contact_profile
where consent_email = true and email is not null;

-- ------------------------------------------------------------------ 8. data quality
create view resolution_summary with (security_invoker = true) as
select l.pass, case l.pass when 1 then 'Same email' when 2 then 'Same phone + first name (or room)'
                           when 3 then 'Front desk: name + room + year' when 4 then 'Sent to review (name + move-in date)'
                           else 'New person' end as rule,
       count(*)::int as source_rows
from contact_source_link l group by l.pass
union all
select 6, 'Unresolved (rule refuses to guess)', count(*)::int from unresolved_source_row
order by 1;

create view dq_panel with (security_invoker = true) as
with a as (select * from contact_profile),
     rows_total as (select (select count(*) from src_web_applications) + (select count(*) from src_portal_leads) + (select count(*) from src_frontdesk) as n)
select
  (select count(*) from a)::int                                                   as active_contacts,
  (select count(*) from a where has_email)::int                                   as usable_email,
  (select count(*) from a where consent_email)::int                               as consented,
  (select n from rows_total)::int                                                 as source_rows,
  (select count(*) from contact_source_link)::int                                 as source_rows_linked,
  (select count(*) from contact_source_link where pass in (1, 2, 3) or match_method like '%merged after human review')::int as duplicates_merged,
  (select count(*) from contact where merged_into is not null)::int               as records_merged_after_review,
  (select count(*) from unresolved_source_row)::int                               as unresolved_rows,
  (select count(*) from a where months_since_last_interaction >= 24)::int         as no_interaction_24m,
  (select count(*) from a where not has_email and not has_phone)::int             as reachable_on_no_channel,
  (select count(*) from review_queue where status = 'open')::int                  as reviews_open,
  (select count(*) from audience_base)::int                                       as marketable;

-- ------------------------------------------------------------------ 9. segments (rules saved as JSON)
create table segment (
  id          bigserial primary key,
  name        text not null check (char_length(name) between 3 and 80),
  description text check (char_length(description) <= 400),
  definition  jsonb not null check (jsonb_typeof(definition) = 'object'),
  created_at  timestamptz not null default now()
);

-- {"rules":[{"field":"lifecycle_stage","op":"eq","value":"resident"}, ...]}  -> SQL condition (whitelisted fields and operators only)
create or replace function _segment_where(def jsonb) returns text language plpgsql immutable as $$
declare
  cond text := 'true'; r jsonb; f text; op text; v jsonb;
  text_fields text[] := array['lifecycle_stage', 'nationality', 'university', 'current_room_type', 'current_payer', 'acquisition_channel'];
  bool_fields text[] := array['applied_next_year', 'in_holdout', 'has_phone'];
  num_fields  text[] := array['stays_count', 'events_12m', 'incidents_12m', 'months_since_last_interaction', 'contracted_rent_eur', 'interactions', 'value_decile'];
begin
  for r in select * from jsonb_array_elements(coalesce(def -> 'rules', '[]'::jsonb)) loop
    f := r ->> 'field'; op := r ->> 'op'; v := r -> 'value';
    if f = any(text_fields) or f = any(bool_fields) then
      if op = 'eq'      then cond := cond || format(' and %I::text = %L', f, v #>> '{}');
      elsif op = 'neq'  then cond := cond || format(' and %I::text is distinct from %L', f, v #>> '{}');
      elsif op = 'in'   then cond := cond || format(' and %I::text = any(%L::text[])', f, array(select jsonb_array_elements_text(v)));
      elsif op = 'not_in' then cond := cond || format(' and not (coalesce(%I::text, '''') = any(%L::text[]))', f, array(select jsonb_array_elements_text(v)));
      else raise exception 'operator % not allowed on %', op, f; end if;
    elsif f = any(num_fields) then
      if op = 'gte'     then cond := cond || format(' and %I >= %L::numeric', f, v #>> '{}');
      elsif op = 'lte'  then cond := cond || format(' and %I <= %L::numeric', f, v #>> '{}');
      elsif op = 'eq'   then cond := cond || format(' and %I = %L::numeric', f, v #>> '{}');
      else raise exception 'operator % not allowed on %', op, f; end if;
    else
      raise exception 'field % is not allowed in a segment', f;
    end if;
  end loop;
  return cond;
end $$;

-- Members of a segment. Can only ever read audience_base, so nobody without consent and email can come out.
create or replace function segment_preview(def jsonb) returns setof audience_base language plpgsql stable as $$
begin
  return query execute 'select * from audience_base where ' || _segment_where(def) || ' order by reb_id';
end $$;

-- How many match the rule before and after the consent/reachability floor.
create or replace function segment_funnel(def jsonb) returns table (matched_all int, reachable int) language plpgsql stable as $$
begin
  return query execute 'select (select count(*)::int from contact_profile where ' || _segment_where(def) || '),'
                    || ' (select count(*)::int from audience_base where ' || _segment_where(def) || ')';
end $$;

-- ------------------------------------------------------------------ 9b. the three business questions
-- Which channel brings people who actually move in?
create view insight_channel with (security_invoker = true) as
select acquisition_channel, count(*)::int as people,
       count(*) filter (where stays_count > 0)::int as became_residents,
       round(100.0 * count(*) filter (where stays_count > 0) / count(*), 1) as conversion_pct
from contact_profile group by 1 order by became_residents desc, people desc;

-- Who renews? Residents of each year who signed again for the following year.
create view insight_renewal with (security_invoker = true) as
select s.academic_year, count(*)::int as residents,
       count(*) filter (where exists (select 1 from stay n where n.contact_id = s.contact_id
              and n.academic_year = (left(s.academic_year, 4)::int + 1) || '-' || lpad(((left(s.academic_year, 4)::int + 2) % 100)::text, 2, '0')))::int as renewed
from stay s join contact k on k.id = s.contact_id and k.merged_into is null
group by 1 order by 1;

-- Do residents who come to events apply again more often?
create view insight_events with (security_invoker = true) as
select case when events_12m > 0 then 'Came to at least one event' else 'No events in 12 months' end as group_name,
       count(*)::int as residents, count(*) filter (where applied_next_year)::int as applied_next_year,
       round(100.0 * count(*) filter (where applied_next_year) / count(*), 1) as applied_pct
from contact_profile where lifecycle_stage in ('resident', 'renewing') group by 1 order by 1;

-- ------------------------------------------------------------------ 10. access: read-only public demo
-- The app uses only the anon (publishable) key. It can read everything, save segments, and nothing else.
do $$
declare t text;
begin
  foreach t in array array['src_web_applications', 'src_portal_leads', 'src_frontdesk', 'settings', 'contact', 'contact_identifier',
                           'contact_source_link', 'review_queue', 'unresolved_source_row', 'segment'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "public read" on %I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
create policy "public can save segments" on segment for insert to anon, authenticated with check (true);

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;          -- tables and views
grant insert on segment to anon, authenticated;
grant usage on sequence segment_id_seq to anon, authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function norm_text(text), norm_email(text), norm_phone(text), looks_like_phone(text), parse_date(text), parse_ts(text),
                          academic_year(date), _segment_where(jsonb), segment_preview(jsonb), segment_funnel(jsonb)
  to anon, authenticated;
