import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./supabaseConfig";

const config = getSupabasePublicConfig();
if (!config) throw new Error("Supabase configuration is missing. Check the .env file.");

export const supabase = createClient(config.url, config.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
