import { db, isConfigured } from "@/lib/supabase";
import { day } from "@/lib/format";
import { describe, type Definition } from "@/lib/segments";
import { Card, ErrorBox, NotConfigured, PageHeader } from "@/components/ui";
import Builder from "./Builder";
import ExportButton from "./ExportButton";

export const dynamic = "force-dynamic";

export default async function Segments() {
  const header = (
    <PageHeader kicker="Segments" title="Audiences as rules, not as lists">
      <p>
        A segment is saved as a JSON rule and counted live every time the page opens. Whatever the rule says, it can only read{" "}
        <code>audience_base</code>: people with email consent and a usable email. The first number is how many match the rule;
        the second is how many REB can actually contact.
      </p>
    </PageHeader>
  );
  if (!isConfigured) return (<>{header}<NotConfigured /></>);
  const { data, error } = await db().from("segment").select("*").order("id");
  if (error) return (<>{header}<ErrorBox message={error.message} /></>);
  const withCounts = await Promise.all(
    (data ?? []).map(async (s) => {
      const { data: f } = await db().rpc("segment_funnel", { def: s.definition });
      return { ...s, matched: f?.[0]?.matched_all ?? null, reachable: f?.[0]?.reachable ?? null };
    }),
  );

  return (
    <>
      {header}
      <div className="grid gap-4 md:grid-cols-2">
        {withCounts.map((s) => (
          <Card key={s.id} title={`#${s.id} · saved ${day(s.created_at)}`}>
            <h3 className="text-lg font-semibold text-stone-900">{s.name}</h3>
            {s.description && <p className="mt-1 text-sm text-stone-600">{s.description}</p>}
            <p className="mt-3 rounded bg-stone-50 p-2 text-xs text-stone-700">{describe(s.definition as Definition)}</p>
            <div className="mt-3 flex items-end gap-6">
              <div><div className="text-xs text-stone-500">Match the rule</div><div className="text-2xl font-semibold tabular-nums text-stone-400">{s.matched}</div></div>
              <div><div className="text-xs text-stone-500">Reachable (consent + email)</div><div className="text-2xl font-semibold tabular-nums text-teal-800">{s.reachable}</div></div>
              <div className="ml-auto"><ExportButton name={s.name} definition={s.definition} /></div>
            </div>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-stone-500">JSON definition</summary>
              <pre className="mt-2 overflow-x-auto rounded bg-stone-900 p-3 text-stone-100">{JSON.stringify(s.definition, null, 2)}</pre>
            </details>
          </Card>
        ))}
      </div>
      <h2 className="mb-3 mt-10 text-lg font-semibold text-stone-900">Build a new segment</h2>
      <Builder />
    </>
  );
}
