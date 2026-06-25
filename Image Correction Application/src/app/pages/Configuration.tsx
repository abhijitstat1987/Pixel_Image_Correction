import { useState } from "react";
import {
  Database, Cloud, Settings, Bell, FileText, Shield, Cpu, Sliders,
  Check, RefreshCw, Plus, Play, Upload, Trash2, AlertTriangle,
  Save, ExternalLink, HardDrive, Key,
} from "lucide-react";
import { LLM_PROVIDERS, DB_CONNECTIONS, PLATFORMS } from "../data";
import { useApiData } from "../hooks";
import { getFoundryModels } from "../api";
import DataSourceBadge from "../components/DataSourceBadge";

const PROVIDER_COLORS: Record<string, string> = {
  "gpt-4o": "#10B981", "gpt-4o-mini": "#34D399", "llama-3.3-70b": "#0EA5E9",
  "mistral-large": "#F97316", "florence-2": "#8B5CF6", "sam2": "#EC4899", "sam3": "#7C3AED",
  "gemini-1.5-pro": "#4285F4", "claude-sonnet": "#FF6B35", huggingface: "#FFD21E",
};

const SEGMENTATION_MODELS = [
  { id: "sam3", name: "SAM-3", provider: "Meta / HuggingFace", version: "sam2-hiera-large", status: "Connected", color: "#7C3AED", desc: "SAM-3 via HuggingFace Inference API (facebook/sam2-hiera-large) — automatic mask generation, high-precision product boundaries. Active: no Azure deployment needed.", endpoint: "https://api-inference.huggingface.co/models/facebook/sam2-hiera-large" },
  { id: "sam2", name: "SAM-2", provider: "Meta", version: "sam2-hiera-large", status: "Connected", color: "#DC2626", desc: "Segment Anything Model v2 — battle-tested segmentation engine", endpoint: "https://sam2-endpoint.inference.ml.azure.com/score" },
  { id: "florence2", name: "Florence-2", provider: "Microsoft", version: "Florence-2-large", status: "Connected", color: "#8B5CF6", desc: "Vision foundation model — object detection and labelling", endpoint: "https://florence2-endpoint.inference.ml.azure.com/score" },
  { id: "pixel-sam", name: "Pixel-SAM v1.4", provider: "Custom", version: "v1.4-finetuned", status: "Connected", color: "#6366F1", desc: "Fine-tuned SAM variant optimised for Unilever product categories", endpoint: "https://pixel-sam.inference.ml.azure.com/score" },
  { id: "grounding-dino", name: "Grounding DINO", provider: "IDEA Research", version: "groundingdino-l", status: "Not Configured", color: "#9CA3AF", desc: "Open-vocabulary object detection with text prompts", endpoint: "" },
];

const FILE_SOURCES = [
  { id: 1, name: "Global Criteria Master", type: "Excel (.xlsx)", path: "criteria/global_master_v2.3.xlsx", lastSync: "2 hours ago", rows: "4,280 rows", status: "Active" },
  { id: 2, name: "Platform Rules CSV", type: "CSV", path: "criteria/platform_rules_export.csv", lastSync: "1 day ago", rows: "1,840 rows", status: "Active" },
  { id: 3, name: "Brand Guidelines JSON", type: "JSON", path: "guidelines/unilever_brand_v7.json", lastSync: "3 days ago", rows: "230 entries", status: "Stale" },
];

const CLOUD_SOURCES = [
  { id: "s3", name: "Amazon S3", icon: "S3", color: "#FF9900", bucket: "unilever-pixel-images-prod", region: "ap-south-1", status: "Connected" },
  { id: "azure", name: "Azure Blob Storage", icon: "AZ", color: "#0078D4", bucket: "pixelprodstorxxxx / raw-images", region: "East US 2", status: "Connected" },
  { id: "gcs", name: "Google Cloud Storage", icon: "GCS", color: "#4285F4", bucket: "unilever-pixel-backup", region: "asia-south1", status: "Not Configured" },
];

const PLATFORM_APIS = PLATFORMS.map((p, i) => ({
  ...p,
  apiKey: i < 5 ? "••••••••••••••••" : "",
  status: i < 5 ? "Connected" : "Not Configured",
  scope: i < 3 ? "Read + Write" : i < 5 ? "Read Only" : "—",
}));

const RULE_SETS = [
  { id: 1, name: "Unilever Global Standard v2.3", criteria: 100, platforms: 16, lastUpdated: "2h ago", active: true },
  { id: 2, name: "Amazon Hardlines Rules", criteria: 42, platforms: 1, lastUpdated: "1 day ago", active: true },
  { id: 3, name: "Flipkart Beauty Category", criteria: 38, platforms: 1, lastUpdated: "3 days ago", active: true },
  { id: 4, name: "India eComm Standard", criteria: 65, platforms: 6, lastUpdated: "1 week ago", active: false },
];

