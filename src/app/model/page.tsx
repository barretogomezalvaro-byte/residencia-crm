import { REPO } from "@/lib/site";
import { Card, IDENTITY_RULE, PageHeader } from "@/components/ui";

const SOURCES = [
  ["src_web_applications", "application_id · WEB-0001", "Name, email, phone, birth date, university, year, room, rent, who pays, status, email consent", "sky"],
  ["src_portal_leads", "lead_id · SPT- / UNP- / HAW-0001", "Full name, a one-off relay email, phone (often missing), move-in date, budget", "orange"],
  ["src_frontdesk", "record_id · FD-00001", "Full name as typed at reception, phone (often missing), room, check-in / event / tour / incident / check-out", "violet"],
] as const;

const CRM = [
  ["contact", "id → REB-000123 (minted by the CRM)", "One row per person, prospects and residents together. lifecycle_stage, consent, the golden email and phone. merged_into → contact.id when a person decides two records are one."],
  ["contact_source_link", "(source_name, source_row_id)", "The only bridge between a source row and a person. Stores which pass matched it and why (match_method). One source row → exactly one person."],
  ["contact_identifier", "(kind, value, contact_id)", "Every email and phone ever seen for a person, so a second email or a family phone is remembered, not overwritten."],
  ["review_queue", "id", "Pass 4 candidates: the new record, the possible match, the reason, open / approved / rejected."],
  ["unresolved_source_row", "(source_name, source_row_id)", "Rows the rule refuses to attach to anyone, with the reason. Counted on the quality page."],
  ["segment", "id", "Audiences saved as JSON rules, counted live through audience_base."],
] as const;

const VIEWS = [
  ["stay", "One signed contract per person per academic year: room, rent and who pays (student, family, scholarship). Parents are an attribute of the stay, never a person."],
  ["interaction", "Every application, enquiry, check-in, event, tour, incident and check-out, reached through contact_source_link."],
  ["contact_profile", "Derived attributes: first and last seen, months since last contact, events and incidents in 12 months, stays, contracted rent, value decile, applied for next year, first channel, 10% control group."],
  ["audience_base", "contact_profile WHERE consent_email AND email IS NOT NULL. Every segment reads only from here."],
  ["dq_panel · resolution_summary", "The numbers on the data-quality page."],
] as const;

export default function Model() {
  return (
    <>
      <PageHeader kicker="Data model" title="Tables, identifiers, relationships and the identity rule">
        <p>
          Three layers. The source tables are loaded exactly as they arrive and never edited. The identity layer decides who is who.
          The business views compute everything else from the links, so after a merge every number updates by itself.
          Full SQL: <a className="text-teal-800 underline" href={`${REPO}/blob/main/supabase/schema.sql`}>supabase/schema.sql</a>.
        </p>
      </PageHeader>

      <div className="grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1.3fr]">
        <Card title="1 · Raw sources (untouched)">
          <div className="space-y-3">
            {SOURCES.map(([t, k, d, c]) => (
              <div key={t} className={`rounded-lg border p-3 ${c === "sky" ? "border-sky-200 bg-sky-50" : c === "orange" ? "border-orange-200 bg-orange-50" : "border-violet-200 bg-violet-50"}`}>
                <div className="font-mono text-sm font-semibold">{t}</div>
                <div className="text-xs text-stone-600">PK {k}</div>
                <div className="mt-1 text-xs text-stone-600">{d}</div>
              </div>
            ))}
          </div>
        </Card>
        <div className="hidden items-center text-3xl text-stone-300 lg:flex">→</div>
        <Card title="2 · Identity layer">
          <div className="space-y-2">
            {CRM.map(([t, k, d]) => (
              <div key={t} className={`rounded-lg border p-3 ${t === "contact" ? "border-teal-700 bg-teal-50" : t === "contact_source_link" ? "border-teal-300 bg-white" : "border-stone-200 bg-white"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-mono text-sm font-semibold">{t}</span><span className="text-xs text-stone-500">PK {k}</span></div>
                <div className="mt-1 text-xs text-stone-600">{d}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Relationships" className="mt-4">
        <pre className="overflow-x-auto text-xs leading-relaxed text-stone-700">{`src_web_applications ─┐
src_portal_leads ─────┼─< contact_source_link >── contact ──< contact_identifier
src_frontdesk ────────┘      (one row per source row)  │  └─< review_queue (new + candidate)
                                                       └── merged_into ──> contact (survivor)
contact ──< stay           (view: signed web applications, one per academic year)
contact ──< interaction    (view: every source row, through the link table)
contact ──  contact_profile ──> audience_base ──> segment (JSON rule, counted live)`}</pre>
      </Card>

      <Card title="3 · Business views" className="mt-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          {VIEWS.map(([t, d]) => (<div key={t}><dt className="font-mono text-sm font-semibold">{t}</dt><dd className="text-sm text-stone-600">{d}</dd></div>))}
        </dl>
      </Card>

      <section id="rule" className="mt-10 scroll-mt-28">
        <h2 className="text-lg font-semibold text-stone-900">The identity rule</h2>
        <p className="mt-1 max-w-3xl text-sm text-stone-600">
          Each source row goes through five passes, in this order: web applications first, then portal leads, then the front desk. The
          first pass that matches wins. Before matching, emails are lower-cased and trimmed, phones become +34…, names lose accents and
          “SURNAME, NAME” is turned round. If a value cannot be cleaned it becomes empty, never a guess.
        </p>
        <ol className="mt-4 space-y-2">
          {IDENTITY_RULE.map(([n, t, d]) => (
            <li key={n} className="flex gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-800 text-sm font-semibold text-white">{n}</span>
              <div><div className="font-medium text-stone-900">{t}</div><div className="text-sm text-stone-600">{d}</div></div>
            </li>
          ))}
        </ol>
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <div className="font-medium">What it refuses to merge</div>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Two siblings who gave the same family mobile: same phone, different first name.</li>
            <li>A portal lead and a resident with the same name and the same 1 September move-in, but nothing else in common: a person decides.</li>
            <li>Two portal enquiries by their email: relay addresses are different every time and say nothing about the person.</li>
            <li>A front-desk row with no phone whose name does not match whoever holds that room that year.</li>
          </ul>
        </div>
      </section>
    </>
  );
}
