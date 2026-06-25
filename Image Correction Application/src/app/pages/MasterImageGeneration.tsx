import { useState } from "react";
import { Wand2, Check, ArrowUpRight, AlertCircle } from "lucide-react";
import { generateMasterImage } from "../api";

interface Variant {
  id: number;
  model: string;
  score: number;
  image_url: string;
  platform_scores: { name: string; score: number }[];
  style_tag: string;
  source: string;
}

interface GenerationResult {
  variants: Variant[];
  overall_best_score: number;
  recommended_variant_id: number;
  ai_recommendation: string;
  generation_model: string;
}

const DEFAULT_PLATFORM_SCORES = [
  { name: "Amazon", score: 98 },
  { name: "Flipkart", score: 97 },
  { name: "Instagram", score: 96 },
  { name: "D2C Website", score: 95 },
];

export default function MasterImageGeneration() {
  const [prompt, setPrompt] = useState(
    "A Sunlight dish wash bottle 500ml on a clean white background, professional product photography, soft studio lighting from the left, slight reflection on surface, sharp focus on label",
  );
  const [style, setStyle] = useState("Product Photo");
  const [model, setModel] = useState("DALL-E 3");
  const [selectedId, setSelectedId] = useState<number>(1);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [tab, setTab] = useState<"prompt" | "guidelines" | "references">("prompt");

  const selectedVariant: Variant | null = (result?.variants ?? []).find((v: Variant) => v.id === selectedId) ?? null;
  const displayScore = selectedVariant?.score ?? result?.overall_best_score ?? 97;
  const displayPlatformScores = selectedVariant?.platform_scores ?? DEFAULT_PLATFORM_SCORES;
  const recommendation = result?.ai_recommendation ?? "Generate images to see AI recommendations.";

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const data = await generateMasterImage({
        prompt,
        style,
        model,
        sku_name: "Sunlight Dish 500ml",
        num_variants: 4,
      });
      setResult(data);
      setSelectedId(data.recommended_variant_id ?? 1);
    } catch (err: any) {
      setError(err?.message ?? "Generation failed. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const variants = result?.variants ?? [];

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left inputs */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col flex-shrink-0 overflow-y-auto">
        <div className="px-4 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Generation Inputs</h2>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          {(["Prompt", "Guidelines", "References"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t.toLowerCase() as any)}
              className={`flex-1 text-xs py-2 font-medium border-b-2 transition-colors ${
                tab === t.toLowerCase()
                  ? "text-[#DC2626] border-[#DC2626]"
                  : "text-gray-400 border-transparent"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 p-4 space-y-4 overflow-y-auto">
          {tab === "prompt" && (
            <>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full h-36 text-xs text-gray-700 border border-gray-200 rounded-xl p-3 resize-none focus:outline-none focus:ring-2 focus:ring-blue-300 leading-relaxed"
              />

              <div>
                <p className="text-[11px] text-gray-500 mb-2 font-medium">Style</p>
                <div className="flex flex-wrap gap-1.5">
                  {["Product Photo", "Lifestyle", "Ad Creative", "Flat Lay"].map((s) => (
                    <button
                      key={s}
                      onClick={() => setStyle(s)}
                      className={`text-[11px] px-2.5 py-1 rounded-full font-medium border transition-colors ${
                        style === s
                          ? "bg-gray-900 text-white border-gray-900"
                          : "border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] text-gray-500 mb-1 font-medium">Generation Model</p>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 text-gray-700 focus:outline-none"
                >
                  <option>DALL-E 3</option>
                  <option>Gemini Imagen</option>
                  <option>Stable Diffusion XL</option>
                </select>
              </div>

              <div>
                <p className="text-[11px] text-gray-500 mb-1 font-medium">Targeting</p>
                <div className="space-y-1.5">
                  {["SKU-0042 — Sunlight 500ml", "16 Platforms"].map((t) => (
                    <div
                      key={t}
                      className="text-xs border border-gray-200 rounded-lg px-3 py-2 text-gray-700 flex items-center justify-between"
                    >
                      <span>{t}</span>
                      <span className="text-gray-400">▾</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "guidelines" && (
            <div className="text-xs text-gray-500 space-y-2">
              <p className="font-medium text-gray-700">Brand Guidelines</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>White background required for retail</li>
                <li>Product must fill 65-80% of frame</li>
                <li>Studio lighting, no harsh shadows</li>
                <li>Label must be clearly readable</li>
              </ul>
            </div>
          )}

          {tab === "references" && (
            <div className="text-xs text-gray-500">
              <p className="font-medium text-gray-700 mb-2">Reference Images</p>
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                    <img
                      src={`https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=100&h=100&fit=crop&v=${i}`}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
                <div className="aspect-square border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center text-gray-400 cursor-pointer hover:bg-gray-50">
                  <span className="text-2xl">+</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100">
          <button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
            className="w-full py-3 bg-[#DC2626] text-white font-semibold rounded-xl hover:bg-red-700 disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {generating ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Wand2 size={15} /> Generate Image
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Center: Generated output */}
      <main className="flex-1 bg-gray-50 overflow-y-auto p-5">
        <h3 className="text-base font-semibold text-gray-900 mb-4">Generated Output</h3>

        {error && (
          <div className="mb-4 flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {variants.length === 0 && !generating && (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400 text-sm gap-2">
            <Wand2 size={32} className="text-gray-300" />
            <p>Enter a prompt and click Generate Image to create variants.</p>
          </div>
        )}

        {generating && variants.length === 0 && (
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-sm border-2 border-transparent">
                <div className="w-full h-64 bg-gray-100 animate-pulse" />
                <div className="flex items-center justify-between px-3 py-2">
                  <div className="h-3 bg-gray-200 rounded w-20 animate-pulse" />
                  <div className="h-3 bg-gray-200 rounded w-10 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        )}

        {variants.length > 0 && (
          <div className="grid grid-cols-2 gap-4">
            {variants.map((v: Variant) => (
              <div
                key={v.id}
                onClick={() => setSelectedId(v.id)}
                className={`bg-white rounded-2xl overflow-hidden shadow-sm cursor-pointer border-2 transition-all ${
                  selectedId === v.id
                    ? "border-[#DC2626]"
                    : "border-transparent hover:border-gray-200"
                }`}
              >
                <img
                  src={v.image_url}
                  alt={`Variant ${v.id}`}
                  className="w-full h-64 object-cover"
                  onError={(e) => {
                    const t = e.currentTarget;
                    t.onerror = null;
                    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="256"><rect width="400" height="256" fill="#F3F4F6"/><text x="200" y="120" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="#9CA3AF">Variant ${v.id}</text><text x="200" y="145" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#D1D5DB">Image unavailable</text></svg>`;
                    t.src = "data:image/svg+xml;base64," + btoa(svg);
                  }}
                />
                <div className="flex items-center justify-between px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-gray-400">v{v.id}</span>
                    <span className="text-xs font-medium text-gray-700">{v.model}</span>
                    {result?.recommended_variant_id === v.id && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-700 rounded-full px-1.5 py-0.5 font-medium">
                        Best
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold ${v.score >= 96 ? "text-emerald-600" : "text-amber-600"}`}
                  >
                    {v.score.toFixed(0)}/100
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Right: Validation & Export */}
      <aside className="w-60 bg-white border-l border-gray-200 flex-shrink-0 p-5 space-y-5 overflow-y-auto">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Validation &amp; Export</h3>
          <div className="relative w-24 h-24 mx-auto mb-3">
            <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
              <circle cx="40" cy="40" r="32" fill="none" stroke="#F3F4F6" strokeWidth="8" />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke={displayScore >= 90 ? "#10B981" : displayScore >= 75 ? "#F59E0B" : "#EF4444"}
                strokeWidth="8"
                strokeDasharray={`${(displayScore / 100) * 201} ${201 - (displayScore / 100) * 201}`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-2xl font-bold text-gray-900">{displayScore.toFixed(0)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {displayPlatformScores.map((p: { name: string; score: number }) => (
            <div key={p.name} className="flex items-center justify-between text-xs">
              <span className="text-gray-700">{p.name}</span>
              <div className="flex items-center gap-1">
                <span className={`font-bold ${p.score >= 90 ? "text-emerald-600" : "text-amber-600"}`}>
                  {p.score}
                </span>
                {p.score >= 90 ? (
                  <Check size={11} className="text-emerald-500" />
                ) : (
                  <AlertCircle size={11} className="text-amber-500" />
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <button className="w-full py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 disabled:opacity-50"
            disabled={variants.length === 0}>
            Set as Master Image
          </button>
          <button className="w-full py-2.5 bg-[#DC2626] text-white text-sm font-semibold rounded-xl hover:bg-red-700 disabled:opacity-50"
            disabled={variants.length === 0}>
            Export to Platforms
          </button>
          <button className="w-full py-2 border border-gray-200 text-sm text-gray-700 font-medium rounded-xl hover:bg-gray-50 disabled:opacity-50"
            disabled={variants.length === 0}>
            Send for Human Review
          </button>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-[11px] text-gray-700 flex gap-2">
          <ArrowUpRight size={12} className="text-blue-500 mt-0.5 flex-shrink-0" />
          <span>{recommendation}</span>
        </div>
      </aside>
    </div>
  );
}