const AUDIT_LOG = [
  { time: "2026-06-21 20:14", user: "John D.", action: "Approved", resource: "JOB-2847 · SKU-0042", type: "review" },
  { time: "2026-06-21 20:08", user: "AI Agent", action: "Correction Applied", resource: "SKU-0042 — background fix", type: "ai" },
  { time: "2026-06-21 19:55", user: "Sarah K.", action: "Uploaded Criteria", resource: "global_master_v2.3.xlsx", type: "upload" },
  { time: "2026-06-21 19:30", user: "John D.", action: "Config Changed", resource: "Primary LLM → Gemini 1.5 Pro", type: "config" },
  { time: "2026-06-21 18:12", user: "AI Agent", action: "Batch Job Started", resource: "BATCH-0291 · 18 images", type: "batch" },
  { time: "2026-06-21 17:44", user: "Admin", action: "Platform API Updated", resource: "Amazon Seller API key rotated", type: "config" },
  { time: "2026-06-21 16:30", user: "AI Agent", action: "Correction Applied", resource: "SKU-0043 — resize 312→349px", type: "ai" },
  { time: "2026-06-21 15:00", user: "Sarah K.", action: "Rejected", resource: "JOB-2840 · SKU-0021", type: "review" },
];

type ConfigTab = "llm" | "segmentation" | "defaults" | "database" | "file-sources" | "cloud-storage" | "local-storage" | "platform-apis" | "validation-rules" | "pipeline-defaults" | "notifications" | "audit";

const SIDEBAR = [
  { group: "AI MODELS", items: [{ id: "llm", icon: Cpu, label: "LLM Providers" }, { id: "segmentation", icon: Sliders, label: "Segmentation Models" }, { id: "defaults", icon: Settings, label: "Model Defaults" }] },
  { group: "DATA SOURCES", items: [{ id: "database", icon: Database, label: "Database Connections" }, { id: "file-sources", icon: FileText, label: "File Sources" }] },
  { group: "STORAGE", items: [{ id: "cloud-storage", icon: Cloud, label: "Cloud Storage" }, { id: "local-storage", icon: HardDrive, label: "Local Storage" }] },
  { group: "PLATFORMS", items: [{ id: "platform-apis", icon: Key, label: "Platform APIs" }, { id: "validation-rules", icon: Shield, label: "Validation Rule Sets" }] },
  { group: "GENERAL", items: [{ id: "pipeline-defaults", icon: Settings, label: "Pipeline Defaults" }, { id: "notifications", icon: Bell, label: "Notifications" }, { id: "audit", icon: FileText, label: "Audit & Logs" }] },
];

