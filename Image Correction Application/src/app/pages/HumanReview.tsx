import { useState } from "react";
import { Check, X, MessageSquare, Clock, AlertTriangle, User, Tag } from "lucide-react";
import { REVIEW_QUEUE } from "../data";
import { useApiData } from "../hooks";
import { listReview } from "../api";
import DataSourceBadge from "../components/DataSourceBadge";

const VALIDATION_ROWS = [
  { criteria: "Product Vertical Alignment", target: "Center", actual: "Center", pass: true },
  { criteria: "Label Legibility", target: "> 12pt", actual: "14pt", pass: true },
  { criteria: "Background Color", target: "#FFFFFF", actual: "#FFFFFF", pass: true },
  { criteria: "Product Padding (Top)", target: "10%", actual: "10%", pass: true },
  { criteria: "Product Padding (Bottom)", target: "5%", actual: "5%", pass: true },
  { criteria: "Reflection Artifacts", target: "None", actual: "Removed", pass: true },
];

const HISTORY = [
  { ver: "v1.0", label: "Raw Upload", time: "10:30", desc: "Source: S3 Upload" },
  { ver: "v1.1", label: "Auto-crop", time: "10:32", desc: "System Process" },
  { ver: "v1.2", label: "Resize Applied", time: "10:35", desc: "Gemini 1.5 Pro" },
  { ver: "v1.3", label: "BG Removal", time: "10:38", desc: "SAM-2 Model" },
  { ver: "v1.4", label: "Contrast Fix", time: "10:42", desc: "Auto AI" },
];

