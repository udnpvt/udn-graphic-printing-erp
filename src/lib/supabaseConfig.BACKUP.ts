export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

const FALLBACK_SUPABASE_URL =
  "https://kjggsnwqqohhhzbjbffb.supabase.co";

const FALLBACK_SUPABASE_ANON_KEY =
  "sb_publishable_WTSdWyYlzwiT4B5igCpZ9A_0KErcaDH";

function readViteEnvironment(): Record<string, string | undefined> {
  const meta = import.meta as ImportMeta & {
    env?: Record<string, string | undefined>;
  };

  return meta.env ?? {};
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const env = readViteEnvironment();

  const url =
    env.VITE_SUPABASE_URL?.trim() ||
    FALLBACK_SUPABASE_URL;

  const anonKey =
    env.VITE_SUPABASE_ANON_KEY?.trim() ||
    FALLBACK_SUPABASE_ANON_KEY;

  return { url, anonKey };
}

export function isSupabaseReady(): boolean {
  return true;
}