export default function Configuration() {
  const [activeTab, setActiveTab] = useState<ConfigTab>("llm");
  const [primaryLLM, setPrimaryLLM] = useState("gemini");
  const [primarySeg, setPrimarySeg] = useState("sam3");
  const [notifToggles, setNotifToggles] = useState({ email: true, slack: false, webhook: true, onApprove: true, onReject: true, onError: true, dailyDigest: false });
  const [pipelineDefaults, setPipelineDefaults] = useState({ concurrent: 4, timeout: 120, retries: 3, humanReview: true, autoExport: false, outputFormat: "PNG", quality: 95 });
  const [localPaths, setLocalPaths] = useState({ input: "C:/Pixel/input", output: "C:/Pixel/output", temp: "C:/Pixel/temp", archive: "C:/Pixel/archive" });

  const { data: providers, source } = useApiData<typeof LLM_PROVIDERS, any>(
    getFoundryModels,
    LLM_PROVIDERS,
    (raw) => (raw?.models?.length ? raw.models
      .filter((m: any) => !["sam3", "sam2", "florence-2"].includes(m.id))
      .map((m: any) => ({
        id: m.id, name: m.name, model: m.deployment ?? m.name,
        color: PROVIDER_COLORS[m.id] ?? "#6366F1",
        capabilities: m.capabilities ?? [], usedFor: m.used_for ?? [],
        isPrimary: m.id === "gpt-4o", status: m.configured ? "Connected" : "Not Configured",
        temp: 0.7, tokens: 4096,
      })) : LLM_PROVIDERS),
  );

  return (
    <div className="flex h-full overflow-hidden">
      {/* Breadcrumb */}
      <div className="absolute top-0 left-0 right-0 bg-white border-b border-gray-100 px-6 py-2 text-xs text-gray-500 z-10">
        Settings &gt; {SIDEBAR.flatMap(g => g.items).find(i => i.id === activeTab)?.label ?? activeTab}
        <span className="ml-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500 text-white rounded-full text-[11px] font-semibold">
          Gemini 1.5 Pro ●
        </span>
      </div>

      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-gray-200 flex-shrink-0 overflow-y-auto pt-8">
        <div className="p-4">
          <p className="text-sm font-semibold text-gray-900 mb-4">Settings</p>
          {SIDEBAR.map(({ group, items }) => (
            <div key={group} className="mb-4">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{group}</p>
              <div className="space-y-0.5">
                {items.map(({ id, icon: Icon, label }) => (
                  <button key={id} onClick={() => setActiveTab(id as ConfigTab)} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${activeTab === id ? "bg-[#DC2626] text-white font-semibold" : "text-gray-700 hover:bg-gray-50"}`}>
                    <Icon size={14} className={activeTab === id ? "text-white" : "text-gray-500"} />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-gray-50 pt-8">

        {/* ── LLM Providers ── */}
        {activeTab === "llm" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-gray-900">LLM Providers</h2>
                  <DataSourceBadge source={source} />
                </div>
                <p className="text-sm text-gray-500 mt-0.5">Managed via Azure AI Foundry — models, API credentials & deployments</p>
              </div>
              <div className="flex gap-2">
                <button className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-sm text-gray-700 rounded-lg bg-white hover:bg-gray-50"><RefreshCw size={13} /> Test All</button>
                <button className="flex items-center gap-1.5 px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Plus size={13} /> Add Provider</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {providers.map((p) => (
                <div key={p.id} className={`bg-white rounded-2xl border-2 p-5 shadow-sm ${p.isPrimary ? "border-blue-400" : "border-gray-200"}`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold" style={{ background: p.color }}>{p.name[0]}</div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{p.name}</p>
                        <span className={`text-[11px] font-semibold ${p.status === "Connected" ? "text-emerald-600" : "text-gray-400"}`}>{p.status}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.isPrimary && <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-700 rounded font-bold">PRIMARY</span>}
                      <button className="p-1.5 hover:bg-gray-100 rounded"><Settings size={13} className="text-gray-400" /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <p className="text-[11px] text-gray-500 mb-1">Model</p>
                      <select className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 focus:outline-none"><option>{p.model}</option></select>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500 mb-1">API Key</p>
                      <input type="password" defaultValue="••••••••••••••••••••••••" className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-400 focus:outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-gray-500">Temperature</span>
                        <span className="font-semibold text-gray-700">{p.temp}</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full">
                        <div className="h-full rounded-full" style={{ width: `${p.temp * 100}%`, background: p.color }} />
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500 mb-1">Max Tokens</p>
                      <p className="text-xs font-semibold text-gray-800">{p.tokens.toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="mb-3">
                    <p className="text-[11px] text-gray-500 mb-1.5">Capabilities</p>
                    <div className="flex flex-wrap gap-1.5">{p.capabilities.map((c: string) => <span key={c} className="text-[11px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded font-medium">{c}</span>)}</div>
                  </div>
                  <div className="mb-3">
                    <p className="text-[11px] text-gray-500 mb-1.5">Used for</p>
                    <div className="flex flex-wrap gap-1.5">{p.usedFor.map((u: string) => <span key={u} className="text-[11px] px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-medium">{u}</span>)}</div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-600">Set as Primary</span>
                      <button onClick={() => setPrimaryLLM(p.id)} className={`w-10 h-5 rounded-full transition-colors flex items-center ${primaryLLM === p.id ? "bg-blue-500 justify-end" : "bg-gray-200 justify-start"}`}>
                        <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                      </button>
                    </div>
                    <button className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg ${p.status === "Connected" ? "text-emerald-600 bg-emerald-50 border border-emerald-200" : "text-gray-500 bg-gray-50 border border-gray-200"}`}>
                      {p.status === "Connected" ? <><Check size={11} /> Test Connection</> : <><Play size={11} /> Connect</>}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Segmentation Models ── */}
        {activeTab === "segmentation" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Segmentation Models</h2>
                <p className="text-sm text-gray-500 mt-0.5">Configure vision & segmentation models used for product element detection</p>
              </div>
              <div className="flex gap-2">
                <button className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-sm text-gray-700 rounded-lg bg-white hover:bg-gray-50"><RefreshCw size={13} /> Test All</button>
                <button className="flex items-center gap-1.5 px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Plus size={13} /> Add Model</button>
              </div>
            </div>
            <div className="space-y-4">
              {SEGMENTATION_MODELS.map(m => (
                <div key={m.id} className={`bg-white rounded-2xl border-2 p-5 shadow-sm ${primarySeg === m.id ? "border-[#DC2626]" : "border-gray-200"}`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm" style={{ background: m.color }}>{m.name[0]}</div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{m.name}</p>
                          {primarySeg === m.id && <span className="text-[10px] px-2 py-0.5 bg-red-100 text-[#DC2626] rounded font-bold">PRIMARY</span>}
                        </div>
                        <p className="text-[11px] text-gray-500">{m.provider} · {m.version}</p>
                      </div>
                    </div>
                    <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${m.status === "Connected" ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{m.status}</span>
                  </div>
                  <p className="text-xs text-gray-600 mb-4">{m.desc}</p>
                  <div className="mb-4">
                    <p className="text-[11px] text-gray-500 mb-1">Inference Endpoint</p>
                    <div className="flex gap-2">
                      <input defaultValue={m.endpoint} placeholder="https://endpoint.inference.ml.azure.com/score" className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400 text-gray-700" />
                      <button className="px-3 py-2 border border-gray-200 text-xs text-gray-600 rounded-lg hover:bg-gray-50 flex items-center gap-1"><ExternalLink size={11} /></button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-600">Set as Primary</span>
                      <button onClick={() => setPrimarySeg(m.id)} className={`w-10 h-5 rounded-full transition-colors flex items-center ${primarySeg === m.id ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}>
                        <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Test Connection</button>
                      <button className="px-3 py-1.5 text-xs bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">Save</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Model Defaults ── */}
        {activeTab === "defaults" && (
          <div className="p-6 max-w-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Model Defaults</h2>
            <p className="text-sm text-gray-500 mb-6">Global default settings applied to all jobs unless overridden per-job</p>
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Default LLM Model</label>
                  <select className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none text-gray-700">
                    <option>Gemini 1.5 Pro (Recommended)</option>
                    <option>Claude 3.5 Sonnet</option>
                    <option>GPT-4o</option>
                    <option>Auto-Select (RL-based)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Fallback LLM Model</label>
                  <select className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none text-gray-700">
                    <option>Claude 3.5 Sonnet</option>
                    <option>GPT-4o</option>
                    <option>Gemini 1.5 Flash</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Default Segmentation Model</label>
                  <select className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none text-gray-700">
                    <option>SAM-3 (Primary)</option>
                    <option>SAM-2</option>
                    <option>Pixel-SAM v1.4</option>
                    <option>Florence-2</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Default Output Format</label>
                  <select className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none text-gray-700">
                    <option>PNG (Lossless)</option>
                    <option>JPEG (Web optimised)</option>
                    <option>WEBP</option>
                    <option>TIFF</option>
                  </select>
                </div>
              </div>
              {[
                { label: "Default Temperature", key: "temp", value: "0.7", hint: "Controls creativity — lower = more deterministic" },
                { label: "Max Tokens per Request", key: "tokens", value: "4096", hint: "Maximum tokens for LLM responses" },
                { label: "Max Retries on Failure", key: "retries", value: "3", hint: "Number of retry attempts before marking job failed" },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">{f.label}</label>
                  <input defaultValue={f.value} className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" />
                  <p className="text-[11px] text-gray-400 mt-1">{f.hint}</p>
                </div>
              ))}
              {[
                { label: "Auto-select best model using RL history", key: "autoRl", on: true },
                { label: "Fall back to secondary model on timeout", key: "fallback", on: true },
                { label: "Log all LLM prompts to audit trail", key: "logPrompts", on: false },
              ].map(t => (
                <div key={t.key} className="flex items-center justify-between py-2 border-t border-gray-100">
                  <span className="text-sm text-gray-700">{t.label}</span>
                  <button className={`w-10 h-5 rounded-full flex items-center transition-colors ${t.on ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}>
                    <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                  </button>
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <button className="flex items-center gap-2 px-5 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Save size={13} /> Save Defaults</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Database Connections ── */}
        {activeTab === "database" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Database Connections</h2>
                <p className="text-sm text-gray-500 mt-0.5">Connect to internal databases to pull SKU data, validation criteria, and platform rules</p>
              </div>
              <div className="flex gap-2">
                <button className="px-3 py-2 border border-gray-200 text-sm text-gray-700 rounded-lg bg-white hover:bg-gray-50">Test All</button>
                <button className="px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700">Add Connection</button>
              </div>
            </div>
            <div className="space-y-4">
              {DB_CONNECTIONS.map((db) => (
                <div key={db.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center bg-gray-50"><Database size={16} className="text-gray-500" /></div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{db.name}</p>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${db.status === "Connected" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{db.status}</span>
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5">{db.type}</p>
                      </div>
                    </div>
                    <button className="p-1.5 hover:bg-gray-100 rounded"><Settings size={13} className="text-gray-400" /></button>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-xs mb-3">
                    <div><p className="text-gray-400 uppercase text-[10px] font-semibold mb-1">Connection</p><p className="text-gray-700 truncate">{db.host}</p></div>
                    <div><p className="text-gray-400 uppercase text-[10px] font-semibold mb-1">Sync Status</p><p className="text-gray-700">{db.syncStatus}</p></div>
                    <div><p className="text-gray-400 uppercase text-[10px] font-semibold mb-1">Tables Available</p><p className="text-gray-700 truncate">{db.tables}</p></div>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-gray-500">User: <span className="font-semibold text-gray-700">{db.user}</span></p>
                    <div className="flex gap-2">
                      <button className="px-3 py-1.5 text-xs border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50">Test</button>
                      <button className="px-3 py-1.5 text-xs bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">Sync Now</button>
                      <button className="px-3 py-1.5 text-xs border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50">Edit</button>
                    </div>
                  </div>
                </div>
              ))}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-gray-900 mb-4">Add New Connection</h3>
                <div className="grid grid-cols-2 gap-4 mb-3">
                  <div><label className="text-[11px] text-gray-500 font-medium">Connection Name</label><input placeholder="e.g. Master SKU Database" className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" /></div>
                  <div><label className="text-[11px] text-gray-500 font-medium">Database Type</label><select className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none text-gray-700"><option>PostgreSQL</option><option>MySQL</option><option>MongoDB</option><option>DynamoDB</option></select></div>
                </div>
                <div className="grid grid-cols-3 gap-4 mb-3">
                  <div className="col-span-2"><label className="text-[11px] text-gray-500 font-medium">Host</label><input placeholder="db.company.com" className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                  <div><label className="text-[11px] text-gray-500 font-medium">Port</label><input placeholder="5432" className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                </div>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div><label className="text-[11px] text-gray-500 font-medium">Username</label><input placeholder="app_user" className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                  <div><label className="text-[11px] text-gray-500 font-medium">Password</label><input type="password" placeholder="••••••••••••" className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                </div>
                <div className="flex gap-3 justify-end">
                  <button className="px-4 py-2 text-sm border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50">Test Connection</button>
                  <button className="px-4 py-2 text-sm bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">Save Connection</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── File Sources ── */}
        {activeTab === "file-sources" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">File Sources</h2>
                <p className="text-sm text-gray-500 mt-0.5">Upload and manage Excel, CSV, and JSON files used as criteria or SKU data sources</p>
              </div>
              <button className="flex items-center gap-1.5 px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Upload size={13} /> Upload File</button>
            </div>
            <div className="space-y-3 mb-6">
              {FILE_SOURCES.map(f => (
                <div key={f.id} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
                    <FileText size={18} className="text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-sm font-semibold text-gray-900">{f.name}</p>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${f.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{f.status}</span>
                    </div>
                    <p className="text-[11px] text-gray-500">{f.type} · {f.path}</p>
                    <p className="text-[11px] text-gray-400">{f.rows} · Last sync: {f.lastSync}</p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Preview</button>
                    <button className="px-3 py-1.5 text-xs bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">Sync</button>
                    <button className="p-1.5 hover:bg-gray-100 rounded text-gray-400"><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl border-2 border-dashed border-gray-300 p-10 text-center hover:border-gray-400 hover:bg-gray-50 transition-all cursor-pointer">
              <Upload size={28} className="mx-auto mb-3 text-gray-400" />
              <p className="text-sm font-medium text-gray-700 mb-1">Drop a file here or click to upload</p>
              <p className="text-xs text-gray-400">Excel (.xlsx), CSV, JSON — up to 50MB</p>
            </div>
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-blue-700 mb-2">Column Mapping</p>
              <p className="text-xs text-gray-600 mb-3">When importing a CSV or Excel file, map your columns to Pixel fields:</p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                {[["criteria_name", "name"], ["category", "category"], ["weight", "weight"], ["platform", "platform_id"], ["rule_value", "value"]].map(([from, to]) => (
                  <div key={from} className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="text-gray-500 font-mono">{from}</span>
                    <span className="text-blue-400 mx-1">→</span>
                    <span className="text-blue-700 font-semibold">{to}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Cloud Storage ── */}
        {activeTab === "cloud-storage" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Cloud Storage</h2>
                <p className="text-sm text-gray-500 mt-0.5">Configure S3, Azure Blob, and GCS connections for image input and output</p>
              </div>
              <button className="flex items-center gap-1.5 px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Plus size={13} /> Add Storage</button>
            </div>
            <div className="space-y-4">
              {CLOUD_SOURCES.map(cs => (
                <div key={cs.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold" style={{ background: cs.color }}>{cs.icon}</div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{cs.name}</p>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${cs.status === "Connected" ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{cs.status}</span>
                        </div>
                        <p className="text-[11px] text-gray-500">{cs.bucket} · {cs.region}</p>
                      </div>
                    </div>
                    <button className="p-1.5 hover:bg-gray-100 rounded"><Settings size={13} className="text-gray-400" /></button>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div><label className="text-[11px] text-gray-500 font-medium">Bucket / Container</label><input defaultValue={cs.bucket} className="mt-1 w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                    <div><label className="text-[11px] text-gray-500 font-medium">Region</label><input defaultValue={cs.region} className="mt-1 w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                    <div><label className="text-[11px] text-gray-500 font-medium">Access Key / Client ID</label><input type="password" defaultValue="••••••••••••••••" className="mt-1 w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                    <div><label className="text-[11px] text-gray-500 font-medium">Secret / Credential</label><input type="password" defaultValue="••••••••••••••••••••••••" className="mt-1 w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button className="px-3 py-1.5 text-xs border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50">Test Connection</button>
                    <button className="px-3 py-1.5 text-xs bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">Save</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Local Storage ── */}
        {activeTab === "local-storage" && (
          <div className="p-6 max-w-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Local Storage Paths</h2>
            <p className="text-sm text-gray-500 mb-6">Configure local filesystem directories used by the Pixel processing engine</p>
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
              {[
                { key: "input", label: "Input Directory", desc: "Where raw images are read from", icon: "📥" },
                { key: "output", label: "Output Directory", desc: "Where corrected images are saved", icon: "📤" },
                { key: "temp", label: "Temp / Working Directory", desc: "Scratch space for intermediate processing files", icon: "⚙️" },
                { key: "archive", label: "Archive Directory", desc: "Long-term storage for completed jobs", icon: "🗄" },
              ].map(({ key, label, desc, icon }) => (
                <div key={key}>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">{icon} {label}</label>
                  <p className="text-[11px] text-gray-400 mb-2">{desc}</p>
                  <div className="flex gap-2">
                    <input
                      value={localPaths[key as keyof typeof localPaths]}
                      onChange={e => setLocalPaths(p => ({ ...p, [key]: e.target.value }))}
                      className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400 font-mono"
                    />
                    <button className="px-3 py-2 border border-gray-200 text-xs text-gray-600 rounded-lg hover:bg-gray-50">Browse</button>
                  </div>
                </div>
              ))}
              <div className="border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-gray-700">Auto-clean temp files after job completion</span>
                  <button className="w-10 h-5 rounded-full bg-[#DC2626] flex items-center justify-end"><span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" /></button>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">Archive completed jobs automatically</span>
                  <button className="w-10 h-5 rounded-full bg-gray-200 flex items-center justify-start"><span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" /></button>
                </div>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button className="px-4 py-2 text-sm border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50">Reset to Defaults</button>
                <button className="flex items-center gap-2 px-5 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Save size={13} /> Save Paths</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Platform APIs ── */}
        {activeTab === "platform-apis" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Platform APIs</h2>
                <p className="text-sm text-gray-500 mt-0.5">API credentials for direct platform integrations — used for export and validation rule sync</p>
              </div>
              <button className="flex items-center gap-1.5 px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><RefreshCw size={13} /> Test All</button>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Platform</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Status</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">API Key</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Scope</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {PLATFORM_APIS.map(p => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
                          <span className="font-medium text-gray-800">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${p.status === "Connected" ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{p.status}</span>
                      </td>
                      <td className="px-5 py-3">
                        {p.apiKey ? (
                          <input type="password" defaultValue={p.apiKey} className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none w-48 font-mono text-gray-400" />
                        ) : (
                          <span className="text-xs text-gray-400 italic">Not configured</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-gray-600">{p.scope}</td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          {p.apiKey ? (
                            <button className="px-2.5 py-1 text-xs border border-gray-200 rounded text-gray-600 hover:bg-gray-50">Test</button>
                          ) : (
                            <button className="px-2.5 py-1 text-xs bg-[#DC2626] text-white font-semibold rounded hover:bg-red-700">Connect</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Validation Rule Sets ── */}
        {activeTab === "validation-rules" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Validation Rule Sets</h2>
                <p className="text-sm text-gray-500 mt-0.5">Manage pre-configured criteria packages that can be applied to jobs</p>
              </div>
              <div className="flex gap-2">
                <button className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-sm text-gray-700 rounded-lg bg-white hover:bg-gray-50"><Upload size={13} /> Import</button>
                <button className="flex items-center gap-1.5 px-3 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Plus size={13} /> New Rule Set</button>
              </div>
            </div>
            <div className="space-y-3">
              {RULE_SETS.map(rs => (
                <div key={rs.id} className={`bg-white rounded-2xl border-2 p-5 shadow-sm ${rs.active ? "border-gray-200" : "border-gray-100 opacity-70"}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-gray-900">{rs.name}</p>
                        {rs.active ? (
                          <span className="text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded font-bold">ACTIVE</span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-500 rounded font-bold">INACTIVE</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{rs.criteria} criteria · {rs.platforms} platform{rs.platforms > 1 ? "s" : ""} · Updated {rs.lastUpdated}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Edit</button>
                      <button className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Export</button>
                      <button className="p-1.5 hover:bg-gray-100 rounded text-gray-400"><Trash2 size={13} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3">
              <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-amber-700 mb-1">Rule Set Versioning</p>
                <p className="text-xs text-gray-600">All changes to rule sets are versioned. Existing jobs in the queue will use the version they were created with. Changes only apply to new jobs.</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Pipeline Defaults ── */}
        {activeTab === "pipeline-defaults" && (
          <div className="p-6 max-w-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Pipeline Defaults</h2>
            <p className="text-sm text-gray-500 mb-6">Default processing parameters applied to all jobs unless overridden</p>
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Concurrent Jobs</label>
                  <input type="number" value={pipelineDefaults.concurrent} onChange={e => setPipelineDefaults(p => ({ ...p, concurrent: +e.target.value }))} min={1} max={16} className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" />
                  <p className="text-[11px] text-gray-400 mt-1">Max parallel jobs (1–16)</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Job Timeout (seconds)</label>
                  <input type="number" value={pipelineDefaults.timeout} onChange={e => setPipelineDefaults(p => ({ ...p, timeout: +e.target.value }))} className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Max Retries</label>
                  <input type="number" value={pipelineDefaults.retries} onChange={e => setPipelineDefaults(p => ({ ...p, retries: +e.target.value }))} min={0} max={10} className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Output Image Quality</label>
                  <div className="flex items-center gap-3">
                    <input type="range" min={60} max={100} value={pipelineDefaults.quality} onChange={e => setPipelineDefaults(p => ({ ...p, quality: +e.target.value }))} className="flex-1" />
                    <span className="text-sm font-semibold text-gray-700 w-10">{pipelineDefaults.quality}%</span>
                  </div>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Default Output Format</label>
                <div className="flex gap-2">
                  {["PNG", "JPEG", "WEBP", "TIFF"].map(fmt => (
                    <button key={fmt} onClick={() => setPipelineDefaults(p => ({ ...p, outputFormat: fmt }))} className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${pipelineDefaults.outputFormat === fmt ? "bg-[#DC2626] text-white border-[#DC2626]" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>{fmt}</button>
                  ))}
                </div>
              </div>
              {[
                { label: "Require human review before export", key: "humanReview" },
                { label: "Auto-export to platforms on approval", key: "autoExport" },
              ].map(t => (
                <div key={t.key} className="flex items-center justify-between py-2 border-t border-gray-100">
                  <span className="text-sm text-gray-700">{t.label}</span>
                  <button
                    onClick={() => setPipelineDefaults(p => ({ ...p, [t.key]: !p[t.key as keyof typeof p] }))}
                    className={`w-10 h-5 rounded-full flex items-center transition-colors ${pipelineDefaults[t.key as keyof typeof pipelineDefaults] ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}
                  >
                    <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                  </button>
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <button className="flex items-center gap-2 px-5 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Save size={13} /> Save Pipeline Defaults</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Notifications ── */}
        {activeTab === "notifications" && (
          <div className="p-6 max-w-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Notifications</h2>
            <p className="text-sm text-gray-500 mb-6">Configure how and when you receive alerts about jobs, reviews, and system events</p>

            {/* Channels */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm mb-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Notification Channels</h3>
              {[
                { key: "email", label: "Email", desc: "Send notifications to admin@unilever.com", icon: "✉️" },
                { key: "slack", label: "Slack", desc: "Post to #pixel-alerts channel", icon: "💬" },
                { key: "webhook", label: "Webhook", desc: "POST to custom HTTP endpoint", icon: "🔗" },
              ].map(ch => (
                <div key={ch.key} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="text-lg">{ch.icon}</span>
                    <div>
                      <p className="text-sm font-medium text-gray-800">{ch.label}</p>
                      <p className="text-[11px] text-gray-400">{ch.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button className="text-xs text-[#DC2626] font-medium hover:underline">Configure</button>
                    <button
                      onClick={() => setNotifToggles(p => ({ ...p, [ch.key]: !p[ch.key as keyof typeof p] }))}
                      className={`w-10 h-5 rounded-full flex items-center transition-colors ${notifToggles[ch.key as keyof typeof notifToggles] ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}
                    >
                      <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Slack config */}
            {notifToggles.slack && (
              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm mb-4">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Slack Configuration</h3>
                <div className="space-y-3">
                  <div><label className="text-[11px] text-gray-500 font-medium">Webhook URL</label><input placeholder="https://hooks.slack.com/services/..." className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                  <div><label className="text-[11px] text-gray-500 font-medium">Channel</label><input defaultValue="#pixel-alerts" className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none" /></div>
                </div>
              </div>
            )}

            {/* Events */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Notify on Events</h3>
              {[
                { key: "onApprove", label: "Job Approved", desc: "Human reviewer approves a job" },
                { key: "onReject", label: "Job Rejected", desc: "Job rejected or sent back for changes" },
                { key: "onError", label: "Processing Error", desc: "A job fails due to an error" },
                { key: "dailyDigest", label: "Daily Digest", desc: "Summary of all activity sent each morning at 8:00am" },
              ].map(ev => (
                <div key={ev.key} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{ev.label}</p>
                    <p className="text-[11px] text-gray-400">{ev.desc}</p>
                  </div>
                  <button
                    onClick={() => setNotifToggles(p => ({ ...p, [ev.key]: !p[ev.key as keyof typeof p] }))}
                    className={`w-10 h-5 rounded-full flex items-center transition-colors ${notifToggles[ev.key as keyof typeof notifToggles] ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}
                  >
                    <span className="w-4 h-4 bg-white rounded-full shadow mx-0.5" />
                  </button>
                </div>
              ))}
              <div className="flex justify-end mt-4">
                <button className="flex items-center gap-2 px-5 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700"><Save size={13} /> Save</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Audit & Logs ── */}
        {activeTab === "audit" && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Audit & Logs</h2>
                <p className="text-sm text-gray-500 mt-0.5">Complete trail of all actions, corrections, and configuration changes</p>
              </div>
              <div className="flex gap-2">
                <button className="px-3 py-2 border border-gray-200 text-sm text-gray-700 rounded-lg bg-white hover:bg-gray-50">Export CSV</button>
                <button className="px-3 py-2 border border-gray-200 text-sm text-gray-700 rounded-lg bg-white hover:bg-gray-50">Export PDF</button>
              </div>
            </div>

            {/* Filters */}
            <div className="flex gap-2 mb-4">
              {["All", "review", "ai", "upload", "config", "batch"].map(f => (
                <button key={f} className={`px-3 py-1.5 text-xs font-medium rounded-lg border capitalize transition-colors ${f === "All" ? "bg-[#DC2626] text-white border-[#DC2626]" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}>{f}</button>
              ))}
              <input placeholder="Search logs..." className="ml-auto text-xs border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none w-48" />
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Timestamp</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">User</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Action</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Resource</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {AUDIT_LOG.map((entry, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-xs font-mono text-gray-500">{entry.time}</td>
                      <td className="px-5 py-3 text-xs font-semibold text-gray-800">{entry.user}</td>
                      <td className="px-5 py-3 text-xs text-gray-700">{entry.action}</td>
                      <td className="px-5 py-3 text-xs text-gray-600">{entry.resource}</td>
                      <td className="px-5 py-3">
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded capitalize ${
                          entry.type === "review" ? "bg-blue-100 text-blue-700"
                          : entry.type === "ai" ? "bg-purple-100 text-purple-700"
                          : entry.type === "upload" ? "bg-amber-100 text-amber-700"
                          : entry.type === "config" ? "bg-gray-100 text-gray-700"
                          : "bg-emerald-100 text-emerald-700"
                        }`}>{entry.type}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>Showing 8 of 4,283 entries</span>
                <div className="flex gap-2">
                  <button className="px-3 py-1 border border-gray-200 rounded hover:bg-gray-50">← Prev</button>
                  <button className="px-3 py-1 border border-gray-200 rounded hover:bg-gray-50">Next →</button>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
