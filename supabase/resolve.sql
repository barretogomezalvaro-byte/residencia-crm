-- REB CRM · identity resolution. Run after seed.sql. Safe to run again: rows already linked are skipped,
-- so a second run attaches 0 new rows and creates 0 new people.
select * from resolve_identities();

-- The working segments of the activation plan (saved once).
insert into segment (name, description, definition)
select 'Renewal window 2027-28',
       'Current residents (2026-27) who have not applied for next year. Audience for the renewal journey.',
       '{"rules":[{"field":"lifecycle_stage","op":"eq","value":"resident"},{"field":"applied_next_year","op":"eq","value":false}]}'::jsonb
where not exists (select 1 from segment where name = 'Renewal window 2027-28');

insert into segment (name, description, definition)
select 'Top decile: priority room booking',
       'Current residents in the top 10% by contracted rent who have not applied yet. Offer: choose next year''s room first. No discount.',
       '{"rules":[{"field":"lifecycle_stage","op":"eq","value":"resident"},{"field":"value_decile","op":"lte","value":1},{"field":"applied_next_year","op":"eq","value":false}]}'::jsonb
where not exists (select 1 from segment where name = 'Top decile: priority room booking');

insert into segment (name, description, definition)
select 'Applicants who never signed: conversion',
       'Applied on the web with consent, never signed a contract, last contact in the last 18 months. Conversion sequence for 2027-28.',
       '{"rules":[{"field":"lifecycle_stage","op":"eq","value":"applicant"},{"field":"months_since_last_interaction","op":"lte","value":18}]}'::jsonb
where not exists (select 1 from segment where name = 'Applicants who never signed: conversion');

select * from resolution_summary;
select * from dq_panel;
