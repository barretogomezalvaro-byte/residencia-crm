import Link from "next/link";
import { db, isConfigured } from "@/lib/supabase";
import { fmt, pct } from "@/lib/format";
import { Card, ErrorBox, NotConfigured, PageHeader, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";

type Channel = { acquisition_channel: string; people: number; became_residents: number; conversion_pct: number };
type Renewal = { academic_year: string; residents: number; renewed: number };
type Events = { group_name: string; residents: number; applied_next_year: number; applied_pct: number };

export default async function Home() {
  if (!isConfigured) return (<><Intro /><NotConfigured /></>);
  const [dq, ch, rn, ev, stages] = await Promise.all([
    db().from("dq_panel").select("*").single(),
    db().from("insight_channel").select("*"),
    db().from("insight_renewal").select("*"),
    db().from("insight_events").select("*"),
    db().from("contact_profile").select("lifecycle_stage"),
  ]);
  const err = dq.error || ch.error || rn.error || ev.error || stages.error;
  if (err) return (<><Intro /><ErrorBox message={err.message} /></>);
  const d = dq.data;
  const count: Record<string, number> = {};
  for (const r of stages.data ?? []) count[r.lifecycle_stage] = (count[r.lifecycle_stage] ?? 0) + 1;
  const renewal = (rn.data as Renewal[]).filter((r) => r.renewed > 0);
  const maxPeople = Math.max(...(ch.data as Channel[]).map((c) => c.people));

  return (
    <>
      <Intro />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="People in the CRM" value={fmt(d.active_contacts)} sub={`from ${fmt(d.source_rows)} source rows`} href="/contacts" />
        <Stat label="Current residents" value={fmt((count.resident ?? 0) + (count.renewing ?? 0))} sub={`${fmt(count.renewing ?? 0)} already applied for 2027-28`} href="/contacts?stage=resident" />
        <Stat label="Marketable today" value={fmt(d.marketable)} sub={`${pct(d.marketable, d.active_contacts)} have consent and a usable email`} href="/quality" />
        <Stat label="Waiting for a human" value={fmt(d.reviews_open)} sub="possible duplicates the rule refuses to merge" href="/quality#review" />
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold text-stone-900">The three questions REB could not answer before</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="1 · Who renews?">
          {renewal.map((r) => (
            <div key={r.academic_year} className="mb-3">
              <div className="flex justify-between text-sm"><span>{r.academic_year} residents</span><span className="tabular-nums font-medium">{r.renewed} of {r.residents}</span></div>
              <div className="mt-1 h-2 rounded bg-stone-100"><div className="h-2 rounded bg-teal-700" style={{ width: pct(r.renewed, r.residents) }} /></div>
              <div className="mt-0.5 text-xs text-stone-500">{pct(r.renewed, r.residents)} signed again the next year</div>
            </div>
          ))}
          <p className="text-xs text-stone-500">Today {fmt(count.renewing ?? 0)} of {fmt((count.resident ?? 0) + (count.renewing ?? 0))} current residents have applied for 2027-28.</p>
        </Card>
        <Card title="2 · Which channel brings real residents?">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-stone-500"><th className="font-normal">First contact</th><th className="text-right font-normal">People</th><th className="text-right font-normal">Moved in</th></tr></thead>
            <tbody>
              {(ch.data as Channel[]).map((c) => (
                <tr key={c.acquisition_channel} className="border-t border-stone-100">
                  <td className="py-1.5">
                    {c.acquisition_channel}
                    <div className="mt-1 h-1.5 rounded bg-stone-100"><div className="h-1.5 rounded bg-orange-400" style={{ width: `${(100 * c.people) / maxPeople}%` }} /></div>
                  </td>
                  <td className="text-right tabular-nums">{c.people}</td>
                  <td className="text-right tabular-nums font-medium">{c.conversion_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-stone-500">Portals look worse than they are while {d.reviews_open} portal leads wait in review: until a person confirms them, they count as people who never moved in.</p>
        </Card>
        <Card title="3 · Who comes to events, and does it matter?">
          {(ev.data as Events[]).map((e) => (
            <div key={e.group_name} className="mb-3">
              <div className="flex justify-between text-sm"><span>{e.group_name}</span><span className="tabular-nums">{e.residents} residents</span></div>
              <div className="mt-1 h-2 rounded bg-stone-100"><div className="h-2 rounded bg-violet-500" style={{ width: `${e.applied_pct}%` }} /></div>
              <div className="mt-0.5 text-xs text-stone-500">{e.applied_pct}% have already applied for 2027-28</div>
            </div>
          ))}
          <p className="text-xs text-stone-500">Events are logged at the front desk, which has no email. They only reach a person through the identity rule.</p>
        </Card>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          ["/contacts", "Find a person", "One record per student, with every source row that built it and why it was matched."],
          ["/segments", "Build an audience", "Rules saved as JSON, live counts, consent enforced underneath, CSV export."],
          ["/model", "How it works", "Tables, identifiers, relationships and the five-line identity rule."],
        ].map(([href, t, s]) => (
          <Link key={href} href={href} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-teal-600">
            <div className="font-medium text-stone-900">{t} →</div>
            <div className="mt-1 text-sm text-stone-600">{s}</div>
          </Link>
        ))}
      </div>
    </>
  );
}

function Intro() {
  return (
    <PageHeader kicker="Overview" title="One record per student, from the first enquiry to the last check-out">
      <p>
        REB is a 120-room student residence in Madrid. A student reaches us three ways: an application on our website, an enquiry
        through a housing portal (Spotahome, Uniplaces, HousingAnywhere) that hides their real email, or in person at reception, which
        logs check-ins, events and tours with no email at all. Each source has its own idea of who someone is, so nobody could say who
        renews, which portal brings people who actually move in, or who comes to events. This CRM gives every person one REB ID and
        answers those questions.
      </p>
    </PageHeader>
  );
}
