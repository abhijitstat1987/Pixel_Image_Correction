import { useState } from "react";
import { Download, Filter, Maximize2, Zap, AlertCircle, RotateCcw } from "lucide-react";
import { PLATFORMS, SKUS, VALIDATION_CRITERIA } from "../data";

function score(skuIdx: number, platIdx: number, critIdx: number): number | null {
  const seed = (skuIdx * 17 + platIdx * 7 + critIdx * 3) % 23;
  if (seed < 2) return null;
  if (seed < 4) return 72 + (seed * 5);
  if (seed < 6) return 85 + (seed * 2);
  return 95 + (seed % 5);
}

function ScoreCell({ val }: { val: number | null }) {
  if (val === null) return <td className="px-0.5 py-0.5"><div className="w-9 h-7 bg-gray-100 rounded flex items-center justify-center text-gray-300 text-[10px]">—</div></td>;
  const bg = val >= 95 ? "#D1FAE5" : val >= 88 ? "#FEF3C7" : "#FEE2E2";
  const color = val >= 95 ? "#065F46" : val >= 88 ? "#92400E" : "#991B1B";
  return (
    <td className="px-0.5 py-0.5">
      <div className="w-9 h-7 rounded flex items-center justify-center text-[11px] font-bold cursor-pointer hover:opacity-80" style={{ background: bg, color }}>
        {val}
      </div>
    </td>
  );
}

const ABBRS = PLATFORMS.slice(0, 12).map(p => p.abbr);

