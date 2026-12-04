import Link from "next/link";
import type { ReactNode } from "react";

const STAGE_STYLE: Record<string, string> = {
  lead: "bg-stone-100 text-stone-700 ring-stone-300",
  applicant: "bg-amber-50 text-amber-800 ring-amber-300",
  resident: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  renewing: "bg-teal-700 text-white ring-teal-700",
  alumni: "bg-indigo-50 text-indigo-800 ring-indigo-200",
};
export function StageBadge({ stage }: { stage: string }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STAGE_STYLE[stage] ?? STAGE_STYLE.lead}`}>
      {stage}
    </span>
  );
}

const SRC_STYLE: Record<string, string> = {
  web: "bg-sky-50 text-sky-800 ring-sky-200",
  portal: "bg-orange-50 text-orange-800 ring-orange-200",
  frontdesk: "bg-violet-50 text-violet-800 ring-violet-200",
};
export function SourceChip({ source }: { source: string }) {
  const label = source === "frontdesk" ? "front desk" : source;
  return <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SRC_STYLE[source] ?? ""}`}>{label}</span>;
}

export function PageHeader({ title, kicker, children }: { title: string; kicker?: string; children?: ReactNode }) {
  return (
    <header className="mb-8">
      {kicker && <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">{kicker}</p>}
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">{title}</h1>
      {children && <div className="mt-3 max-w-3xl text-[15px] leading-relaxed text-stone-600">{children}</div>}
    </header>
  );
}

export function Card({ title, children, className = "", aside }: { title?: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={`rounded-xl border border-stone-200 bg-white p-5 shadow-sm ${className}`}>
      {title && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, href }: { label: string; value: ReactNode; sub?: ReactNode; href?: string }) {
  const inner = (
    <div className="h-full rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-teal-600">
      <div className="text-[13px] text-stone-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">{value}</div>
      {sub && <div className="mt-1 text-xs leading-snug text-stone-500">{sub}</div>}
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function NotConfigured() {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
      The database connection is not configured yet. Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
      <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel and redeploy.
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="rounded-xl border border-red-300 bg-red-50 p-5 text-sm text-red-900">Could not load data: {message}</div>;
}

export const IDENTITY_RULE = [
  ["1", "Same email", "Same normalised email (lower-case, trimmed). Portal relay addresses never count: they change with every enquiry."],
  ["2", "Same phone + same first name", "Siblings share the family mobile, never the first name. At the front desk, if the name box holds the phone: same phone + same room this year."],
  ["3", "Front desk: name + room + year", "No phone at reception: the full name must match the person who holds that room in that academic year."],
  ["4", "Same name + move-in date → review", "No email and no phone: never merged by the machine. A new record is created and a person decides. 1 September is everyone's move-in date."],
  ["5", "Otherwise a new person", "Only if the row has a usable email or phone, or is a named portal enquiry. Anything else stays unresolved and is counted."],
] as const;
