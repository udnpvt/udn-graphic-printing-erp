export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

function readViteEnvironment(): Record<string, string | undefined> {
  const meta = import.meta as ImportMeta & { env?: Record<string, string | undefined> };
  return meta.env ?? {};
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const env = readViteEnvironment();
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";

  if (!url || !anonKey) {
    throw new Error("Supabase configuration is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  return { url, anonKey };
}

export function isSupabaseReady(): boolean {
  const env = readViteEnvironment();
  return Boolean(
  import.meta.env.VITE_SUPABASE_URL?.trim() &&
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
);
}