export default function ValidationMatrix() {
  const [campaign, setCampaign] = useState("Summer Refresh Campaign");
  const [search, setSearch] = useState("");

  const filteredSKUs = SKUS.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main table */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Validation Matrix</h2>
            <p className="text-xs text-gray-500">Track validation results across all SKUs, platforms and criteria</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Export CSV</button>
            <button className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Export PDF</button>
            <button className="p-1.5 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50"><Maximize2 size={14} /></button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border-b border-gray-200 px-5 py-2 flex items-center gap-2 flex-shrink-0 text-xs">
          {[campaign, "All SKUs (247)", "All Platforms (16)", "All Criteria (100)"].map((f) => (
            <button key={f} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50">{f} ▾</button>
          ))}
          <div className="flex gap-1 ml-1">
            {["All", "Pass", "Fail"].map(f => (
              <button key={f} className="px-2.5 py-1 rounded text-gray-600 bg-gray-100 hover:bg-gray-200">{f}</button>
            ))}
          </div>
          <button className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg border border-gray-200">Last 30 days ▾</button>
          <button className="ml-auto px-4 py-1.5 bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">Apply Filters</button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* SKU list */}
          <div className="w-48 border-r border-gray-200 bg-white overflow-y-auto flex-shrink-0">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-3 py-2">
              <p className="text-[11px] font-semibold text-gray-500 uppercase">SKU List</p>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search SKUs..." className="mt-1 w-full text-[11px] border border-gray-200 rounded px-2 py-1 focus:outline-none" />
            </div>
            <div className="divide-y divide-gray-50">
              {filteredSKUs.map((sku) => {
                const s = SKUS.indexOf(sku);
                const scores = PLATFORMS.slice(0, 12).map((_, p) => score(s, p, 0)).filter(Boolean) as number[];
                const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
                return (
                  <div key={sku.id} className="px-3 py-2 cursor-pointer hover:bg-blue-50">
                    <p className="text-xs font-semibold text-gray-800 truncate">{sku.name}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className={`text-[11px] font-bold ${avg >= 95 ? "text-emerald-600" : avg >= 88 ? "text-amber-600" : "text-red-600"}`}>{avg}/100</span>
                      {avg < 95 && <AlertCircle size={10} className="text-amber-500" />}
                    </div>
                  </div>
                );
              })}
              <div className="px-3 py-2 text-[11px] text-[#DC2626] cursor-pointer hover:underline font-medium">+ 237 more</div>
            </div>

            {/* Quick Actions */}
            <div className="border-t border-gray-200 p-3 flex-shrink-0">
              <button className="w-full py-2 bg-gray-900 text-white text-xs font-semibold rounded-lg mb-2 flex items-center justify-center gap-1">
                <Zap size={11} /> New Single Job
              </button>
              <button className="w-full py-1.5 border border-gray-200 text-xs text-gray-700 rounded-lg mb-1 hover:bg-gray-50">New Batch Job</button>
              <button className="w-full py-1.5 border border-[#DC2626] text-xs text-[#DC2626] rounded-lg hover:bg-red-50">Review Queue</button>
            </div>
          </div>

          {/* Matrix grid */}
          <div className="flex-1 overflow-auto">
            <table className="text-[11px]">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="border-b border-gray-200">
                  <th className="sticky left-0 bg-white text-left px-3 py-2 text-gray-500 font-medium text-xs w-40">Validation Criteria</th>
                  {ABBRS.map(a => (
                    <th key={a} className="px-0.5 py-2 text-center">
                      <span className="text-[10px] font-semibold text-gray-500">{a}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {/* Overall row */}
                <tr className="bg-gray-50">
                  <td className="sticky left-0 bg-gray-50 px-3 py-1.5 font-semibold text-gray-800">Platform Overall (SKU-0042)</td>
                  {ABBRS.map((_, p) => { const v = 88 + (p * 3) % 12; return <ScoreCell key={p} val={v} />; })}
                </tr>
                {/* Category headers + criteria */}
                {["DIMENSIONAL", "COLOR", "TYPOGRAPHY", "COMPLIANCE"].map((cat, ci) => (
                  <>
                    <tr key={`cat-${cat}`} className="bg-gray-50/50">
                      <td colSpan={ABBRS.length + 1} className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">{cat}</td>
                    </tr>
                    {VALIDATION_CRITERIA.filter((_, i) => (i % 4) === ci).slice(0, 4).map((crit, ri) => (
                      <tr key={crit.id} className="hover:bg-blue-50/30">
                        <td className="sticky left-0 bg-white px-3 py-1.5 text-gray-700 max-w-40 truncate">{crit.name}</td>
                        {ABBRS.map((_, p) => <ScoreCell key={p} val={score(0, p, ri)} />)}
                      </tr>
                    ))}
                  </>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-white border-t-2 border-gray-200">
                <tr>
                  <td className="sticky left-0 bg-white px-3 py-2 text-xs font-bold text-gray-700">Overall Score</td>
                  {ABBRS.map((_, p) => { const v = 90 + (p * 2) % 9; return <td key={p} className="px-0.5 py-1"><div className="w-9 h-7 rounded flex items-center justify-center text-[11px] font-bold" style={{ background: "#D1FAE5", color: "#065F46" }}>{v}</div></td>; })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Right LLM Insights */}
      <aside className="w-64 bg-white border-l border-gray-200 flex-shrink-0 overflow-y-auto p-4 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-5 h-5 rounded bg-blue-500 flex items-center justify-center text-white text-[10px] font-bold">G</div>
            <p className="text-xs font-bold text-blue-600 uppercase">Gemini 1.5 Pro</p>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-gray-700 leading-relaxed">
            <p><strong>White Background</strong> criterion is failing for Flipkart, Instagram, Myntra +4 others. Apply background normalization to fix 7 platform failures at once.</p>
          </div>
          <button className="mt-2 w-full py-2 bg-[#DC2626] text-white text-xs font-semibold rounded-lg hover:bg-red-700">Apply Fix</button>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2">Failing Criteria Summary</p>
          <div className="space-y-2">
            {[
              { name: "White Background", detail: "4 platforms failing", warn: false },
              { name: "Shadow Present", detail: "platforms (AMZ-2,...)", warn: false },
              { name: "Background Color", detail: "1 platform (WLMT)", warn: true },
              { name: "Shadow Present", detail: "3 platforms (SHOP, BGB,...)", warn: true },
            ].map((f, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <span className={`mt-0.5 flex-shrink-0 ${f.warn ? "text-amber-500" : "text-red-500"}`}>{f.warn ? "⚠" : "✗"}</span>
                <div>
                  <p className="font-medium text-gray-800">{f.name}</p>
                  <p className="text-gray-500">{f.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2">Quick Actions</p>
          <button className="w-full py-2 bg-[#DC2626] text-white text-xs font-semibold rounded-lg mb-2 flex items-center justify-center gap-1 hover:bg-red-700">
            <Zap size={11} /> Fix All Failures (Auto)
          </button>
          <button className="w-full py-1.5 border border-gray-200 text-xs text-gray-700 rounded-lg mb-1 hover:bg-gray-50 flex items-center justify-center gap-1">
            <RotateCcw size={11} /> Run Re-Validation
          </button>
          <button className="w-full py-1.5 border border-gray-200 text-xs text-gray-700 rounded-lg hover:bg-gray-50">Compare with Master</button>
          <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">Last run: 2 hours ago · Model: Gemini 1.5 Pro · Job ID: JOB-2847 · Duration: 4m 23s</p>
        </div>
      </aside>
    </div>
  );
}