function PriorityBadge({ p }: { p: string }) {
  const colors: Record<string, string> = { High: "text-red-600 bg-red-50", Medium: "text-amber-600 bg-amber-50", Low: "text-gray-600 bg-gray-100" };
  return <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${colors[p]}`}>● {p}</span>;
}

export default function HumanReview() {
  const [comment, setComment] = useState("");
  const [instructions, setInstructions] = useState("");
  const [tab, setTab] = useState<"all" | "single" | "batch" | "generated">("all");

  const { data: queue, source } = useApiData<typeof REVIEW_QUEUE, any>(
    () => listReview(),
    REVIEW_QUEUE,
    (raw) => (Array.isArray(raw) && raw.length ? raw.map((r: any) => ({
      id: r.job_id ?? r.id,
      sku: r.sku_id ?? r.sku,
      name: r.sku_name ?? r.name,
      type: (r.mode ?? "single").toString().toUpperCase(),
      priority: r.priority ?? "Medium",
      score: Math.round(r.ai_score ?? r.score ?? 0),
      platforms: r.platform_count ?? r.platforms ?? 0,
      time: r.time ?? "just now",
    })) : REVIEW_QUEUE),
  );

  const [selectedId, setSelectedId] = useState(REVIEW_QUEUE[0].id);
  const filtered = tab === "all" ? queue : queue.filter(j => j.type.toLowerCase().startsWith(tab));
  const selected = queue.find(j => j.id === selectedId) ?? queue[0] ?? REVIEW_QUEUE[0];
  const setSelected = (job: typeof REVIEW_QUEUE[number]) => setSelectedId(job.id);

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left Queue */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
        {/* Header */}
        <div className="px-4 pt-3 pb-2 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-gray-900">Review Queue</p>
              <DataSourceBadge source={source} />
            </div>
            <div className="flex items-center gap-1.5">
              <button className="text-xs px-2.5 py-1 bg-gray-800 text-white rounded-lg font-medium">Sort: Priority ▾</button>
              <button className="text-xs px-2.5 py-1 border border-gray-200 text-gray-600 rounded-lg">Assign to me</button>
            </div>
          </div>
          <div className="flex gap-0 mt-2 text-[11px] border-b border-gray-100">
            {[["All", queue.length], ["Single Images", 28], ["Batch Jobs", 12], ["Generated Masters", 7]].map(([label, count]) => (
              <button key={label as string} onClick={() => setTab((label as string).split(" ")[0].toLowerCase() as any)} className={`px-2 py-1.5 font-medium ${tab === (label as string).split(" ")[0].toLowerCase() ? "text-gray-900 border-b-2 border-[#DC2626]" : "text-gray-400"}`}>
                {label} ({count})
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {filtered.map((job) => (
            <button key={job.id} onClick={() => setSelected(job)} className={`w-full text-left px-3 py-3 hover:bg-gray-50 transition-colors ${selected.id === job.id ? "bg-blue-50 border-l-2 border-[#DC2626]" : ""}`}>
              <div className="flex items-start justify-between gap-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="text-[10px] font-semibold text-gray-400 uppercase">{job.type}</span>
                    <PriorityBadge p={job.priority} />
                  </div>
                  <p className="text-xs font-semibold text-gray-800 truncate">{job.sku} — {job.name}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{job.platforms} Platforms · {job.time}</p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <span className={`text-xs font-bold ${job.score >= 95 ? "text-emerald-600" : job.score >= 88 ? "text-amber-600" : "text-red-600"}`}>{job.score}/100</span>
                  <p className="text-[10px] text-gray-400">AI</p>
                </div>
              </div>
            </button>
          ))}
        </div>
        <div className="p-3 border-t border-gray-100 text-xs text-center text-[#DC2626] font-medium cursor-pointer hover:underline">
          Load more (39 remaining)
        </div>
      </aside>

      {/* Center Review */}
      <main className="flex-1 bg-gray-50 overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Reviewing: {selected.sku} — {selected.name}</h2>
            <span className="text-xs text-gray-500">{selected.id}</span>
          </div>
          <div className="flex gap-2">
            <Tag size={14} className="text-gray-400" />
            <X size={14} className="text-gray-400 cursor-pointer" />
          </div>
        </div>

        {/* Three-panel images */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          {[
            { label: "RAW UPLOAD", badge: null, img: "https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=200&h=240&fit=crop" },
            { label: "AI CORRECTED", badge: `${selected.score} AI Score`, img: "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=200&h=240&fit=crop" },
            { label: "MASTER REFERENCE", badge: "Master v1.3", img: "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=200&h=240&fit=crop&sat=-100" },
          ].map(({ label, badge, img }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100">
                <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wide">{label}</span>
                {badge && <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${label.includes("AI") ? "bg-emerald-500 text-white" : "bg-amber-100 text-amber-700"}`}>{badge}</span>}
              </div>
              <img src={img} alt={label} className="w-full h-44 object-cover" />
            </div>
          ))}
        </div>

        {/* Validation Summary */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm mb-4">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-semibold text-gray-800">AI Validation Summary</p>
          </div>
          <table className="w-full text-xs">
            <thead className="bg-gray-50">
              <tr className="text-gray-400 text-[11px]">
                {["Criteria", "Target", "Actual", "Status"].map(h => <th key={h} className="text-left px-4 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {VALIDATION_ROWS.map((r) => (
                <tr key={r.criteria}>
                  <td className="px-4 py-2 text-gray-700">{r.criteria}</td>
                  <td className="px-4 py-2 text-gray-500">{r.target}</td>
                  <td className="px-4 py-2 text-gray-700">{r.actual}</td>
                  <td className="px-4 py-2"><Check size={13} className="text-emerald-500" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 py-2 border-t border-gray-100 flex items-center gap-3">
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded">All 16 platforms compliance: ✓ Pass</span>
            <span className="text-xs text-gray-500">Confidence: 98.7%</span>
          </div>
        </div>

        {/* Change History */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-semibold text-gray-800">Change History</p>
          </div>
          <div className="p-4 space-y-3">
            {HISTORY.map((h, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full bg-gray-300 border-2 border-white ring-1 ring-gray-200" />
                  {i < HISTORY.length - 1 && <div className="w-px h-6 bg-gray-200 mt-1" />}
                </div>
                <div className="flex-1 pb-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-800">{h.ver} — {h.label}</span>
                    <span className="text-[11px] text-gray-400">{h.time}</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">{h.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Right Decision Panel */}
      <aside className="w-64 bg-white border-l border-gray-200 flex-shrink-0 overflow-y-auto p-4 space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-900 mb-3">Expert Decision</p>
          <div className="space-y-2">
            <button className="w-full py-2.5 bg-emerald-500 text-white text-sm font-semibold rounded-xl hover:bg-emerald-600 flex items-center justify-center gap-2">
              <Check size={15} /> Approve
            </button>
            <button className="w-full py-2.5 border-2 border-red-300 text-red-600 text-sm font-semibold rounded-xl hover:bg-red-50 flex items-center justify-center gap-2">
              <X size={15} /> Reject
            </button>
            <button className="w-full py-2.5 border-2 border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 flex items-center justify-center gap-2">
              <MessageSquare size={15} /> Request Changes
            </button>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Review Comments</p>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Add your review comments here... Note any concerns or approval conditions"
            className="w-full text-xs border border-gray-200 rounded-lg p-2.5 h-20 resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 text-gray-700 placeholder:text-gray-400"
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Correction Instructions</p>
          <textarea
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            placeholder="If requesting changes, describe specific corrections needed..."
            className="w-full text-xs border border-gray-200 rounded-lg p-2.5 h-16 resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 text-gray-700 placeholder:text-gray-400"
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Transfer Ownership</p>
          <div className="flex gap-2">
            <select className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none text-gray-700">
              <option>Assign to another reviewer</option>
              <option>John D.</option>
              <option>Sarah K.</option>
            </select>
            <button className="px-3 py-1.5 bg-gray-800 text-white text-xs rounded-lg font-semibold">Assign</button>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Audit Trail</p>
          <div className="space-y-1.5 text-[11px]">
            {[["14:30", "AI completed validation"], ["14:31", "Assigned to John D."], ["14:32", "Under review"]].map(([time, event]) => (
              <div key={time as string} className="flex gap-2">
                <span className="text-gray-400 flex-shrink-0">{time as string}</span>
                <span className="text-gray-600">{event as string}</span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 mt-2">Approved images will be queued for platform export and stored in S3</p>
        </div>
      </aside>
    </div>
  );
}
