import { useState, useEffect, useCallback } from "react";
import { API_CONFIGURED } from "./api";

export type DataSource = "live" | "mock" | "loading";

export interface ApiState<T> {
  data: T;
  source: DataSource;
  error: string | null;
  loading: boolean;
  refetch: () => void;
}

/**
 * Fetch data from the backend with automatic fallback to local mock data.
 *
 * - If no API base URL is configured, immediately returns `fallback` (source="mock").
 * - If the request fails (backend down, CORS, timeout), falls back to `fallback`.
 * - On success, returns live data (source="live"), optionally transformed via `select`.
 */
export function useApiData<T, R = T>(
  fetcher: () => Promise<R>,
  fallback: T,
  select?: (raw: R) => T,
  deps: unknown[] = [],
): ApiState<T> {
  const [data, setData] = useState<T>(fallback);
  const [source, setSource] = useState<DataSource>(
    API_CONFIGURED ? "loading" : "mock",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(API_CONFIGURED);

  const load = useCallback(async () => {
    if (!API_CONFIGURED) {
      setData(fallback);
      setSource("mock");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const raw = await fetcher();
      const next = (select ? select(raw) : (raw as unknown as T)) ?? fallback;
      setData(next);
      setSource("live");
      setError(null);
    } catch (e: any) {
      setData(fallback);
      setSource("mock");
      setError(e?.message || "Request failed");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  return { data, source, error, loading, refetch: load };
}
