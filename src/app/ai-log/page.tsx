import fs from "node:fs";
import path from "node:path";
import { REPO } from "@/lib/site";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-static";

function parse(md: string) {
  const lines = md.split("\n");
  const rows = lines.filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*|`/g, "")));
  // "## Heading" sections before the table become [heading, paragraph] pairs
  const sections: [string, string][] = [];
  for (const block of md.split(/^## /m).slice(1)) {
    const [title, ...body] = block.split("\n");
    const text = body.filter((l) => !l.startsWith("|")).join(" ").replace(/\s+/g, " ").trim();
    if (text) sections.push([title.trim(), text]);
  }
  return { rows, sections };
}

export default function AiLog() {
  const md = fs.readFileSync(path.join(process.cwd(), "docs", "ai-log.md"), "utf8");
  const { rows, sections } = parse(md);
  return (
    <>
      <PageHeader kicker="AI log" title="Where I steered the AI">
        <p>I built this CRM with Claude (Anthropic). Each line is a moment where it proposed something and I decided otherwise, in my own words. Source: <a className="text-teal-800 underline" href={`${REPO}/blob/main/docs/ai-log.md`}>docs/ai-log.md</a>.</p>
      </PageHeader>
      <div className="mb-8 grid gap-4 md:grid-cols-2">
        {sections.map(([t, p]) => (
          <section key={t} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-700">{t}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-700">{p}</p>
          </section>
        ))}
      </div>
      <h2 className="mb-3 text-lg font-semibold text-stone-900">Decisions where I overruled or changed the AI</h2>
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
    </>
  );
}
