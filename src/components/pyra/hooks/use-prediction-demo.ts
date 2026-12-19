import { useCallback, useState } from "react";

export function usePredictionDemo() {
  const [hasRun, setHasRun] = useState(false);
  const runPrediction = useCallback(() => setHasRun(true), []);

  return { hasRun, runPrediction };
}
