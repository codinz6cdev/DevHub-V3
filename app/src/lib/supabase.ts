import { createClient } from "@supabase/supabase-js";

// Defaults are the DevHub project's public URL and anon key (safe to ship; Row Level Security protects the data).
// A build can still override them with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.
const DEFAULT_URL = "https://vibzrvcerjhmmhozqtvx.supabase.co";
const DEFAULT_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZpYnpydmNlcmpobW1ob3pxdHZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5ODA2NTcsImV4cCI6MjExMjU1NjY1N30.cciXH5oKzw6jBdpqmRXbTb1xrUkxucRbofJ8xbCHD0s";
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL;
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_KEY;
export const configured = Boolean(url && key);
export const VERIFY_URL = (import.meta.env.VITE_VERIFY_URL as string | undefined) || undefined;
// The anon key is public by design; Row Level Security in the database protects the data.
export const supabase = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });

/** Throws a readable error if a Supabase call failed, otherwise returns its data. */
export function must<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
