import { useState } from "react";
import { Pause, History, Plus, TrendingUp, X, Send } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { AGENT_LOG } from "../data";

type CustomPrompt = { text: string; score: number; addedAt: string };

const RL_DATA = [
  { t: "Jan", gemini: 93, claude: 90 },
  { t: "Feb", gemini: 94, claude: 91 },
  { t: "Mar", gemini: 95, claude: 92 },
  { t: "Apr", gemini: 96, claude: 92 },
  { t: "May", gemini: 97, claude: 93 },
  { t: "Jun", gemini: 97.8, claude: 93.5 },
];

const PLATFORM_RL = [
  { name: "Amazon", score: 98, delta: "+2.1%" },
  { name: "Flipkart", score: 96, delta: "+1.8%" },
  { name: "Instagram", score: 97, delta: "+3.2%" },
  { name: "Walmart", score: 93, delta: "+0.9%" },
];

const PROMPTS = [
  { text: "Resize product body to 72% frame height using SAM-2 boundary. Preserve background...", score: 94.3 },
  { text: "If background is non-white, apply clean white background replacement preserving silhouette...", score: 91.2 },
  { text: "Validate label text contrast ratio ≥4.5:1 across all platforms. Apply enhancement...", score: 89.7 },
];

export default function OrchestratorAgent() {
  const [paused, setPaused] = useState(false);
  const [customPrompts, setCustomPrompts] = useState<CustomPrompt[]>([]);
  const [showAddPrompt, setShowAddPrompt] = useState(false);
  const [newPromptText, setNewPromptText] = useState("");

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left: Context + History */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col flex-shrink-0 overflow-y-auto">
        <div className="px-4 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">Current Job Context</h3>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <img src="https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=48&h=48&fit=crop" alt="sku" className="w-12 h-12 rounded-lg object-cover" />
            <div>
              <p className="text-xs font-semibold text-gray-900">Sunlight Dish 500ml</p>
              <p className="text-[11px] text-gray-500">SKU-0042</p>
            </div>
          </div>
          <div className="space-y-1.5 text-xs text-gray-600">
            <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-gray-400" />16 Platforms selected</div>
            <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-gray-400" />100 Validation criteria</div>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Historical Performance</p>
            <table className="w-full text-[11px]">
              <thead><tr className="text-gray-400"><th className="text-left pb-1">Model</th><th className="text-right pb-1">Rate</th><th className="text-right pb-1">Jobs</th></tr></thead>
              <tbody className="divide-y divide-gray-50">
                {[["Gemini 1.5", "97.2%", "143", true], ["Claude 3.5", "94.8%", "89", false], ["GPT-4o", "93.1%", "67", false], ["SAM-3", "99.1%", "87", true], ["SAM-2", "98.5%", "201", false]].map(([m, r, j, best]) => (
                  <tr key={m as string}>
                    <td className="py-1 text-gray-700">{m as string} {best ? <span className="text-[9px] text-emerald-600 font-bold">BEST</span> : ""}</td>
                    <td className="py-1 text-right font-semibold text-emerald-600">{r as string}</td>
                    <td className="py-1 text-right text-gray-500">{j as string}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <p className="text-[10px] font-bold text-emerald-700 uppercase mb-1.5">Recommended</p>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-gray-600">LLM:</span><span className="font-semibold">Gemini 1.5 Pro</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Segmentation:</span><span className="font-semibold">SAM-3</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Avg Pass Rate:</span><span className="font-bold text-emerald-700">97.8%</span></div>
            </div>
          </div>
        </div>
      </aside>

      {/* Center: Decision Log + Prompts */}
      <main className="flex-1 bg-gray-50 overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Agent Decision Log</h2>
            <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Running — Processing Job #2847
            </p>
          </div>
          <div className="flex gap-2">
            <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-200 bg-white rounded-lg text-gray-600 hover:bg-gray-50">
              <History size={12} /> View Full History
            </button>
            <button onClick={() => setPaused((p: boolean) => !p)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-200 bg-white rounded-lg text-gray-600 hover:bg-gray-50">
              <Pause size={12} /> {paused ? "Resume" : "Pause"} Agent
            </button>
          </div>
        </div>

        {/* Log entries */}
        <div className="space-y-3">
          {AGENT_LOG.map((entry, i) => (
            <div key={i} className={`bg-white rounded-2xl border p-4 shadow-sm ${entry.type === "active" ? "border-blue-300 ring-1 ring-blue-100" : "border-gray-200"}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-2 h-2 rounded-full ${entry.type === "active" ? "bg-blue-500 animate-pulse" : "bg-gray-300"}`} />
                <span className="text-[11px] text-gray-400 font-mono">[{entry.time}]</span>
                <span className={`text-xs font-bold ${entry.type === "active" ? "text-blue-600" : "text-gray-700"}`}>● {entry.step}</span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed pl-5">{entry.detail}</p>
            </div>
          ))}
        </div>

        {/* Auto-Generated + Custom Prompts */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900">Auto-Generated Prompts</h3>
            <button
              onClick={() => setShowAddPrompt((v: boolean) => !v)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs border border-gray-200 bg-white rounded-lg text-gray-600 hover:bg-gray-50"
            >
              <Plus size={11} /> Add Custom Prompt
            </button>
          </div>

          {/* Inline add-prompt form */}
          {showAddPrompt && (
            <div className="mb-4 bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
              <p className="text-xs font-semibold text-blue-700">New Custom Prompt</p>
              <textarea
                value={newPromptText}
                onChange={e => setNewPromptText(e.target.value)}
                placeholder="Describe the correction instruction (e.g. 'Apply warm colour grading to match brand palette...')"
                className="w-full h-20 text-xs border border-blue-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400 resize-none text-gray-700 bg-white"
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => { setShowAddPrompt(false); setNewPromptText(""); }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs border border-gray-200 bg-white rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  <X size={11} /> Cancel
                </button>
                <button
                  disabled={!newPromptText.trim()}
                  onClick={() => {
                    if (!newPromptText.trim()) return;
                    setCustomPrompts((prev: CustomPrompt[]) => [
                      ...prev,
                      { text: newPromptText.trim(), score: 0, addedAt: new Date().toLocaleTimeString() },
                    ]);
                    setNewPromptText("");
                    setShowAddPrompt(false);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  <Send size={11} /> Add Prompt
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            {PROMPTS.map((p, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 p-3 shadow-sm">
                <p className="text-xs text-gray-700 leading-relaxed line-clamp-3">{p.text}</p>
                <div className="mt-2 flex items-center justify-between">
                  <div className="w-full h-1 bg-gray-100 rounded-full mr-2">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${p.score}%` }} />
                  </div>
                  <span className="text-[11px] font-bold text-emerald-700 whitespace-nowrap">{p.score}%</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Suggested by agent based on top-performing prompts from 143 similar jobs</p>
              </div>
            ))}
            {customPrompts.map((p: CustomPrompt, i: number) => (
              <div key={`custom-${i}`} className="bg-white rounded-xl border-2 border-blue-200 p-3 shadow-sm relative">
                <span className="absolute top-2 right-2 text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">CUSTOM</span>
                <button
                  onClick={() => setCustomPrompts((prev: CustomPrompt[]) => prev.filter((_: CustomPrompt, idx: number) => idx !== i))}
                  className="absolute top-2 right-14 p-0.5 hover:bg-gray-100 rounded text-gray-400"
                >
                  <X size={10} />
                </button>
                <p className="text-xs text-gray-700 leading-relaxed line-clamp-3 pr-16">{p.text}</p>
                <p className="text-[10px] text-gray-400 mt-2">Added at {p.addedAt}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Right: RL Metrics */}
      <aside className="w-64 bg-white border-l border-gray-200 flex-shrink-0 overflow-y-auto p-4 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Reinforcement Learning Metrics</h3>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={RL_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="t" tick={{ fontSize: 10, fill: "#9CA3AF" }} />
              <YAxis domain={[88, 100]} tick={{ fontSize: 10, fill: "#9CA3AF" }} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
              <Line type="monotone" dataKey="gemini" stroke="#4285F4" strokeWidth={2} dot={false} name="Gemini 1.5 Pro" />
              <Line type="monotone" dataKey="claude" stroke="#FF6B35" strokeWidth={2} dot={false} name="Claude" strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
          <p className="text-[10px] text-gray-400 text-center mt-1">Pass rate improvement over time for this SKU category</p>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2">RL Performance by Platform</p>
          <div className="space-y-2">
            {PLATFORM_RL.map(p => (
              <div key={p.name} className="flex items-center justify-between text-xs">
                <span className="text-gray-700">{p.name}</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900">{p.score}%</span>
                  <span className="text-emerald-600 font-semibold flex items-center gap-0.5"><TrendingUp size={10} />{p.delta}</span>
                </div>
              </div>
            ))}
            <button className="text-[11px] text-[#DC2626] font-medium hover:underline">+11 more collapsed</button>
          </div>
        </div>

        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-xs font-semibold text-gray-700 mb-2">Agent Memory Summary</p>
          <div className="space-y-1 text-xs text-gray-600">
            <div className="flex justify-between"><span>Total historical jobs:</span><span className="font-semibold">14,823</span></div>
            <div className="flex justify-between"><span>SKUs in memory:</span><span className="font-semibold">247</span></div>
            <div className="flex justify-between"><span>Learnings:</span><span className="font-semibold">3,952 records</span></div>
            <div className="flex justify-between"><span>Prompt library:</span><span className="font-semibold">1,284 high-perf</span></div>
          </div>
          <p className="text-[10px] text-gray-400 mt-2">Last reinforcement update: 2 min ago</p>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2">Agent Recommendations</p>
          <div className="space-y-2">
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-2.5 text-[11px] text-gray-700">
              ↑ Switch to Gemini 2.0 Flash for 16% speed gain on this SKU with no accuracy loss
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-lg p-2.5 text-[11px] text-gray-700">
              ▲ Walmart criteria updated 3 days ago — re-run historical validation
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
