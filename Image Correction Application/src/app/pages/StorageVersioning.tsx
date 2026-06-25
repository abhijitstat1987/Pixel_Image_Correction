import { useState } from "react";
import { Search, Check, AlertTriangle, Download, Share2, Zap, Folder, File, ChevronRight, HardDrive, RefreshCw } from "lucide-react";
import { VERSIONS } from "../data";
import { useApiData } from "../hooks";
import { listVersions } from "../api";
import DataSourceBadge from "../components/DataSourceBadge";

const PLATFORM_BREAKDOWN = [
  { name: "Amazon", score: 98, warn: false },
  { name: "Flipkart", score: 97, warn: false },
  { name: "Instagram", score: 95, warn: false },
  { name: "D2C", score: 94, warn: false },
  { name: "Shopify", score: 98, warn: false },
  { name: "Walmart", score: 93, warn: true },
  { name: "Myntra", score: 91, warn: true },
  { name: "BigBasket", score: 96, warn: false },
];

const S3_ROWS: { indent: number; isFolder: boolean; name: string; size: string; count: string; modified: string; isFinal: boolean }[] = [
  { indent: 0, isFolder: true,  name: "raw-images/",               size: "",       count: "18 files", modified: "—",            isFinal: false },
  { indent: 1, isFolder: true,  name: "SKU-0042/",                 size: "",       count: "4 files",  modified: "—",            isFinal: false },
  { indent: 2, isFolder: false, name: "SKU-0042_v1.0_raw.jpg",     size: "2.4 MB", count: "",         modified: "Jan 15 10:30", isFinal: false },
  { indent: 2, isFolder: false, name: "SKU-0042_v1.1_cropped.png", size: "1.8 MB", count: "",         modified: "Jan 15 10:32", isFinal: false },
  { indent: 2, isFolder: false, name: "SKU-0042_v1.2_color.png",   size: "1.9 MB", count: "",         modified: "Jan 15 10:38", isFinal: false },
  { indent: 2, isFolder: false, name: "SKU-0042_v1.3_final.png",   size: "2.1 MB", count: "",         modified: "Jan 15 10:45", isFinal: true  },
  { indent: 1, isFolder: true,  name: "SKU-0043/",                 size: "",       count: "3 files",  modified: "—",            isFinal: false },
  { indent: 1, isFolder: true,  name: "SKU-0044/",                 size: "",       count: "5 files",  modified: "—",            isFinal: false },
  { indent: 0, isFolder: true,  name: "processed-images/",         size: "",       count: "47 files", modified: "—",            isFinal: false },
  { indent: 0, isFolder: true,  name: "master-images/",            size: "",       count: "12 files", modified: "—",            isFinal: false },
  { indent: 0, isFolder: true,  name: "exports/",                  size: "",       count: "8 files",  modified: "—",            isFinal: false },
];

