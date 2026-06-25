import { useState } from "react";
import { Download, ChevronLeft, ChevronRight, AlertTriangle, Check, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { RadialBarChart, RadialBar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

const MEASUREMENTS = [
  { element: "Product Body", rawW: "312", rawH: "580", procW: "349", procH: "720", deltaW: "+12%", deltaH: "+24%", status: "Pass" },
  { element: "Label", rawW: "290", rawH: "180", procW: "324", procH: "200", deltaW: "+12%", deltaH: "+11%", status: "Pass" },
  { element: "Cap", rawW: "68", rawH: "68", procW: "76", procH: "76", deltaW: "+12%", deltaH: "+12%", status: "Pass" },
  { element: "Background", rawW: "1440", rawH: "900", procW: "1440", procH: "900", deltaW: "0", deltaH: "0", status: "Pass" },
  { element: "Text 'Sunlight'", rawW: "85", rawH: "22", procW: "95", procH: "25", deltaW: "+12%", deltaH: "+14%", status: "Warn" },
];

export default function MeasurementComparison() {
  const [tab, setTab] = useState<"visual" | "table" | "delta">("visual");

  return (
    <div className="flex flex-col h-full overflow-hidden bg-white">
      {/* Sub-header */}
      <div className="border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-6">
          <h2 className="text-base font-semibold text-gray-900">Measurement &amp; Comparison — SKU-0042</h2>
          <div className="flex gap-1">
            {(["Visual Compare", "Measurement Table", "Delta Report"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t.split(" ")[0].toLowerCase() as any)} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t.split(" ")[0].toLowerCase() ? "text-[#DC2626] border-[#DC2626]" : "text-gray-500 border-transparent hover:text-gray-700"}`}>{t}</button>
            ))}
          </div>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm font-semibold rounded-lg hover:bg-gray-800">
          <Download size={14} /> Export Report
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">

        {/* ── Measurement Table tab ── */}
        {tab === "table" && (
          <div className="p-6">
            <div className="grid grid-cols-3 gap-4 mb-6">
              {[{ label: "Elements Detected", val: "5", sub: "Product, Label, Cap, BG, Text" }, { label: "Criteria Met", val: "94/100", sub: "6 criteria need attention" }, { label: "Overall Delta", val: "+18%", sub: "Average size increase applied" }].map(k => (
                <div key={k.label} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                  <p className="text-xs text-gray-500 mb-1">{k.label}</p>
                  <p className="text-xl font-bold text-gray-900">{k.val}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{k.sub}</p>
                </div>
              ))}
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden mb-6">
              <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                <p className="text-sm font-semibold text-gray-900">Full Element Measurements</p>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr className="border-b border-gray-200">
                    {["Element", "Raw W", "Raw H", "Proc W", "Proc H", "Δ Width", "Δ Height", "% Fill", "Status"].map(h => (
                      <th key={h} className="text-left px-4 py-2.5 text-gray-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {[
                    { element: "Product Body", rw: 312, rh: 580, pw: 349, ph: 720, fill: "72%", status: "Pass" },
                    { element: "Label", rw: 290, rh: 180, pw: 324, ph: 200, fill: "28%", status: "Pass" },
                    { element: "Cap", rw: 68, rh: 68, pw: 76, ph: 76, fill: "8%", status: "Pass" },
                    { element: "Background", rw: 1440, rh: 900, pw: 1440, ph: 900, fill: "100%", status: "Pass" },
                    { element: "Text 'Sunlight'", rw: 85, rh: 22, pw: 95, ph: 25, fill: "9%", status: "Warn" },
                    { element: "Lemon Graphic", rw: 40, rh: 40, pw: 45, ph: 45, fill: "4%", status: "Pass" },
                  ].map(r => {
                    const dw = (((r.pw - r.rw) / r.rw) * 100).toFixed(0);
                    const dh = (((r.ph - r.rh) / r.rh) * 100).toFixed(0);
                    return (
                      <tr key={r.element} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5 font-medium text-gray-800">{r.element}</td>
                        <td className="px-4 py-2.5 font-mono text-gray-500">{r.rw}px</td>
                        <td className="px-4 py-2.5 font-mono text-gray-500">{r.rh}px</td>
                        <td className="px-4 py-2.5 font-mono text-gray-700">{r.pw}px</td>
                        <td className="px-4 py-2.5 font-mono text-gray-700">{r.ph}px</td>
                        <td className="px-4 py-2.5 font-mono text-emerald-600">+{dw}%</td>
                        <td className="px-4 py-2.5 font-mono text-emerald-600">+{dh}%</td>
                        <td className="px-4 py-2.5 font-semibold text-gray-700">{r.fill}</td>
                        <td className="px-4 py-2.5">
                          {r.status === "Pass" ? <span className="flex items-center gap-1 text-emerald-600"><Check size={11} /> Pass</span> : <span className="flex items-center gap-1 text-amber-500"><AlertTriangle size={11} /> Warn</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
              <p className="text-sm font-semibold text-gray-900 mb-3">Element Size Distribution</p>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={[{ name: "Body", raw: 312, proc: 349 }, { name: "Label", raw: 290, proc: 324 }, { name: "Cap", raw: 68, proc: 76 }, { name: "Text", raw: 85, proc: 95 }]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 11 }} />
                  <Bar dataKey="raw" fill="#D1D5DB" name="Raw" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="proc" fill="#DC2626" name="Processed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ── Delta Report tab ── */}
        {tab === "delta" && (
          <div className="p-6">
            <div className="grid grid-cols-3 gap-4 mb-6">
              {[
                { label: "Total Changes", val: "12", icon: <TrendingUp size={16} className="text-emerald-500" />, color: "emerald" },
                { label: "Warnings", val: "2", icon: <AlertTriangle size={16} className="text-amber-500" />, color: "amber" },
                { label: "Score Improvement", val: "+24pts", icon: <TrendingUp size={16} className="text-blue-500" />, color: "blue" },
              ].map(k => (
                <div key={k.label} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
                  {k.icon}
                  <div>
                    <p className="text-xs text-gray-500">{k.label}</p>
                    <p className="text-lg font-bold text-gray-900">{k.val}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden mb-6">
              <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                <p className="text-sm font-semibold text-gray-900">Change Delta Report</p>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr className="border-b border-gray-200">
                    {["Correction", "Before", "After", "Change", "Platform Impact", "Severity"].map(h => (
                      <th key={h} className="text-left px-4 py-2.5 text-gray-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {[
                    { correction: "Product height resize", before: "62% frame", after: "72% frame", change: "+10%", platforms: "All 16", severity: "High", up: true },
                    { correction: "Background color", before: "#F8F7F2", after: "#FFFFFF", change: "Normalised", platforms: "Amazon, Flipkart +9", severity: "High", up: true },
                    { correction: "Label contrast", before: "3.8:1", after: "5.2:1", change: "+37%", platforms: "All 16", severity: "High", up: true },
                    { correction: "Shadow removal", before: "Present", after: "None", change: "Removed", platforms: "Amazon, Walmart", severity: "Medium", up: true },
                    { correction: "Aspect ratio", before: "3:4", after: "1:1", change: "Square crop", platforms: "Instagram, TikTok", severity: "High", up: true },
                    { correction: "Resolution upscale", before: "1440×1800", after: "2000×2000", change: "+39%", platforms: "Amazon", severity: "High", up: true },
                    { correction: "EXIF data", before: "Present", after: "Stripped", change: "Removed", platforms: "All 16", severity: "Low", up: true },
                    { correction: "Text 'Sunlight' size", before: "11pt", after: "11pt", change: "No change", platforms: "Myntra (warn)", severity: "Low", up: false },
                    { correction: "Lemon graphic scale", before: "40px", after: "45px", change: "+12%", platforms: "All 16", severity: "Low", up: true },
                  ].map((r, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-800">{r.correction}</td>
                      <td className="px-4 py-2.5 font-mono text-gray-500">{r.before}</td>
                      <td className="px-4 py-2.5 font-mono text-gray-800">{r.after}</td>
                      <td className="px-4 py-2.5">
                        <span className={`flex items-center gap-1 font-semibold ${r.up ? "text-emerald-600" : "text-gray-400"}`}>
                          {r.up ? <TrendingUp size={10} /> : <Minus size={10} />} {r.change}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">{r.platforms}</td>
                      <td className="px-4 py-2.5">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${r.severity === "High" ? "bg-red-100 text-red-700" : r.severity === "Medium" ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-600"}`}>{r.severity}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-emerald-700 mb-2">Validation Score Improvement</p>
                <div className="flex items-end gap-3">
                  <div className="text-center"><p className="text-2xl font-bold text-red-500">72</p><p className="text-[11px] text-gray-400">Before</p></div>
                  <TrendingUp size={20} className="text-emerald-500 mb-1" />
                  <div className="text-center"><p className="text-2xl font-bold text-emerald-600">96</p><p className="text-[11px] text-gray-400">After</p></div>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-blue-700 mb-2">Platform Coverage Change</p>
                <div className="flex items-end gap-3">
                  <div className="text-center"><p className="text-2xl font-bold text-amber-500">9</p><p className="text-[11px] text-gray-400">Platforms passing</p></div>
                  <TrendingUp size={20} className="text-blue-500 mb-1" />
                  <div className="text-center"><p className="text-2xl font-bold text-blue-700">16</p><p className="text-[11px] text-gray-400">Platforms passing</p></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Visual Compare tab (original content) ── */}
        {tab === "visual" && (
        <div>
        {/* Side-by-side images */}
        <div className="grid grid-cols-2 border-b border-gray-200">
          {/* RAW */}
          <div className="relative p-8 flex flex-col items-center bg-gray-50 border-r border-gray-200">
            <span className="absolute top-4 left-4 text-[11px] font-semibold text-gray-500 uppercase tracking-wider border border-gray-200 bg-white px-2 py-0.5 rounded">Raw Image</span>
            <div className="relative mt-6">
              <img src="https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=240&h=320&fit=crop" alt="raw" className="rounded-lg shadow-md" style={{ width: 200, height: 280 }} />
              {/* Measurement overlays */}
              <div className="absolute top-8 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <div className="w-24 h-px bg-red-500" />
                <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded mt-1">W: 312px</span>
              </div>
              <div className="absolute top-1/2 -translate-y-1/2 left-1 flex items-center flex-col">
                <div className="w-px h-20 bg-red-500" />
                <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded mt-1 rotate-0">H: 580px</span>
              </div>
            </div>
          </div>

          {/* PROCESSED */}
          <div className="relative p-8 flex flex-col items-center bg-gray-50">
            <span className="absolute top-4 left-4 text-[11px] font-semibold text-emerald-700 uppercase tracking-wider border border-emerald-200 bg-emerald-50 px-2 py-0.5 rounded">Processed Image</span>
            {/* Toggle arrow */}
            <button className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 bg-white border border-gray-200 rounded-full shadow flex items-center justify-center">
              <ChevronLeft size={12} className="text-gray-500" />
              <ChevronRight size={12} className="text-gray-500" />
            </button>
            <div className="relative mt-6">
              <img src="https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=240&h=320&fit=crop" alt="processed" className="rounded-lg shadow-md" style={{ width: 230, height: 320 }} />
              <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <div className="w-28 h-px bg-emerald-500" />
                <span className="text-[10px] bg-emerald-500 text-white px-1.5 py-0.5 rounded mt-1">W: 349px</span>
              </div>
              <div className="absolute top-1/2 -translate-y-1/2 left-1 flex items-center flex-col">
                <div className="w-px h-24 bg-red-500" />
                <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded mt-1">H: 720px (+24%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom section */}
        <div className="grid grid-cols-3 gap-0">
          {/* Measurements table */}
          <div className="col-span-2 border-r border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Element Measurements Table</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200">
                  {["Element", "Raw W/H", "Proc W/H", "Delta W/H", "Status"].map(h => (
                    <th key={h} className="text-left py-2 pr-4 text-gray-500 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {MEASUREMENTS.map((r) => (
                  <tr key={r.element} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-4 font-medium text-gray-800">{r.element}</td>
                    <td className="py-2.5 pr-4 text-gray-500 font-mono">{r.rawW}/{r.rawH}</td>
                    <td className="py-2.5 pr-4 text-gray-700 font-mono">{r.procW}/{r.procH}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      <span className={r.deltaW === "0" ? "text-gray-400" : "text-emerald-600"}>{r.deltaW} / {r.deltaH}</span>
                    </td>
                    <td className="py-2.5">
                      {r.status === "Pass" ? (
                        <span className="flex items-center gap-1 text-emerald-600"><Check size={12} /> Pass</span>
                      ) : (
                        <span className="flex items-center gap-1 text-amber-500"><AlertTriangle size={12} /> Warn</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Validation summary */}
          <div className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Validation Summary</h3>
            <div className="flex items-center gap-3 mb-4">
              <div className="relative w-20 h-20">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart cx="50%" cy="50%" innerRadius="60%" outerRadius="100%" data={[{ value: 94, fill: "#10B981" }]} startAngle={90} endAngle={-270}>
                    <RadialBar dataKey="value" cornerRadius={4} background={{ fill: "#F3F4F6" }} />
                  </RadialBarChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-gray-900">94</span>
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">Criteria met: 94/100</p>
                <p className="text-xs text-amber-600 mt-0.5">2 warnings found in text scaling</p>
              </div>
            </div>

            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Platform Status</p>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {[["Amazon", true], ["Flipkart", true], ["Instagram", true], ["D2C", false]].map(([name, ok]) => (
                <span key={name as string} className={`text-xs px-2 py-0.5 rounded font-medium flex items-center gap-1 ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {ok ? "✓" : "○"} {name as string}
                </span>
              ))}
            </div>

            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Insights</p>
            <ul className="text-xs text-gray-600 space-y-1.5">
              <li className="flex items-start gap-1.5"><Check size={11} className="text-emerald-500 mt-0.5 flex-shrink-0" /> Visual weight is optimized for mobile listing view.</li>
              <li className="flex items-start gap-1.5"><AlertTriangle size={11} className="text-amber-500 mt-0.5 flex-shrink-0" /> Brand logo height is 1.2% below Amazon recommended minimum.</li>
            </ul>

            <button className="mt-4 w-full py-2 border-2 border-[#DC2626] text-[#DC2626] text-sm font-semibold rounded-xl hover:bg-red-50">
              View Full Report
            </button>
          </div>
        </div>
        </div>
        )} {/* end visual tab */}

      </div>
    </div>
  );
}
