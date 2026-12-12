import Link from "next/link";
import { notFound } from "next/navigation";
import { db, isConfigured } from "@/lib/supabase";
import { day, dayTime, eur, SOURCE_LABEL } from "@/lib/format";
import { Card, ErrorBox, NotConfigured, SourceChip, StageBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

type Link_ = { source_name: string; source_row_id: string; pass: number; match_method: string; match_score: number | null; original_contact_id: number; linked_at: string };
type Interaction = { source_name: string; source_row_id: string; occurred_at: string; kind: string; detail: string | null };

const KIND: Record<string, string> = {
  application: "Applied on the website", portal_enquiry: "Enquired through a portal", check_in: "Checked in", check_out: "Checked out",
  event: "Came to an event", tour: "Visited on a tour", incident: "Incident logged",
};

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = Number(raw.replace(/^REB-0*/i, ""));
  if (!Number.isInteger(id) || id <= 0) notFound();
  if (!isConfigured) return <NotConfigured />;

  const { data: base, error: e0 } = await db().from("contact").select("id,reb_id,merged_into,merged_at,first_name,last_name").eq("id", id).maybeSingle();
  if (e0) return <ErrorBox message={e0.message} />;
  if (!base) notFound();
  if (base.merged_into) {
    const { data: s } = await db().from("contact").select("reb_id").eq("id", base.merged_into).single();
    return (
      <Card title="Merged record">
        <p className="text-sm"><span className="font-mono">{base.reb_id}</span> ({base.first_name} {base.last_name}) was merged on {day(base.merged_at)} after a person reviewed it. The record is kept so the old ID still resolves.</p>
        <Link href={`/contacts/${base.merged_into}`} className="mt-3 inline-block font-medium text-teal-800 hover:underline">Go to the surviving record {s?.reb_id} →</Link>
      </Card>
    );
  }

  const [p, links, ids, inter, stays, reviews, merged] = await Promise.all([
    db().from("contact_profile").select("*").eq("id", id).single(),
    db().from("contact_source_link").select("*").eq("contact_id", id).order("pass"),
    db().from("contact_identifier").select("*").eq("contact_id", id),
    db().from("interaction").select("*").eq("contact_id", id).order("occurred_at", { ascending: false }),
    db().from("stay").select("*").eq("contact_id", id).order("academic_year"),
    db().from("review_queue").select("*").or(`new_contact_id.eq.${id},candidate_contact_id.eq.${id}`),
    db().from("contact").select("id,reb_id").eq("merged_into", id),
  ]);
  const err = p.error || links.error || ids.error || inter.error || stays.error || reviews.error;
  if (err) return <ErrorBox message={err.message} />;
  const c = p.data;
  const L = (links.data ?? []) as Link_[];
  const idsBy = (s: string) => L.filter((l) => l.source_name === s).map((l) => l.source_row_id);
  const [web, portal, fd] = await Promise.all([
    idsBy("web").length ? db().from("src_web_applications").select("*").in("application_id", idsBy("web")) : { data: [] },
    idsBy("portal").length ? db().from("src_portal_leads").select("*").in("lead_id", idsBy("portal")) : { data: [] },
    idsBy("frontdesk").length ? db().from("src_frontdesk").select("*").in("record_id", idsBy("frontdesk")) : { data: [] },
  ]);
  const rawOf = (l: Link_): Record<string, string> | undefined =>
    l.source_name === "web" ? web.data?.find((r) => r.application_id === l.source_row_id)
    : l.source_name === "portal" ? portal.data?.find((r) => r.lead_id === l.source_row_id)
    : fd.data?.find((r) => r.record_id === l.source_row_id);
  const nonFd = L.filter((l) => l.source_name !== "frontdesk");
  const fdLinks = L.filter((l) => l.source_name === "frontdesk");
  const fdByMethod = fdLinks.reduce<Record<string, Link_[]>>((a, l) => ((a[l.match_method] ??= []).push(l), a), {});

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-teal-800">{c.reb_id}</p>
          <h1 className="text-2xl font-semibold text-stone-900 sm:text-3xl">{c.first_name} {c.last_name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2"><StageBadge stage={c.lifecycle_stage} />{c.sources?.map((s: string) => <SourceChip key={s} source={s} />)}</div>
        </div>
        <Link href="/contacts" className="text-sm text-stone-500 hover:underline">← All contacts</Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Profile">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-stone-500">Email</dt><dd className="break-all">{c.email ?? <span className="text-stone-400">no usable email</span>}</dd>
            <dt className="text-stone-500">Phone</dt><dd>{c.phone ?? "–"}</dd>
            <dt className="text-stone-500">Born</dt><dd>{day(c.birth_date)}</dd>
            <dt className="text-stone-500">Nationality</dt><dd>{c.nationality ?? "–"}</dd>
            <dt className="text-stone-500">University</dt><dd>{c.university ?? "–"}</dd>
            <dt className="text-stone-500">Email consent</dt>
            <dd>{c.consent_email ? <span className="text-emerald-700">yes</span> : <span className="text-red-700">no</span>}{c.consent_source && <span className="block text-xs text-stone-500">{c.consent_source}, {day(c.consent_date)}</span>}</dd>
          </dl>
          {(ids.data ?? []).length > 1 && (
            <div className="mt-4 border-t border-stone-100 pt-3">
              <div className="mb-1 text-xs font-medium text-stone-500">Every email and phone seen for this person</div>
              <ul className="space-y-0.5 text-xs text-stone-600">{(ids.data ?? []).map((i) => <li key={i.kind + i.value} className="break-all">{i.kind}: {i.value} <span className="text-stone-400">({i.source_name})</span></li>)}</ul>
            </div>
          )}
        </Card>

        <Card title="Computed from the data">
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 text-sm">
            <dt className="text-stone-500">First seen</dt><dd>{day(c.first_seen)}</dd>
            <dt className="text-stone-500">Last seen</dt><dd>{day(c.last_seen)}</dd>
            <dt className="text-stone-500">Months since last contact</dt><dd className="tabular-nums">{c.months_since_last_interaction ?? "–"}</dd>
            <dt className="text-stone-500">Interactions</dt><dd className="tabular-nums">{c.interactions}</dd>
            <dt className="text-stone-500">Events, last 12 months</dt><dd className="tabular-nums">{c.events_12m}</dd>
            <dt className="text-stone-500">Stays</dt><dd className="tabular-nums">{c.stays_count}</dd>
            <dt className="text-stone-500">Contracted rent, all stays</dt><dd className="tabular-nums">{eur(c.contracted_rent_eur)}</dd>
            <dt className="text-stone-500">Value decile (1 = top)</dt><dd className="tabular-nums">{c.value_decile ?? "–"}</dd>
            <dt className="text-stone-500">Applied for next year</dt><dd>{c.applied_next_year ? "yes" : "no"}</dd>
            <dt className="text-stone-500">First came through</dt><dd>{c.acquisition_channel}</dd>
          </dl>
        </Card>

        <Card title="Stays">
          {(stays.data ?? []).length === 0 ? <p className="text-sm text-stone-500">Never signed a contract.</p> : (
            <ul className="space-y-3 text-sm">
              {(stays.data ?? []).map((s) => (
                <li key={s.academic_year} className="rounded-lg bg-stone-50 p-3">
                  <div className="font-medium">{s.academic_year} · room {s.room_number}</div>
                  <div className="text-stone-600">{s.room_type} · {eur(s.monthly_rent_eur)}/month</div>
                  <div className="text-xs text-stone-500">Paid by: {s.payer}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title={`Sources resolved · ${L.length} rows`} className="mt-4" aside={<Link href="/model#rule" className="text-xs text-teal-800 hover:underline">the identity rule →</Link>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-stone-500"><tr><th className="py-1 pr-3 font-normal">Source row</th><th className="pr-3 font-normal">What the source says</th><th className="pr-3 font-normal">Pass</th><th className="font-normal">Matched by</th></tr></thead>
            <tbody>
              {nonFd.map((l) => {
                const r = rawOf(l);
                return (
                  <tr key={l.source_row_id} className="border-t border-stone-100 align-top">
                    <td className="whitespace-nowrap py-2 pr-3"><SourceChip source={l.source_name} /> <span className="font-mono text-xs">{l.source_row_id}</span></td>
                    <td className="py-2 pr-3 text-xs text-stone-600">
                      {l.source_name === "web" && r && <>{r.first_name} {r.last_name} · <code className="break-all">{r.email || "(empty email)"}</code> · {r.phone || "(no phone)"} · {r.academic_year} · {r.status}</>}
                      {l.source_name === "portal" && r && <>{r.portal}: {r.full_name} · <code className="break-all">{r.contact_email}</code> · {r.phone || "(no phone)"} · move-in {r.move_in_date}</>}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{l.pass}</td>
                    <td className="py-2 text-xs">{l.match_method}{l.match_score != null && <span className="ml-1 text-stone-400">· score {l.match_score}</span>}</td>
                  </tr>
                );
              })}
              {Object.entries(fdByMethod).map(([m, ls]) => (
                <tr key={m} className="border-t border-stone-100 align-top">
                  <td className="whitespace-nowrap py-2 pr-3"><SourceChip source="frontdesk" /> <span className="text-xs">{ls.length} {ls.length === 1 ? "row" : "rows"}</span></td>
                  <td className="py-2 pr-3 text-xs text-stone-600">as written at reception: {[...new Set(ls.map((l) => rawOf(l)?.full_name))].slice(0, 3).map((n) => `“${n}”`).join(", ")}</td>
                  <td className="py-2 pr-3 tabular-nums">{ls[0].pass}</td>
                  <td className="py-2 text-xs">{m}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(reviews.data ?? []).length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            {(reviews.data ?? []).map((r) => (
              <p key={r.id}>Review #{r.id} ({r.status}): {r.reason}. {r.new_contact_id === id
                ? <>Possibly the same person as <Link className="underline" href={`/contacts/${r.candidate_contact_id}`}>REB-{String(r.candidate_contact_id).padStart(6, "0")}</Link>.</>
                : <>A portal lead, <Link className="underline" href={`/contacts/${r.new_contact_id}`}>REB-{String(r.new_contact_id).padStart(6, "0")}</Link>, may be this person.</>}</p>
            ))}
          </div>
        )}
        {(merged.data ?? []).length > 0 && <p className="mt-3 text-xs text-stone-500">Records merged into this one: {(merged.data ?? []).map((m) => m.reb_id).join(", ")}</p>}
      </Card>

      <Card title={`Timeline · ${(inter.data ?? []).length} interactions`} className="mt-4">
        <ol className="relative ml-2 border-l border-stone-200">
          {((inter.data ?? []) as Interaction[]).map((i) => (
            <li key={i.source_name + i.source_row_id} className="mb-3 ml-4">
              <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-teal-700" />
              <div className="text-xs text-stone-500">{i.source_name === "frontdesk" ? dayTime(i.occurred_at) : day(i.occurred_at)} · <SourceChip source={i.source_name} /> <span className="font-mono">{i.source_row_id}</span></div>
              <div className="text-sm"><span className="font-medium">{KIND[i.kind] ?? i.kind}</span>{i.detail && <span className="text-stone-600"> · {i.detail}</span>}</div>
            </li>
          ))}
        </ol>
        <p className="text-xs text-stone-400">Sources: {Object.entries(SOURCE_LABEL).map(([k, v]) => `${v} (${idsBy(k).length})`).join(" · ")}</p>
      </Card>
    </>
  );
}
