"use client";
import { useState } from "react";
import { db } from "@/lib/supabase";

// Minimal fields only: the ID, a first name to personalise, the email, and the stage. Nothing else leaves the CRM.
export const EXPORT_FIELDS = ["reb_id", "first_name", "email", "lifecycle_stage"] as const;

export default function ExportButton({ name, definition }: { name: string; definition: unknown }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const { data, error } = await db().rpc("segment_preview", { def: definition });
    setBusy(false);
    if (error) return alert(error.message);
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [EXPORT_FIELDS.join(","), ...(data ?? []).map((r: Record<string, unknown>) => EXPORT_FIELDS.map((f) => esc(r[f])).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
  }
  return (
    <button onClick={run} disabled={busy} className="rounded-lg border border-teal-700 px-3 py-1.5 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-50">
      {busy ? "Exporting…" : "Export CSV"}
    </button>
  );
}