export default function StorageVersioning() {
  const [tab, setTab] = useState<"version"|"validation"|"s3">("version");
  const [selectedSku, setSelectedSku] = useState("SKU-0042 Sunlight Dish");
  const [selectedVer, setSelectedVer] = useState(0);
  const [selectedFile, setSelectedFile] = useState<string | null>("SKU-0042_v1.3_final.png");

  const { data: versions, source } = useApiData<typeof VERSIONS, any>(
    () => listVersions("SKU-0042"),
    VERSIONS,
    (raw) => (Array.isArray(raw) && raw.length ? raw.map((v: any) => ({
      label: v.label,
      score: Math.round(v.ai_score ?? 0),
      author: v.author ?? "AI Auto",
      time: v.created_at ?? "",
      desc: v.description ?? "",
      platforms: v.platforms ?? 16,
      isFinal: v.is_final ?? false,
    })) : VERSIONS),
  );

  return (
    <div className="flex flex-col h-full overflow-hidden bg-white">
      {/* Sub-header */}
      <div className="border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-6">
          <h2 className="text-base font-semibold text-gray-900">Storage and Version Control</h2>
          <DataSourceBadge source={source} />
          <div className="flex gap-1">
            {(["Version History", "Validation Results", "S3 Browser"] as const).map(t => (
              <button key={t} onClick={() => setTab(t.split(" ")[0].toLowerCase() as any)} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t.split(" ")[0].toLowerCase() ? "text-[#DC2626] border-[#DC2626]" : "text-gray-500 border-transparent hover:text-gray-700"}`}>{t}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">Last sync: 12m ago</span>
          <button className="px-4 py-2 bg-emerald-500 text-white text-sm font-semibold rounded-lg hover:bg-emerald-600">Sync to S3</button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: SKU Browser */}
        <aside className="w-56 border-r border-gray-200 flex flex-col flex-shrink-0 overflow-y-auto">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-semibold text-gray-900 mb-2">SKU Browser</p>
            <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-2 py-1.5 text-xs">
              <Search size={12} className="text-gray-400" />
              <input placeholder="Search SKU..." className="focus:outline-none flex-1" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            <div>
              <p className="text-[11px] font-semibold text-gray-500 mb-2">Summer Refresh Campaign</p>
              <div className="space-y-1">
                <button onClick={() => setSelectedSku("SKU-0042 Sunlight Dish")} className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${selectedSku === "SKU-0042 Sunlight Dish" ? "bg-red-50 text-[#DC2626]" : "text-gray-700 hover:bg-gray-50"}`}>
                  SKU-0042 Sunlight Dish
                </button>
                {["v1.3 Final ✓", "v1.2 Color-corrected", "v1.1 Cropped", "v1.0 Raw"].map(v => (
                  <p key={v} className="pl-4 text-[11px] text-gray-500 py-0.5 cursor-pointer hover:text-gray-700">{v}</p>
                ))}
              </div>
              <div className="mt-2 space-y-1">
                {["SKU-0043 Dove Soap", "SKU-0044 Hellmanns", "SKU-0045 Knorr"].map(s => (
                  <button key={s} onClick={() => setSelectedSku(s)} className={`w-full text-left px-2 py-1.5 rounded-lg text-xs transition-colors ${selectedSku === s ? "bg-red-50 text-[#DC2626] font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>{s}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 p-3 space-y-1 text-xs">
            <div className="flex justify-between text-gray-600"><span>Total SKUs</span><span className="font-bold">42</span></div>
            <div className="flex justify-between text-gray-600"><span>Total Versions</span><span className="font-bold">187</span></div>
            <div className="flex justify-between text-gray-600"><span>Used Space</span><span className="font-bold">24.3 GB</span></div>
          </div>
        </aside>

        {/* Version History tab */}
        {tab === "version" && (
          <>
            <main className="flex-1 overflow-y-auto p-5 space-y-4">
              <h3 className="text-base font-semibold text-gray-900">Version History — SKU-0042</h3>
              <div className="space-y-3">
                {versions.map((v, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`w-3 h-3 rounded-full border-2 border-white ring-2 ${v.score >= 90 ? "ring-emerald-400 bg-emerald-400" : v.score === 0 ? "ring-gray-300 bg-gray-300" : "ring-amber-400 bg-amber-400"}`} />
                      {i < VERSIONS.length - 1 && <div className="w-px flex-1 bg-gray-200 min-h-8 mt-1" />}
                    </div>
                    <div onClick={() => setSelectedVer(i)} className={`flex-1 rounded-2xl border p-4 cursor-pointer transition-all ${selectedVer === i ? "border-[#DC2626] bg-red-50/30" : "border-gray-200 bg-white hover:border-gray-300"} shadow-sm`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-gray-900">{v.label}</span>
                            {v.isFinal && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">FINAL</span>}
                            <span className="text-[11px] text-gray-400">{v.time} • {v.author}</span>
                          </div>
                          <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">{v.desc}</p>
                          <button className="text-xs text-[#DC2626] font-medium mt-2 hover:underline">{v.platforms} platforms validated</button>
                        </div>
                        {v.score > 0 && (
                          <span className={`text-sm font-bold px-3 py-1 rounded-full ${v.score >= 90 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                            Score {v.score}/100
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-semibold text-gray-900">Visual Comparison — v1.0 vs v1.3</p>
                  <button className="px-3 py-1.5 bg-[#DC2626] text-white text-xs font-semibold rounded-lg hover:bg-red-700">Compare Full Screen</button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <img src="https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=260&h=200&fit=crop" alt="v1.0" className="w-full h-48 object-cover rounded-xl" />
                    <p className="text-center text-xs text-gray-500 mt-1">v1.0 Raw</p>
                  </div>
                  <div>
                    <img src="https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=260&h=200&fit=crop" alt="v1.3" className="w-full h-48 object-cover rounded-xl" />
                    <p className="text-center text-xs text-gray-500 mt-1">v1.3 Final</p>
                  </div>
                </div>
              </div>
            </main>
            <aside className="w-60 border-l border-gray-200 flex-shrink-0 overflow-y-auto p-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Validation Results — v1.3 Final</h3>
                <div className="relative w-24 h-24 mx-auto mb-3">
                  <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                    <circle cx="40" cy="40" r="32" fill="none" stroke="#F3F4F6" strokeWidth="8" />
                    <circle cx="40" cy="40" r="32" fill="none" stroke="#10B981" strokeWidth="8" strokeDasharray={`${(96/100)*201} ${201-(96/100)*201}`} strokeLinecap="round" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold text-gray-900">96</span>
                    <span className="text-xs text-gray-400 absolute bottom-4">/ 100</span>
                  </div>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Platform Breakdown</p>
                <div className="space-y-2">
                  {PLATFORM_BREAKDOWN.map(p => (
                    <div key={p.name} className="flex items-center justify-between text-xs">
                      <span className="text-gray-700">{p.name}</span>
                      <div className="flex items-center gap-1">
                        {p.warn ? <AlertTriangle size={10} className="text-amber-500" /> : <Check size={10} className="text-emerald-500" />}
                        <span className={`font-bold ${p.warn ? "text-amber-600" : "text-emerald-600"}`}>{p.score}%</span>
                      </div>
                    </div>
                  ))}
                  <button className="text-[11px] text-[#DC2626] font-medium hover:underline">+ 8 more platforms</button>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-blue-700 flex items-center gap-1.5 mb-1.5">
                  <Zap size={11} /> Gemini Recommendation
                </p>
                <p className="text-[11px] text-gray-700 leading-relaxed">Gemini suggests applying soft drop shadow (opacity 15%, blur 12px) to satisfy Flipkart and Walmart secondary criteria for SKU-0042.</p>
                <button className="mt-2 w-full py-1.5 bg-[#DC2626] text-white text-xs font-semibold rounded-lg hover:bg-red-700">Apply AI Fix</button>
              </div>
              <div className="space-y-2">
                <button className="w-full py-2 border border-gray-200 text-xs text-gray-700 rounded-lg hover:bg-gray-50 flex items-center justify-center gap-1.5">
                  <Download size={12} /> Download Results JSON
                </button>
                <button className="w-full py-2 border border-gray-200 text-xs text-gray-700 rounded-lg hover:bg-gray-50 flex items-center justify-center gap-1.5">
                  <Share2 size={12} /> Share Report
                </button>
              </div>
            </aside>
          </>
        )}

        {/* Validation Results tab */}
        {tab === "validation" && (
          <main className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-900">Validation Results — SKU-0042 v1.3 Final</h3>
              <div className="flex gap-2">
                <button className="px-3 py-1.5 border border-gray-200 text-xs text-gray-700 rounded-lg hover:bg-gray-50 flex items-center gap-1.5"><Download size={12} /> Export JSON</button>
                <button className="px-3 py-1.5 border border-gray-200 text-xs text-gray-700 rounded-lg hover:bg-gray-50 flex items-center gap-1.5"><Share2 size={12} /> Share</button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Overall Score", value: "96/100", color: "text-emerald-600", sub: "All 16 platforms" },
                { label: "Criteria Passed", value: "14/15", color: "text-emerald-600", sub: "1 optional warning" },
                { label: "AI Confidence", value: "98.7%", color: "text-blue-600", sub: "Validated" },
              ].map(c => (
                <div key={c.label} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-center">
                  <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
                  <p className="text-sm font-semibold text-gray-800 mt-1">{c.label}</p>
                  <p className="text-xs text-gray-500">{c.sub}</p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <p className="text-sm font-semibold text-gray-800">Platform Compliance (16/16)</p>
                <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded font-semibold">All Passed</span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 p-4">
                {[
                  ...PLATFORM_BREAKDOWN,
                  { name: "eBay", score: 97, warn: false },
                  { name: "Target", score: 95, warn: false },
                  { name: "Noon", score: 94, warn: false },
                  { name: "Carrefour", score: 92, warn: true },
                  { name: "Lazada", score: 96, warn: false },
                  { name: "JD.com", score: 93, warn: false },
                  { name: "Jumia", score: 91, warn: true },
                  { name: "Lulu", score: 98, warn: false },
                ].map(p => (
                  <div key={p.name} className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${p.warn ? "bg-amber-400" : "bg-emerald-400"}`} />
                    <span className="text-xs text-gray-700 flex-1">{p.name}</span>
                    <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${p.warn ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${p.score}%` }} />
                    </div>
                    <span className={`text-xs font-bold w-8 text-right ${p.warn ? "text-amber-600" : "text-emerald-600"}`}>{p.score}%</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100">
                <p className="text-sm font-semibold text-gray-800">Validation Criteria Details (15 criteria)</p>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr className="text-gray-400 text-[11px]">
                    {["Criteria", "Category", "Target", "Actual", "Status"].map(h => (
                      <th key={h} className="text-left px-4 py-2.5 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {[
                    { criteria: "Background Color",    cat: "Background",  target: "#FFFFFF",   actual: "#FFFFFF",   pass: true  },
                    { criteria: "Vertical Alignment",  cat: "Composition", target: "Center",    actual: "Center",    pass: true  },
                    { criteria: "Padding Top",         cat: "Sizing",      target: "10%",       actual: "10%",       pass: true  },
                    { criteria: "Padding Bottom",      cat: "Sizing",      target: "5%",        actual: "5%",        pass: true  },
                    { criteria: "Horizontal Center",   cat: "Composition", target: "±2%",       actual: "0.8%",      pass: true  },
                    { criteria: "Label Legibility",    cat: "Text",        target: "> 12pt",    actual: "14pt",      pass: true  },
                    { criteria: "Reflection Artifacts",cat: "Quality",     target: "None",      actual: "Removed",   pass: true  },
                    { criteria: "Image Sharpness",     cat: "Quality",     target: "> 85%",     actual: "91%",       pass: true  },
                    { criteria: "Color Accuracy",      cat: "Color",       target: "ΔE < 3",    actual: "ΔE 1.2",    pass: true  },
                    { criteria: "Aspect Ratio",        cat: "Sizing",      target: "1:1.2",     actual: "1:1.2",     pass: true  },
                    { criteria: "File Size",           cat: "Output",      target: "< 3 MB",    actual: "2.1 MB",    pass: true  },
                    { criteria: "Resolution",          cat: "Output",      target: "≥ 1000px",  actual: "1000×1200", pass: true  },
                    { criteria: "Drop Shadow",         cat: "Styling",     target: "Optional",  actual: "None",      pass: false },
                    { criteria: "Colorspace",          cat: "Color",       target: "sRGB",      actual: "sRGB",      pass: true  },
                    { criteria: "Transparency",        cat: "Background",  target: "Removed",   actual: "Removed",   pass: true  },
                  ].map((r, i) => (
                    <tr key={i} className={!r.pass ? "bg-amber-50/40" : ""}>
                      <td className="px-4 py-2 text-gray-700 font-medium">{r.criteria}</td>
                      <td className="px-4 py-2 text-gray-400">{r.cat}</td>
                      <td className="px-4 py-2 text-gray-500">{r.target}</td>
                      <td className="px-4 py-2 text-gray-700">{r.actual}</td>
                      <td className="px-4 py-2">
                        {r.pass ? <Check size={13} className="text-emerald-500" /> : <AlertTriangle size={13} className="text-amber-500" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </main>
        )}

        {/* S3 Browser tab */}
        {tab === "s3" && (
          <>
            <main className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <HardDrive size={14} className="text-gray-400" />
                  <select className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 text-gray-700 bg-white focus:outline-none">
                    <option>pixel-assets-prod</option>
                    <option>pixel-assets-staging</option>
                  </select>
                </div>
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <span className="hover:text-[#DC2626] cursor-pointer font-medium">pixel-assets-prod</span>
                  <ChevronRight size={10} />
                  <span className="hover:text-[#DC2626] cursor-pointer">raw-images</span>
                  <ChevronRight size={10} />
                  <span className="text-gray-900 font-semibold">SKU-0042</span>
                </div>
                <div className="flex-1" />
                <button className="flex items-center gap-1.5 text-xs border border-gray-200 rounded-lg px-3 py-1.5 text-gray-600 hover:bg-gray-50">
                  <RefreshCw size={12} /> Refresh
                </button>
                <button className="flex items-center gap-1.5 text-xs bg-[#DC2626] text-white rounded-lg px-3 py-1.5 hover:bg-red-700">
                  Upload Files
                </button>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr className="text-gray-400 text-[11px] font-medium">
                      <th className="text-left px-3 py-2.5 w-6"></th>
                      <th className="text-left px-2 py-2.5">Name</th>
                      <th className="text-left px-2 py-2.5 w-20">Size</th>
                      <th className="text-left px-2 py-2.5 w-28">Last Modified</th>
                      <th className="text-left px-2 py-2.5 w-36">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {S3_ROWS.map((row, i) => (
                      <tr
                        key={i}
                        onClick={() => { if (!row.isFolder) setSelectedFile(row.name); }}
                        className={`cursor-pointer hover:bg-gray-50 transition-colors ${!row.isFolder && selectedFile === row.name ? "bg-red-50" : ""}`}
                      >
                        <td className="px-3 py-2.5">
                          {row.isFolder ? <Folder size={13} className="text-amber-500" /> : <File size={13} className="text-blue-400" />}
                        </td>
                        <td className="py-2.5 font-medium text-gray-700" style={{ paddingLeft: `${8 + row.indent * 16}px` }}>
                          {row.name}
                          {row.isFinal && <span className="ml-2 text-[9px] bg-emerald-100 text-emerald-700 px-1 py-0.5 rounded font-bold">FINAL</span>}
                        </td>
                        <td className="px-2 py-2.5 text-gray-500">{row.isFolder ? row.count : row.size}</td>
                        <td className="px-2 py-2.5 text-gray-400">{row.modified}</td>
                        <td className="px-2 py-2.5">
                          {!row.isFolder && (
                            <div className="flex gap-1.5 items-center">
                              <button className="text-gray-400 hover:text-[#DC2626] p-0.5 rounded" title="Download"><Download size={12} /></button>
                              {!row.isFinal && <button className="text-[10px] text-gray-500 hover:text-emerald-600 border border-gray-200 px-1.5 py-0.5 rounded hover:border-emerald-400">Set Final</button>}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: "Total Objects", value: "85" },
                  { label: "Total Size",    value: "24.3 GB" },
                  { label: "Final Versions",value: "12" },
                  { label: "Last Sync",     value: "12m ago" },
                ].map(stat => (
                  <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-3 text-center shadow-sm">
                    <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>
            </main>
            <aside className="w-60 border-l border-gray-200 flex-shrink-0 overflow-y-auto p-4 space-y-4">
              {selectedFile ? (
                <>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Selected File</p>
                    <img src="https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=200&h=160&fit=crop" alt="preview" className="w-full h-32 object-cover rounded-xl mb-2" />
                    <p className="text-xs font-semibold text-gray-900 break-all leading-tight">{selectedFile}</p>
                    {selectedFile.includes("final") && <span className="inline-block mt-1 text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">FINAL</span>}
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      { label: "Size",       value: "2.1 MB" },
                      { label: "Format",     value: "PNG" },
                      { label: "Dimensions", value: "1000 × 1200" },
                      { label: "Colorspace", value: "sRGB" },
                      { label: "Modified",   value: "Jan 15 10:45" },
                      { label: "Storage",    value: "Standard" },
                    ].map(m => (
                      <div key={m.label} className="flex justify-between">
                        <span className="text-gray-500">{m.label}</span>
                        <span className="font-medium text-gray-800">{m.value}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-gray-500 mb-1.5">S3 Path</p>
                    <p className="text-[11px] text-gray-600 break-all font-mono bg-gray-50 p-2 rounded-lg leading-relaxed">pixel-assets-prod/raw-images/SKU-0042/{selectedFile}</p>
                  </div>
                  <div className="space-y-2">
                    <button className="w-full py-2 bg-[#DC2626] text-white text-xs font-semibold rounded-lg hover:bg-red-700 flex items-center justify-center gap-1.5">
                      <Download size={12} /> Download
                    </button>
                    <button className="w-full py-2 border border-emerald-300 text-emerald-700 text-xs font-semibold rounded-lg hover:bg-emerald-50 flex items-center justify-center gap-1.5">
                      <Check size={12} /> Set as Final
                    </button>
                    <button className="w-full py-2 border border-gray-200 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-50">
                      Copy S3 URL
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-gray-400 text-center pt-8">Select a file to view details</p>
              )}
            </aside>
          </>
        )}
      </div>

      {/* Status bar */}
      <div className="border-t border-gray-200 bg-gray-50 px-6 py-1.5 flex items-center justify-between text-[11px] text-gray-500 flex-shrink-0">
        <div className="flex gap-4">
          <span>All changes saved</span>
          <span>V1.4.2-stable</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Processing Engine: GPU-Ready</span>
        </div>
      </div>
    </div>
  );
}
