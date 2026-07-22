import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ERPDataState } from "../types";
import { supabase } from "./supabase";

export async function loadCloudState(userId: string): Promise<ERPDataState | null> {
  const { data, error } = await supabase
    .from("erp_snapshots")
    .select("payload")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data?.payload as ERPDataState | undefined) ?? null;
}

export async function saveCloudState(userId: string, payload: ERPDataState): Promise<void> {
  const { error } = await supabase.from("erp_snapshots").upsert(
    { owner_id: userId, payload, schema_version: 1 },
    { onConflict: "owner_id" },
  );
  if (error) throw error;
}

export function subscribeToCloudState(
  userId: string,
  onChange: (state: ERPDataState) => void,
): RealtimeChannel {
  return supabase
    .channel(`erp-snapshot-${userId}-${Date.now()}-${Math.random()}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "erp_snapshots", filter: `owner_id=eq.${userId}` },
      (change) => {
        const row = change.new as { payload?: ERPDataState };
        if (row?.payload) onChange(row.payload);
      },
    )
    .subscribe();
}
