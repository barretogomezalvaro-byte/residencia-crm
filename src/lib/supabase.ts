import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Only the public anon (publishable) key is ever used. It can read and save segments, nothing else (see supabase/schema.sql, section 10).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;
export function db(): SupabaseClient {
  if (!url || !key) throw new Error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  if (!client) client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
