"use client";

import { useEffect, useState } from "react";
import { API_URL, checkHealth } from "./client";
import type { ApiStatus } from "./contract";

/** Checks the backend once on mount, and again every 30 s while the page is open. */
export function useApiStatus(): ApiStatus {
  const [status, setStatus] = useState<ApiStatus>(API_URL ? "checking" : "not-configured");

  useEffect(() => {
    if (!API_URL) return;
    let cancelled = false;
    const run = () => checkHealth().then((s) => !cancelled && setStatus(s));
    run();
    const timer = setInterval(run, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return status;
}
