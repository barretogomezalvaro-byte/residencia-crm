import Link from "next/link";
import { db, isConfigured } from "@/lib/supabase";
import { fmt, pct } from "@/lib/format";
import { REPO } from "@/lib/site";
import { Card, ErrorBox, NotConfigured, PageHeader, SourceChip } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Quality() {
  const header = (
    <PageHeader kicker="Data quality" title="How much of this data can REB actually use?">
      <p>Every number has its denominator next to it and is computed live from the database, from the same views the rest of the app uses.</p>
    </PageHeader>
  );
  if (!isConfigured) return (<>{header}<NotConfigured /></>);
  const [dq, passes, unres, rq] = await Promise.all([
    db().from("dq_panel").select("*").single(),
    db().from("resolution_summary").select("*"),
    db().from("unresolved_source_row").select("*").order("source_row_id"),
    db().from("review_queue").select("*").order("id"),
  ]);
  const err = dq.error || passes.error || unres.error || rq.error;
  if (err) return (<>{header}<ErrorBox message={err.message} /></>);
  const d = dq.data;
  const unresIds = (unres.data ?? []).map((u) => u.source_row_id);
  const rqIds = [...new Set((rq.data ?? []).flatMap((r) => [r.new_contact_id, r.candidate_contact_id]))];
  const [fdRaw, people] = await Promise.all([
    unresIds.length ? db().from("src_frontdesk").select("*").in("record_id", unresIds) : { data: [] },
    rqIds.length ? db().from("contact_profile").select("id,reb_id,first_name,last_name,lifecycle_stage,email,sources").in("id", rqIds) : { data: [] },
  ]);
  const who = (id: number) => people.data?.find((p) => p.id === id);

  const six = [
    ["Usable email", d.usable_email, d.active_contacts, "people", "A valid personal address. Portal relay emails and broken ones do not count."],
    ["Email consent", d.consented, d.active_contacts, "people", "Ticked ‘yes’ on their latest web application. Portals and reception never collect consent."],
    ["Duplicates merged", d.duplicates_merged, d.source_rows_linked, "source rows", "Rows attached to a person who already existed instead of creating a new one (passes 1–3 and approved reviews)."],
    ["Unresolved source rows", d.unresolved_rows, d.source_rows, "source rows", "Rows the rule refuses to attach to anyone: no email, no phone, no room. Counted, not guessed."],
    ["No interaction in 24 months", d.no_interaction_24m, d.active_contacts, "people", "Last application, enquiry or front-desk record is two years old or more."],
    ["Reachable on no channel", d.reachable_on_no_channel, d.active_contacts, "people", "No usable email and no phone. Almost all are portal leads who never left a number."],
  ] as const;

  return (
    <>
      {header}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {six.map(([label, n, den, unit, note]) => (
          <div key={label} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="text-sm text-stone-500">{label}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums text-stone-900">{pct(n, den)}</span>
              <span className="text-sm tabular-nums text-stone-500">{fmt(n)} of {fmt(den)} {unit}</span>
            </div>
            <div className="mt-2 h-1.5 rounded bg-stone-100"><div className="h-1.5 rounded bg-teal-700" style={{ width: pct(n, den) }} /></div>
            <p className="mt-2 text-xs leading-snug text-stone-500">{note}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card title="Rows taken by each pass" aside={<Link href="/model#rule" className="text-xs text-teal-800 hover:underline">the rule →</Link>}>
          <table className="w-full text-sm">
            <tbody>
              {(passes.data ?? []).map((p) => (
                <tr key={p.pass} className="border-t border-stone-100 first:border-0">
                  <td className="w-8 py-1.5 tabular-nums text-stone-400">{p.pass === 6 ? "–" : p.pass}</td>
                  <td className="py-1.5">{p.rule}</td>
                  <td className="py-1.5 text-right tabular-nums font-medium">{fmt(p.source_rows)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-stone-200"><td /><td className="py-1.5 font-medium">All source rows</td><td className="text-right tabular-nums font-medium">{fmt(d.source_rows)}</td></tr>
            </tbody>
          </table>
          <p className="mt-3 text-xs text-stone-500">
            Re-running the resolution attaches 0 new rows and creates 0 new people. Checked against the true person behind every invented
            row: 0 records mix two different people. <a className="text-teal-800 underline" href={`${REPO}/blob/main/data/EVALUATION.md`}>Full evaluation</a>.
          </p>
        </Card>

        <Card title={`Unresolved rows · ${unresIds.length}`}>
          <ul className="space-y-2 text-sm">
            {(unres.data ?? []).map((u) => {
              const r = fdRaw.data?.find((x) => x.record_id === u.source_row_id);
              return (
                <li key={u.source_row_id} className="rounded-lg bg-stone-50 p-2">
                  <SourceChip source={u.source_name} /> <span className="font-mono text-xs">{u.source_row_id}</span>
                  {r && <span className="text-stone-600"> · {r.record_type} · “{r.full_name}” · {r.recorded_at}</span>}
                  <div className="text-xs text-stone-500">{u.reason}</div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card title={`Review queue · ${(rq.data ?? []).filter((r) => r.status === "open").length} open`} className="mt-4">
        <div id="review" className="-mt-2 mb-3 text-sm text-stone-600">
          A portal lead with no phone has the same full name and the same move-in date as someone who applied on the web. That is not proof:
          almost everyone moves in on 1 September. The machine creates a separate record and waits. A person decides, in the database, with{" "}
          <code>approve_review(id)</code> or <code>reject_review(id)</code>; an approved record is kept with <code>merged_into</code> pointing to the survivor.
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-stone-500"><tr><th className="py-1 font-normal">#</th><th className="font-normal">Portal lead (new record)</th><th className="font-normal">Possible match</th><th className="font-normal">Status</th></tr></thead>
            <tbody>
              {(rq.data ?? []).map((r) => {
                const a = who(r.new_contact_id), b = who(r.candidate_contact_id);
                return (
                  <tr key={r.id} className="border-t border-stone-100">
                    <td className="py-1.5 tabular-nums text-stone-400">{r.id}</td>
                    <td className="py-1.5"><Link className="text-teal-800 hover:underline" href={`/contacts/${r.new_contact_id}`}>{a ? `${a.first_name} ${a.last_name}` : `#${r.new_contact_id}`}</Link> <span className="font-mono text-xs text-stone-400">{r.source_row_id}</span></td>
                    <td className="py-1.5"><Link className="text-teal-800 hover:underline" href={`/contacts/${r.candidate_contact_id}`}>{b ? `${b.first_name} ${b.last_name}` : `#${r.candidate_contact_id}`}</Link> <span className="text-xs text-stone-400">{b?.lifecycle_stage}</span></td>
                    <td className="py-1.5 text-xs">{r.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
