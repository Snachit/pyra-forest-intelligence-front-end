"use client";

/** The footer's model status: live when the API answers with a loaded model. */
import { StatusChip } from "@/components/hud/hud";
import { useApiStatus } from "@/lib/api/use-api-status";

export function ModelStatus() {
  const status = useApiStatus();
  return <StatusChip kind={status === "online" ? "live" : status === "offline" ? "offline" : "pending"} />;
}
