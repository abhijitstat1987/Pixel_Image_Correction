import type { DataSource } from "../hooks";

/** Tiny pill showing whether data is live from the API or local mock fallback. */
export default function DataSourceBadge({ source }: { source: DataSource }) {
  if (source === "loading") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-500">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-pulse" />
        Loading…
      </span>
    );
  }
  if (source === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Live API
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700" title="Backend not connected — showing sample data">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      Demo data
    </span>
  );
}
