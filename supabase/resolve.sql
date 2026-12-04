-- REB CRM · identity resolution. Run after seed.sql. Safe to run again: rows already linked are skipped,
-- so a second run attaches 0 new rows and creates 0 new people.
select * from resolve_identities();

-- The two working segments of the activation plan (saved once).
insert into segment (name, description, definition)
select 'Renewal window 2027-28',
       'Current residents (2026-27) who have not applied for next year. Audience for the renewal journey.',
       '{"rules":[{"field":"lifecycle_stage","op":"eq","value":"resident"},{"field":"applied_next_year","op":"eq","value":false}]}'::jsonb
where not exists (select 1 from segment where name = 'Renewal window 2027-28');

insert into segment (name, description, definition)
select 'Applicants who never signed',
       'Applied on the web, never signed a contract, last contact in the last 18 months. Reactivation for 2027-28.',
       '{"rules":[{"field":"lifecycle_stage","op":"eq","value":"applicant"},{"field":"months_since_last_interaction","op":"lte","value":18}]}'::jsonb
where not exists (select 1 from segment where name = 'Applicants who never signed');

select * from resolution_summary;
select * from dq_panel;
