import Link from "next/link";
import { db, isConfigured } from "@/lib/supabase";
import { day, fmt, STAGES } from "@/lib/format";
import { ErrorBox, NotConfigured, PageHeader, SourceChip, StageBadge } from "@/components/ui";

export const dynamic = "force-dynamic";
const PAGE = 50;

type Row = {
  id: number; reb_id: string; first_name: string | null; last_name: string | null; email: string | null; phone: string | null;
  lifecycle_stage: string; consent_email: boolean; sources: string[]; last_seen: string | null; current_room: string | null;
};

export default async function Contacts({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").replace(/[^\p{L}\p{N}@.+\- ]/gu, "").trim();
  const stage = STAGES.includes(sp.stage as never) ? sp.stage! : "";
  const src = ["web", "portal", "frontdesk"].includes(sp.source ?? "") ? sp.source! : "";
  const page = Math.max(1, parseInt(sp.page ?? "1") || 1);

  const header = (
    <PageHeader kicker="Contacts" title="Everyone REB has ever heard from">
      <p>Prospects and residents live in the same table. The lifecycle stage is computed from the data, never typed in.</p>
    </PageHeader>
  );
  if (!isConfigured) return (<>{header}<NotConfigured /></>);

  let query = db()
    .from("contact_profile")
    .select("id,reb_id,first_name,last_name,email,phone,lifecycle_stage,consent_email,sources,last_seen,current_room", { count: "exact" })
    .order("id")
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (stage) query = stage === "resident" ? query.in("lifecycle_stage", ["resident", "renewing"]) : query.eq("lifecycle_stage", stage);
  if (src) query = query.contains("sources", [src]);
  if (q) query = query.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,reb_id.ilike.%${q}%,phone.ilike.%${q.replace(/\s/g, "")}%`);
  const { data, count, error } = await query;
  if (error) return (<>{header}<ErrorBox message={error.message} /></>);
  const rows = (data ?? []) as Row[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const link = (o: Record<string, string | number>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(stage && { stage }), ...(src && { source: src }), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/contacts?${p}`;
  };

  return (
    <>
      {header}
      <form className="mb-4 flex flex-wrap gap-2" action="/contacts">
        <input name="q" defaultValue={q} placeholder="Name, email, phone or REB-ID" className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600" />
        <select name="stage" defaultValue={stage} className="rounded-lg border border-stone-300 bg-white px-2 py-2 text-sm">
          <option value="">All stages</option>
          {STAGES.map((s) => <option key={s} value={s}>{s === "resident" ? "resident (incl. renewing)" : s}</option>)}
        </select>
        <select name="source" defaultValue={src} className="rounded-lg border border-stone-300 bg-white px-2 py-2 text-sm">
          <option value="">Any source</option>
          <option value="web">Web application</option>
          <option value="portal">Portal lead</option>
          <option value="frontdesk">Front desk</option>
        </select>
        <button className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">Search</button>
      </form>
      <p className="mb-2 text-sm text-stone-500">{fmt(count ?? 0)} people</p>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr><th className="px-3 py-2">REB-ID</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Stage</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Sources</th><th className="px-3 py-2">Last seen</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-stone-100 hover:bg-teal-50/40">
                <td className="px-3 py-2 font-mono text-xs"><Link href={`/contacts/${r.id}`} className="text-teal-800 hover:underline">{r.reb_id}</Link></td>
                <td className="px-3 py-2"><Link href={`/contacts/${r.id}`} className="font-medium text-stone-900 hover:underline">{[r.first_name, r.last_name].filter(Boolean).join(" ") || "–"}</Link>{r.current_room && <span className="ml-2 text-xs text-stone-400">room {r.current_room}</span>}</td>
                <td className="px-3 py-2"><StageBadge stage={r.lifecycle_stage} /></td>
                <td className="px-3 py-2 text-stone-600">{r.email ?? <span className="text-stone-400">no usable email</span>}{r.email && !r.consent_email && <span className="ml-1 text-xs text-stone-400">(no consent)</span>}</td>
                <td className="space-x-1 px-3 py-2">{r.sources?.map((s) => <SourceChip key={s} source={s} />)}</td>
                <td className="px-3 py-2 text-stone-500">{day(r.last_seen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm">
        {page > 1 ? <Link className="text-teal-800 hover:underline" href={link({ page: page - 1 })}>← Previous</Link> : <span />}
        <span className="text-stone-500">Page {page} of {pages}</span>
        {page < pages ? <Link className="text-teal-800 hover:underline" href={link({ page: page + 1 })}>Next →</Link> : <span />}
      </div>
    </>
  );
}
