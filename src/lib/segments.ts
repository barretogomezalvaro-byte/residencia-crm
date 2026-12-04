export type Rule = { field: string; op: string; value: string | number | boolean | string[] };
export type Definition = { rules: Rule[] };

// Must match the whitelist in _segment_where() (supabase/schema.sql)
export const FIELDS: Record<string, { label: string; type: "text" | "bool" | "num"; options?: string[] }> = {
  lifecycle_stage: { label: "Lifecycle stage", type: "text", options: ["lead", "applicant", "resident", "renewing", "alumni"] },
  applied_next_year: { label: "Applied for next year", type: "bool" },
  value_decile: { label: "Value decile (1 = top 10%)", type: "num" },
  months_since_last_interaction: { label: "Months since last contact", type: "num" },
  events_12m: { label: "Events in last 12 months", type: "num" },
  incidents_12m: { label: "Incidents in last 12 months", type: "num" },
  stays_count: { label: "Number of stays", type: "num" },
  contracted_rent_eur: { label: "Contracted rent, all stays (€)", type: "num" },
  current_room_type: { label: "Current room type", type: "text", options: ["individual", "individual premium", "shared double"] },
  current_payer: { label: "Who pays the current stay", type: "text", options: ["student", "family", "scholarship"] },
  acquisition_channel: { label: "First came through", type: "text", options: ["web", "Spotahome", "Uniplaces", "HousingAnywhere", "front desk"] },
  nationality: { label: "Nationality", type: "text", options: ["ES", "IT", "FR", "DE", "MX", "US"] },
  university: { label: "University", type: "text", options: ["UCM", "UAM", "UPM", "UC3M", "URJC", "ESIC", "CEU San Pablo", "Comillas", "IE University", "Nebrija"] },
  in_holdout: { label: "In the 10% control group", type: "bool" },
  has_phone: { label: "Has a phone", type: "bool" },
};
export const OPS: Record<string, [string, string][]> = {
  text: [["eq", "is"], ["neq", "is not"], ["in", "is any of"], ["not_in", "is none of"]],
  bool: [["eq", "is"]],
  num: [["lte", "≤"], ["gte", "≥"], ["eq", "="]],
};

export function describe(def: Definition): string {
  return def.rules
    .map((r) => {
      const f = FIELDS[r.field];
      const op = OPS[f?.type ?? "text"]?.find(([k]) => k === r.op)?.[1] ?? r.op;
      const v = Array.isArray(r.value) ? r.value.join(", ") : String(r.value);
      return `${f?.label ?? r.field} ${op} ${v}`;
    })
    .join(" AND ");
}
