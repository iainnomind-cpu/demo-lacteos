import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True cuando el proyecto esta conectado a Supabase. */
export const haySupabase = Boolean(url && anon);

let cliente: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!haySupabase) throw new Error("Supabase no esta configurado");
  if (!cliente) cliente = createClient(url!, anon!);
  return cliente;
}
