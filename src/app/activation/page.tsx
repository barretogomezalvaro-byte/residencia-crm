import Link from "next/link";
import { db, isConfigured } from "@/lib/supabase";
import { describe, type Definition } from "@/lib/segments";
import { Card, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

async function live(name: string) {
  if (!isConfigured) return null;
  const { data: s } = await db().from("segment").select("id,definition").eq("name", name).maybeSingle();
  if (!s) return null;
  const { data: f } = await db().rpc("segment_funnel", { def: s.definition });
  return { def: s.definition as Definition, matched: f?.[0]?.matched_all as number, reachable: f?.[0]?.reachable as number };
}

function Count({ c }: { c: Awaited<ReturnType<typeof live>> }) {
  if (!c) return null;
  return (
    <div className="mt-3 rounded-lg bg-stone-50 p-3 text-sm">
      <div className="text-xs text-stone-500">{describe(c.def)}</div>
      <div className="mt-1">Live: <b className="tabular-nums">{c.matched}</b> match the rule · <b className="tabular-nums text-teal-800">{c.reachable}</b> reachable with consent</div>
    </div>
  );
}

export default async function Activation() {
  const [renew, top, conv] = await Promise.all([
    live("Renewal window 2027-28"), live("Top decile: priority room booking"), live("Applicants who never signed: conversion"),
  ]);
  return (
    <>
      <PageHeader kicker="Activation plan" title="What REB can do on Monday that it could not do on Friday">
        <p>Two working segments taken from the activation menu, and one journey trigger. Nothing is sent from here: the CRM produces the audience and says how we would know it worked. All three are saved on the <Link href="/segments" className="text-teal-800 underline">segments page</Link>.</p>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Segment A · Top decile by value">
          <h3 className="text-lg font-semibold">Priority room booking, no discount</h3>
          <p className="mt-1 text-sm text-stone-600">Current residents in the top 10% of everyone who has ever lived at REB by contracted rent (usually second- or third-year residents in premium rooms), who have not applied for 2027-28 yet. They choose next year&apos;s room before anyone else. It costs REB nothing and protects the rent.</p>
          <Count c={top} />
        </Card>
        <Card title="Segment B · Prospect with consent who never bought">
          <h3 className="text-lg font-semibold">Applicants who never signed: conversion</h3>
          <p className="mt-1 text-sm text-stone-600">Applied on the website, gave consent, never signed a contract, and we heard from them in the last 18 months. The only audience where a first-month discount is justified, because they already chose REB once.</p>
          <Count c={conv} />
        </Card>
      </div>

      <Card title="Journey trigger · Renewal" className="mt-4">
        <h3 className="text-lg font-semibold">Renewal journey for 2027-28</h3>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[180px_1fr]">
          <dt className="font-medium text-stone-500">Event that starts it</dt>
          <dd>1 February 2027, when the renewal window opens. From then on, checked every day: a resident with a 2026-27 stay and no 2027-28 application enters.</dd>
          <dt className="font-medium text-stone-500">Who enters</dt>
          <dd>The segment <i>Renewal window 2027-28</i>: lifecycle = resident (so not yet renewing) and applied for next year = no, on top of the consent floor.</dd>
          <dt className="font-medium text-stone-500">Who is excluded</dt>
          <dd>Anyone without email consent or a usable email (enforced by audience_base) · anyone who applies, who leaves the journey that same day · anyone with an incident in the last 12 months, who gets a conversation with the director instead of an email · the top decile, who already get priority booking (segment A).</dd>
          <dt className="font-medium text-stone-500">Messages</dt>
          <dd>Three emails, two weeks apart: “keep your room”, “your friends are staying”, “last week to keep your room”. Stops after the third or on application.</dd>
          <dt className="font-medium text-stone-500">Control group</dt>
          <dd>A fixed 10% of residents, chosen by a hash of their REB-ID (<code>in_holdout</code>), get no journey email, only the standard notice at reception. Fixed by ID, so nobody moves between groups.</dd>
          <dt className="font-medium text-stone-500">How we know it worked</dt>
          <dd>On 31 March 2027: renewal application rate in the journey group vs the control group. It worked if the journey group is at least 5 points higher. Last year&apos;s baseline is on the overview page.</dd>
        </dl>
        <Count c={renew} />
      </Card>
    </>
  );
}
