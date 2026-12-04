"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/supabase";
import { describe, FIELDS, OPS, type Rule } from "@/lib/segments";
import ExportButton from "./ExportButton";

const blank = (): Rule => ({ field: "lifecycle_stage", op: "eq", value: "resident" });

export default function Builder() {
  const router = useRouter();
  const [rules, setRules] = useState<Rule[]>([blank()]);
  const [counts, setCounts] = useState<{ matched_all: number; reachable: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const def = { rules };

  useEffect(() => {
    const t = setTimeout(async () => {
      const { data, error } = await db().rpc("segment_funnel", { def: { rules } });
      setErr(error?.message ?? null);
      setCounts(data?.[0] ?? null);
    }, 250);
    return () => clearTimeout(t);
  }, [rules]);

  const set = (i: number, patch: Partial<Rule>) => setRules(rules.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const changeField = (i: number, field: string) => {
    const f = FIELDS[field];
    set(i, { field, op: OPS[f.type][0][0], value: f.type === "bool" ? true : f.type === "num" ? 1 : f.options?.[0] ?? "" });
  };

  async function save() {
    setSaved(null);
    const { error } = await db().from("segment").insert({ name, description: desc || null, definition: def });
    if (error) return setErr(error.message);
    setSaved(`Saved “${name}”.`);
    setName(""); setDesc("");
    router.refresh();
  }

  const input = "rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm";
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="space-y-2">
        {rules.map((r, i) => {
          const f = FIELDS[r.field];
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="w-10 text-xs font-medium text-stone-400">{i === 0 ? "WHERE" : "AND"}</span>
              <select className={input} value={r.field} onChange={(e) => changeField(i, e.target.value)}>
                {Object.entries(FIELDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <select className={input} value={r.op} onChange={(e) => set(i, { op: e.target.value, value: ["in", "not_in"].includes(e.target.value) ? [String(Array.isArray(r.value) ? r.value[0] : r.value)] : Array.isArray(r.value) ? r.value[0] : r.value })}>
                {OPS[f.type].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {f.type === "bool" && (
                <select className={input} value={String(r.value)} onChange={(e) => set(i, { value: e.target.value === "true" })}>
                  <option value="true">yes</option><option value="false">no</option>
                </select>
              )}
              {f.type === "num" && <input type="number" className={`${input} w-24`} value={Number(r.value)} onChange={(e) => set(i, { value: Number(e.target.value) })} />}
              {f.type === "text" && !Array.isArray(r.value) && (
                <select className={input} value={String(r.value)} onChange={(e) => set(i, { value: e.target.value })}>
                  {f.options?.map((o) => <option key={o}>{o}</option>)}
                </select>
              )}
              {f.type === "text" && Array.isArray(r.value) && (
                <span className="flex flex-wrap gap-2">
                  {f.options?.map((o) => (
                    <label key={o} className="flex items-center gap-1 text-sm">
                      <input type="checkbox" checked={(r.value as string[]).includes(o)} onChange={(e) => set(i, { value: e.target.checked ? [...(r.value as string[]), o] : (r.value as string[]).filter((x) => x !== o) })} />{o}
                    </label>
                  ))}
                </span>
              )}
              {rules.length > 1 && <button className="text-xs text-red-700 hover:underline" onClick={() => setRules(rules.filter((_, j) => j !== i))}>remove</button>}
            </div>
          );
        })}
        <button className="text-sm text-teal-800 hover:underline" onClick={() => setRules([...rules, blank()])}>+ add condition</button>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-6 border-t border-stone-100 pt-4">
        <div><div className="text-xs text-stone-500">Match the rule</div><div className="text-3xl font-semibold tabular-nums text-stone-400">{counts?.matched_all ?? "…"}</div></div>
        <div><div className="text-xs text-stone-500">Reachable (consent + email)</div><div className="text-3xl font-semibold tabular-nums text-teal-800">{counts?.reachable ?? "…"}</div></div>
        <div className="ml-auto"><ExportButton name={name || "segment"} definition={def} /></div>
      </div>
      <p className="mt-2 text-xs text-stone-500">{describe(def)}</p>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}

      <div className="mt-5 grid gap-2 border-t border-stone-100 pt-4 sm:grid-cols-[1fr_2fr_auto]">
        <input className={input} placeholder="Segment name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={input} placeholder="What it is for (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <button disabled={name.trim().length < 3} onClick={save} className="rounded-lg bg-teal-800 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40">Save segment</button>
      </div>
      {saved && <p className="mt-2 text-sm text-emerald-700">{saved}</p>}
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-stone-500">JSON that will be saved</summary>
        <pre className="mt-2 overflow-x-auto rounded bg-stone-900 p-3 text-stone-100">{JSON.stringify(def, null, 2)}</pre>
      </details>
    </div>
  );
}
