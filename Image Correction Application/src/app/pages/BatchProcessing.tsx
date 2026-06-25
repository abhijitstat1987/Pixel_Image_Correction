import { useState } from "react";
import { Check, X, Loader2, Clock, XCircle } from "lucide-react";
import { BATCH_IMAGES, LIVE_LOG } from "../data";

const STEPS = ["Upload", "SKU Mapping", "Criteria", "Process", "Results"];

function StatusBadge({ s }: { s: string }) {
  if (s === "Completed") return <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">{s}</span>;
  if (s === "Processing") return <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">{s}...</span>;
  return <span className="text-[11px] font-semibold text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">{s}</span>;
}

export default function BatchProcessing() {
  const [filter, setFilter] = useState("All");
  const processed = BATCH_IMAGES.filter(i => i.status === "Completed").length;
  const processing = BATCH_IMAGES.filter(i => i.status === "Processing").length;
  const pending = BATCH_IMAGES.filter(i => i.status === "Pending").length;
  const failed = 2;

  const filtered = filter === "All" ? BATCH_IMAGES : BATCH_IMAGES.filter(i => i.status === filter);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Stepper */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-2 flex-shrink-0">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 ${i === 3 ? "text-gray-900" : i < 3 ? "text-gray-500" : "text-gray-300"}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${i < 3 ? "bg-emerald-500 text-white" : i === 3 ? "bg-[#DC2626] text-white" : "bg-gray-200 text-gray-400"}`}>
                {i < 3 ? <Check size={10} /> : i + 1}
              </div>
              <span className="text-sm font-medium">{s}</span>
            </div>
            {i < STEPS.length - 1 && <div className="w-8 h-px bg-gray-200 mx-1" />}
          </div>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-sm font-medium text-emerald-700">System Active</span>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Config */}
        <aside className="w-52 bg-white border-r border-gray-200 p-4 flex-shrink-0 space-y-5">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Criteria Source</p>
            <div className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 font-medium">
              <Check size={12} /> criteria_batch_v3.xlsx
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Processing Parameters</p>
            <div className="space-y-2">
              {[["All 16 Platforms", true], ["Auto-detect SKU", true]].map(([label, on]) => (
                <div key={label as string} className="flex items-center justify-between text-xs">
                  <span className="text-gray-700">{label as string}</span>
                  <div className={`w-8 h-4 rounded-full flex items-center px-0.5 ${on ? "bg-emerald-500" : "bg-gray-300"}`}>
                    <div className={`w-3 h-3 bg-white rounded-full transition-transform ${on ? "translate-x-4" : ""}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Model Config</p>
            <div className="space-y-2">
              {["Gemini 1.5 Pro", "SAM-3 + Pixel-SAM"].map((m) => (
                <div key={m} className="flex items-center justify-between px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700">
                  <span>{m}</span>
                  <span className="text-gray-400">▾</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-auto">
            <p className="text-xs text-gray-500 mb-1">Est. Remaining</p>
            <p className="text-lg font-bold text-gray-900">4m 32s</p>
            <button className="mt-3 w-full py-2 border border-[#DC2626] text-[#DC2626] text-sm font-semibold rounded-lg hover:bg-red-50">
              Cancel Job
            </button>
            <button className="mt-2 w-full py-1.5 text-xs text-gray-600 hover:underline">View Results</button>
          </div>
        </aside>

        {/* Center Image Grid */}
        <main className="flex-1 overflow-y-auto p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Image Queue — {BATCH_IMAGES.length} Images</h2>
              <p className="text-sm text-gray-500">{processed} of {BATCH_IMAGES.length} processed</p>
            </div>
            <div className="flex gap-2 text-xs">
              {[["All", BATCH_IMAGES.length, "gray"], [`Processing (${processing})`, processing, "amber"], [`Completed (${processed})`, processed, "emerald"], [`Failed (${failed})`, failed, "red"], [`Pending (${pending})`, pending, "gray"]].map(([label, count, color]) => (
                <button key={label as string} onClick={() => setFilter((label as string).replace(/\s*\(\d+\)/, ""))} className={`px-3 py-1 rounded-full font-medium border transition-colors ${filter === (label as string).replace(/\s*\(\d+\)/, "") ? `bg-${color}-100 text-${color}-700 border-${color}-300` : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}>
                  {label as string}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {filtered.map((img) => (
              <div key={img.id} className={`bg-white border rounded-xl overflow-hidden shadow-sm ${img.status === "Processing" ? "border-amber-400 ring-1 ring-amber-200" : "border-gray-200"}`}>
                <img src={img.image} alt={img.name} className="w-full h-32 object-cover" />
                <div className="p-3">
                  <p className="text-xs font-semibold text-gray-800">{img.name}</p>
                  <div className="flex items-center justify-between mt-1 text-[11px] text-gray-500">
                    <span>{img.sku}</span>
                    <span>{img.platforms} Plat.</span>
                  </div>
                  <div className="mt-2"><StatusBadge s={img.status} /></div>
                </div>
              </div>
            ))}
          </div>
        </main>

        {/* Right Log */}
        <aside className="w-64 bg-white border-l border-gray-200 flex-shrink-0 flex flex-col">
          <div className="border-b border-gray-200 px-4 py-3">
            <p className="text-sm font-semibold text-gray-800">Live Processing Log</p>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1 font-mono text-[11px]">
            {LIVE_LOG.map((l, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-gray-400 flex-shrink-0">[{l.time}]</span>
                <span className={l.type === "error" ? "text-red-600" : l.type === "success" ? "text-emerald-600" : "text-gray-700"}>{l.msg}</span>
              </div>
            ))}
          </div>

          {/* Progress */}
          <div className="border-t border-gray-200 p-4 space-y-3">
            <p className="text-xs font-semibold text-gray-700">Batch Progress</p>
            <div className="space-y-2">
              {[["Completed", processed, "#10B981"], ["Processing", processing, "#F59E0B"], ["Pending", pending, "#D1D5DB"], ["Failed", failed, "#EF4444"]].map(([label, count, color]) => (
                <div key={label as string} className="flex items-center gap-2 text-xs">
                  <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: color as string }} />
                  <div className="flex-1 h-1.5 bg-gray-100 rounded-full">
                    <div className="h-full rounded-full" style={{ width: `${((count as number) / BATCH_IMAGES.length) * 100}%`, background: color as string }} />
                  </div>
                  <span className="text-gray-500 w-6 text-right">{count as number}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-700 mb-2">LLM Activity</p>
              {[["Gemini", "#4285F4", "Processing 3 jobs"], ["SAM-3", "#7C3AED", "Queue depth 6"], ["Claude", "#FF6B35", "Idle"]].map(([name, color, status]) => (
                <div key={name as string} className="flex items-center gap-2 text-[11px] mb-1">
                  <span className="w-2 h-2 rounded-full" style={{ background: color as string }} />
                  <span className="text-gray-700">{name as string}:</span>
                  <span className="text-gray-500">{status as string}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
