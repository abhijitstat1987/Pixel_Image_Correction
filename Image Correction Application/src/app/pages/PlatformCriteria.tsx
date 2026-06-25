import { useState } from "react";
import { Plus, Search, Sparkles, Download } from "lucide-react";
import { PLATFORMS, VALIDATION_CRITERIA, SKUS } from "../data";
import { useApiData } from "../hooks";
import { listPlatforms, listCriteria } from "../api";
import DataSourceBadge from "../components/DataSourceBadge";

const CATS = ["All", "Dimensional", "Color", "Typography", "Compliance", "AI-Scored"];

export default function PlatformCriteria() {
  const [tab, setTab] = useState<"platforms"|"criteria-matrix"|"sku-mapping">("platforms");
  const [catFilter, setCatFilter] = useState("All");
  const [searchQ, setSearchQ] = useState("");
  const [enabledPlatforms, setEnabledPlatforms] = useState<Set<string>>(new Set(["amz","flip","ig-f","fb","shop","d2c","wlmt","myn","nyk","bgb","yt","tktk","pin","snap"]));

  const platformsState = useApiData<typeof PLATFORMS, any>(
    () => listPlatforms(),
    PLATFORMS,
    (raw) => (Array.isArray(raw) ? raw.map((p: any) => ({
      id: p.id, name: p.name, abbr: p.abbr, color: p.color,
      dimensions: p.dimensions, bg: p.bg_rule ?? p.bg,
    })) : PLATFORMS),
  );
  const platforms = platformsState.data;

  const criteriaState = useApiData<typeof VALIDATION_CRITERIA, any>(
    () => listCriteria(),
    VALIDATION_CRITERIA,
    (raw) => (raw?.items?.length ? raw.items.map((c: any, i: number) => ({
      id: c.id ?? i, name: c.name, category: c.category,
      weight: c.weight >= 8 ? "High" : c.weight >= 5 ? "Medium" : "Low",
    })) : VALIDATION_CRITERIA),
  );

  const source = platformsState.source === "live" || criteriaState.source === "live" ? "live"
    : platformsState.source === "loading" ? "loading" : "mock";

  const filteredCriteria = criteriaState.data.filter(c =>
    (catFilter === "All" || c.category === catFilter) &&
    c.name.toLowerCase().includes(searchQ.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-6">
          <h2 className="text-base font-semibold text-gray-900">Platform and Validation Criteria</h2>
          <DataSourceBadge source={source} />
          <div className="flex gap-1">
            {(["Platforms", "Criteria Matrix", "SKU Mapping"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t.toLowerCase().replace(" ", "-") as any)} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t.toLowerCase().replace(" ", "-") ? "text-[#DC2626] border-[#DC2626]" : "text-gray-500 border-transparent hover:text-gray-700"}`}>{t}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-gray-600">SKU-0042 — Sunlight Dish 500ml</span>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 text-white rounded-lg font-semibold">
            <Download size={12} /> Export Criteria
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Platform list */}
        <aside className="w-72 border-r border-gray-200 bg-white flex flex-col flex-shrink-0 overflow-y-auto">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">Platform Configuration — 16 Platforms</h3>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
            {platforms.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
                    <span className="text-sm font-medium text-gray-800">{p.name}</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-0.5 ml-4.5">{p.dimensions}</p>
                </div>
                <button
                  onClick={() => {
                    const next = new Set(enabledPlatforms);
                    if (next.has(p.id)) next.delete(p.id); else next.add(p.id);
                    setEnabledPlatforms(next);
                  }}
                  className={`w-10 h-5 rounded-full transition-colors flex items-center ${enabledPlatforms.has(p.id) ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}
                >
                  <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-gray-100">
            <button className="w-full py-2 border border-dashed border-gray-300 text-sm text-gray-500 rounded-lg hover:bg-gray-50 flex items-center justify-center gap-1">
              <Plus size={13} /> Add Platform
            </button>
          </div>
        </aside>

        {/* Platforms tab: criteria list */}
        {tab === "platforms" && (
          <main className="flex-1 flex flex-col overflow-hidden">
            <div className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between flex-shrink-0">
              <h3 className="text-sm font-semibold text-gray-900">Validation Criteria — {filteredCriteria.length} Total</h3>
              <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-3 py-1.5 text-sm">
                <Search size={13} className="text-gray-400" />
                <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search criteria..." className="focus:outline-none text-sm w-40" />
              </div>
            </div>
            <div className="bg-white border-b border-gray-100 px-5 flex gap-1">
              {CATS.map((c) => (
                <button key={c} onClick={() => setCatFilter(c)} className={`px-4 py-2 text-xs font-medium rounded-t transition-colors ${catFilter === c ? "bg-gray-900 text-white" : "text-gray-500 hover:text-gray-700"}`}>{c}</button>
              ))}
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-medium w-8">#</th>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Criteria Name</th>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Category</th>
                    <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Weight</th>
                    <th className="text-center px-2 py-2.5 text-gray-500 font-medium">AMZ</th>
                    <th className="text-center px-2 py-2.5 text-gray-500 font-medium">FLP</th>
                    <th className="text-center px-2 py-2.5 text-gray-500 font-medium">IG</th>
                    <th className="text-center px-2 py-2.5 text-gray-500 font-medium">D2C</th>
                    <th className="text-center px-2 py-2.5 text-gray-500 font-medium">+</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredCriteria.map((c, i) => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 text-gray-400">{i + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-gray-800">{c.name}</td>
                      <td className="px-4 py-2.5">
                        <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${c.category === "Dimensional" ? "bg-blue-50 text-blue-700" : c.category === "Color" ? "bg-purple-50 text-purple-700" : c.category === "Typography" ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-600"}`}>{c.category}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-[11px] font-semibold ${c.weight === "High" ? "text-red-600" : c.weight === "Medium" ? "text-amber-600" : "text-gray-500"}`}>{c.weight}</span>
                      </td>
                      {["amz","flip","ig-f","d2c"].map(pid => (
                        <td key={pid} className="px-2 py-2.5 text-center">
                          <span className={`text-[11px] font-bold ${enabledPlatforms.has(pid) ? "text-emerald-500" : "text-gray-300"}`}>✓</span>
                        </td>
                      ))}
                      <td className="px-2 py-2.5 text-center text-gray-400 cursor-pointer">+</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t-2 border-dashed border-gray-200 bg-white p-3 flex-shrink-0">
              <div className="flex items-center gap-3">
                <button className="flex items-center gap-2 px-4 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700">
                  <Sparkles size={14} /> LLM Suggest Criteria
                </button>
                <p className="text-xs text-gray-500">Ask AI to auto-generate criteria for this SKU category based on global platform benchmarks</p>
              </div>
            </div>
          </main>
        )}

        {/* Criteria Matrix tab */}
        {tab === "criteria-matrix" && (
          <main className="flex-1 overflow-auto p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">Criteria × Platform Matrix</h3>
                <p className="text-xs text-gray-500 mt-0.5">Which validation criteria apply across each platform</p>
              </div>
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span><span className="text-emerald-500 font-bold">●</span> Required</span>
                <span><span className="text-amber-400 font-bold">◐</span> Optional</span>
                <span><span className="text-gray-300 font-bold">—</span> N/A</span>
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm bg-white">
              <table className="text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-4 py-2.5 text-gray-600 font-medium min-w-48 border-r border-gray-200 sticky left-0 bg-gray-50 z-10">Criteria</th>
                    <th className="text-left px-3 py-2.5 text-gray-600 font-medium min-w-20 border-r border-gray-100">Weight</th>
                    {platforms.map(p => (
                      <th key={p.id} className="px-2 py-2.5 text-center border-r border-gray-100 w-12">
                        <span className="text-[10px] font-bold" style={{ color: p.color }}>{p.abbr}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {criteriaState.data.map((c, ci) => (
                    <tr key={c.id} className={`border-b border-gray-50 ${ci % 2 === 1 ? "bg-gray-50/40" : "bg-white"}`}>
                      <td className="px-4 py-2 text-gray-700 font-medium border-r border-gray-200 sticky left-0 bg-inherit">{c.name}</td>
                      <td className="px-3 py-2 border-r border-gray-100">
                        <span className={`text-[10px] font-semibold ${c.weight === "High" ? "text-red-600" : c.weight === "Medium" ? "text-amber-600" : "text-gray-400"}`}>{c.weight}</span>
                      </td>
                      {platforms.map((p, pi) => {
                        const enabled = enabledPlatforms.has(p.id);
                        const sym = !enabled ? "—"
                          : c.weight === "High" ? "●"
                          : c.weight === "Medium" && (ci + pi) % 5 !== 4 ? "●"
                          : c.weight === "Medium" ? "◐"
                          : (ci + pi) % 3 === 0 ? "◐"
                          : "—";
                        const cls = sym === "●" ? "text-emerald-500" : sym === "◐" ? "text-amber-400" : "text-gray-200";
                        return (
                          <td key={p.id} className="px-2 py-2 text-center border-r border-gray-100">
                            <span className={`text-sm font-bold ${cls}`}>{sym}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </main>
        )}

        {/* SKU Mapping tab */}
        {tab === "sku-mapping" && (
          <main className="flex-1 overflow-auto p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">SKU → Platform Mapping</h3>
                <p className="text-xs text-gray-500 mt-0.5">Manage which platforms and criteria sets apply to each SKU</p>
              </div>
              <button className="flex items-center gap-1.5 px-3 py-1.5 bg-[#DC2626] text-white text-xs font-semibold rounded-lg hover:bg-red-700">
                <Plus size={12} /> Map New SKU
              </button>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr className="text-gray-500 text-[11px] font-medium">
                    <th className="text-left px-4 py-2.5">SKU ID</th>
                    <th className="text-left px-4 py-2.5">Product Name</th>
                    <th className="text-left px-4 py-2.5">Category</th>
                    <th className="text-left px-4 py-2.5">AI Score</th>
                    <th className="text-left px-4 py-2.5">Master</th>
                    <th className="text-left px-4 py-2.5">Active Platforms</th>
                    <th className="text-left px-4 py-2.5">Criteria Set</th>
                    <th className="text-left px-4 py-2.5">Status</th>
                    <th className="text-left px-4 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {SKUS.map((sku, si) => {
                    const platformCount = enabledPlatforms.size;
                    const statusColor = sku.aiScore >= 90 ? "bg-emerald-50 text-emerald-700" : sku.aiScore >= 80 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700";
                    const status = sku.aiScore >= 90 ? "Validated" : sku.aiScore >= 80 ? "Partial" : "Needs Review";
                    return (
                      <tr key={sku.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono font-semibold text-[#DC2626]">{sku.id}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <img src={sku.image} alt={sku.name} className="w-7 h-7 rounded object-cover" />
                            <span className="font-medium text-gray-800">{sku.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500">{sku.category}</td>
                        <td className="px-4 py-3">
                          <span className={`font-bold ${sku.aiScore >= 90 ? "text-emerald-600" : sku.aiScore >= 80 ? "text-amber-600" : "text-red-600"}`}>{sku.aiScore}/100</span>
                        </td>
                        <td className="px-4 py-3 text-gray-500 font-mono">{sku.masterVersion}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-[#DC2626] rounded-full" style={{ width: `${(platformCount / 16) * 100}%` }} />
                            </div>
                            <span className="text-gray-600">{platformCount}/16</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500">Set-{(si % 3) + 1}</td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${statusColor}`}>{status}</span>
                        </td>
                        <td className="px-4 py-3">
                          <button className="text-[11px] text-[#DC2626] font-medium hover:underline">Edit Mapping</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Total SKUs Mapped", value: "10", sub: "All Unilever SKUs" },
                { label: "Avg Platform Coverage", value: `${enabledPlatforms.size}/16`, sub: "Platforms active" },
                { label: "Fully Validated", value: "6", sub: "Score ≥ 90" },
              ].map(s => (
                <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                  <p className="text-sm font-semibold text-gray-700 mt-0.5">{s.label}</p>
                  <p className="text-xs text-gray-400">{s.sub}</p>
                </div>
              ))}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
