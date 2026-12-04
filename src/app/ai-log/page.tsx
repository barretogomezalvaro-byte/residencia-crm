import fs from "node:fs";
import path from "node:path";
import { REPO } from "@/lib/site";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-static";

function parse(md: string) {
  const lines = md.split("\n");
  const rows = lines.filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*|`/g, "")));
  const after = lines.slice(lines.findLastIndex((l) => l.startsWith("|")) + 1).join("\n").trim();
  return { rows, after };
}

export default function AiLog() {
  const md = fs.readFileSync(path.join(process.cwd(), "docs", "ai-log.md"), "utf8");
  const { rows, after } = parse(md);
  return (
    <>
      <PageHeader kicker="AI log" title="Where I steered the AI">
        <p>I built this CRM with Claude (Anthropic). Each line is a moment where it proposed something and I decided otherwise, in my own words. Source: <a className="text-teal-800 underline" href={`${REPO}/blob/main/docs/ai-log.md`}>docs/ai-log.md</a>.</p>
      </PageHeader>
      <div className="space-y-3">
        {rows.map(([n, date, proposed, decided, why]) => (
          <article key={n} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="text-xs text-stone-400">#{n} · {date}</div>
            <div className="mt-2 grid gap-4 sm:grid-cols-3">
              <div><div className="text-xs font-semibold uppercase tracking-wide text-stone-500">The AI proposed</div><p className="mt-1 text-sm">{proposed}</p></div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-teal-700">I decided</div><p className="mt-1 text-sm">{decided}</p></div>
              <div><div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Why</div><p className="mt-1 text-sm text-stone-600">{why}</p></div>
            </div>
          </article>
        ))}
      </div>
      {after && <div className="prose mt-6 whitespace-pre-line text-sm text-stone-600">{after}</div>}
    </>
  );
}
