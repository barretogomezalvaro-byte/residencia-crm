export const fmt = (n: number | null | undefined) => (n == null ? "–" : new Intl.NumberFormat("en-GB").format(n));
export const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");
export const eur = (n: number | null | undefined) =>
  n == null ? "–" : new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
export const day = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "–";
export const dayTime = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";

export const STAGES = ["lead", "applicant", "resident", "renewing", "alumni"] as const;
export type Stage = (typeof STAGES)[number];
export const SOURCE_LABEL: Record<string, string> = { web: "Web application", portal: "Portal lead", frontdesk: "Front desk" };
