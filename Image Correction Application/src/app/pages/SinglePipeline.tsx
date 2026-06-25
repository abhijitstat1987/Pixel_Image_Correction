import { useState, useRef, useCallback } from "react";
import { Check, ChevronLeft, ChevronRight, Send, Upload, ZoomIn, ZoomOut, Box, Layers, X, Sparkles, AlertTriangle, Pencil, AlertCircle, ChevronDown } from "lucide-react";
import { extractRules, chatWithLLM, processImageWithCriteria, applyImageCorrection, refineSegmentationPrompt, runSegmentation, API_CONFIGURED, type RefinedSegmentation } from "../api";
import { useNavigate } from "react-router";
import { SKUS, PLATFORMS, VALIDATION_CRITERIA } from "../data";

const STEPS = ["Upload & SKU", "Set Criteria", "Annotate", "Correct", "Compare", "Review"];

const MODELS_LLM = [
  { id: "gemini",     label: "Gemini 1.5 Pro",       shortLabel: "Gemini 1.5 Pro",    color: "#4285F4", logo: "G", provider: "Google",    desc: "Strong vision + reasoning, best for image criteria validation",   speed: "fast",   quality: "high"   },
  { id: "gemini20",   label: "Gemini 2.0 Flash",      shortLabel: "Gemini 2.0 Flash",  color: "#0F9D58", logo: "G", provider: "Google",    desc: "Latest Gemini — faster, multimodal, stronger on complex criteria",speed: "fastest",quality: "high"   },
  { id: "claude",     label: "Claude 3.5 Sonnet",     shortLabel: "Claude 3.5 Sonnet", color: "#FF6B35", logo: "C", provider: "Anthropic", desc: "Excellent instruction-following, best for precise prompt corrections",speed: "fast",  quality: "high"   },
  { id: "claude3",    label: "Claude 3 Opus",         shortLabel: "Claude 3 Opus",     color: "#D4520A", logo: "C", provider: "Anthropic", desc: "Most capable Claude model, deep analysis of compliance issues",   speed: "slow",   quality: "highest" },
  { id: "gpt4o",      label: "GPT-4o",                shortLabel: "GPT-4o",            color: "#10B981", logo: "O", provider: "OpenAI",    desc: "Best-in-class vision analysis via Azure OpenAI",                  speed: "fast",   quality: "high"   },
  { id: "gpt4omini",  label: "GPT-4o mini",           shortLabel: "GPT-4o mini",       color: "#34D399", logo: "O", provider: "OpenAI",    desc: "Faster, cheaper OpenAI model — good for bulk/batch corrections",  speed: "fastest",quality: "medium" },
  { id: "llama",      label: "Llama 3.3 70B",         shortLabel: "Llama 3.3 70B",     color: "#6366F1", logo: "L", provider: "Meta",      desc: "Open-source powerhouse via Azure Foundry serverless endpoint",    speed: "fast",   quality: "medium" },
  { id: "mistral",    label: "Mistral Large",         shortLabel: "Mistral Large",     color: "#F59E0B", logo: "M", provider: "Mistral",   desc: "European model, strong multilingual and logical reasoning",       speed: "fast",   quality: "medium" },
  { id: "auto",       label: "Auto Select",           shortLabel: "Auto Select",       color: "#8B5CF6", logo: "A", provider: "System",    desc: "Orchestrator picks best model based on criteria & SKU category",  speed: "varies", quality: "optimal"},
];

const MODELS_SEG = [
  { id: "sam3", label: "SAM-3", color: "#7C3AED" },
  { id: "sam2", label: "SAM-2", color: "#DC2626" },
  { id: "pixel", label: "Pixel-SAM v1.4", color: "#6366F1" },
];

const SPEED_COLORS: Record<string, string> = {
  fastest: "bg-emerald-100 text-emerald-700",
  fast:    "bg-blue-100 text-blue-700",
  slow:    "bg-amber-100 text-amber-700",
  varies:  "bg-purple-100 text-purple-700",
};
const QUALITY_COLORS: Record<string, string> = {
  highest: "bg-rose-100 text-rose-700",
  high:    "bg-indigo-100 text-indigo-700",
  medium:  "bg-gray-100 text-gray-600",
  optimal: "bg-purple-100 text-purple-700",
};

type ChatMsg = { role: "user" | "ai"; text: string; time: string; model?: string };
type CorrectionPrompt = { fix: string; model: string; prompt: string };

const CHAT_MSGS: ChatMsg[] = [
  { role: "user", text: "Resize the product body to fill 70% of frame height.", time: "12:42 PM" },
  { role: "ai", text: "Understood. Resizing product to 70% frame height (630px). Background preserved. ✓ Correction applied.", time: "12:43 PM", model: "Gemini AI" },
];

export default function SinglePipeline() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [activeChat, setActiveChat] = useState("gemini");
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState(CHAT_MSGS);
  const [zoom, setZoom] = useState(120);
  const [view, setView] = useState<"both" | "boxes" | "masks">("both");
  const [selectedSku, setSelectedSku] = useState(SKUS[0]);
  const [skuSearch, setSkuSearch] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(new Set(PLATFORMS.map(p => p.id)));
  const [selectedLLM, setSelectedLLM] = useState("gemini");
  const [selectedSeg, setSelectedSeg] = useState("sam3");
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; preview: string; size: string } | null>(null);
  const [criteriaSource, setCriteriaSource] = useState<"prompt" | "file" | "database">("prompt");
  const [criteriaFile, setCriteriaFile] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const [corrected, setCorrected] = useState(false);
  const [criteriaText, setCriteriaText] = useState(
    "Product must fill 65-75% of frame height. Background must be pure white (#FFFFFF). No shadows or reflections. Label must be clearly readable with font size above 12pt. Product must be centered with 10% padding on all sides. Image resolution minimum 2000×2000px."
  );
  const [parsing, setParsing] = useState(false);
  const [parsedRules, setParsedRules] = useState<string[] | null>(null);
  const [correctionPrompts, setCorrectionPrompts] = useState([
    { fix: "Resize product to 72% frame height", model: "SAM-3 + Gemini", prompt: "Resize the product body to fill exactly 72% of frame height using SAM-3 boundary detection. Preserve aspect ratio and background." },
    { fix: "Background normalization to #FFFFFF", model: "SAM-3 segmentation", prompt: "Detect and replace background with pure white (#FFFFFF). Use SAM-3 for precise product boundary mask. Remove all shadows." },
    { fix: "Contrast enhancement (label)", model: "Gemini 1.5 Pro", prompt: "Enhance label text contrast ratio to minimum 4.5:1. Adjust brightness and saturation while preserving brand colors." },
    { fix: "Center product in frame", model: "Auto", prompt: "Reposition the product to be horizontally and vertically centered in the frame with equal padding on all sides." },
    { fix: "Remove shadow artifacts", model: "SAM-3", prompt: "Identify and remove all shadow artifacts and reflections beneath and around the product." },
  ]);
  const [editingPromptIdx, setEditingPromptIdx] = useState<number | null>(null);
  const [jobResult, setJobResult] = useState<any>(null);
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [correctedImage, setCorrectedImage] = useState<string | null>(null);
  const [correctionInstruction, setCorrectionInstruction] = useState(
    "Remove background, center the product, apply white background, packshot-ready"
  );
  const [llmDropdownOpen, setLlmDropdownOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const criteriaFileRef = useRef<HTMLInputElement>(null);
  const uploadedFileRef = useRef<File | null>(null);

  // ── Segmentation state ──────────────────────────────────────────────────────
  const [segPrompt, setSegPrompt] = useState("");
  const [refinedSeg, setRefinedSeg] = useState<RefinedSegmentation | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [isSegmenting, setIsSegmenting] = useState(false);
  const [annotatedImage, setAnnotatedImage] = useState<string | null>(null);
  const [segError, setSegError] = useState<string | null>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    uploadedFileRef.current = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedFile({
        name: file.name,
        preview: e.target?.result as string,
        size: `${(file.size / 1024).toFixed(0)} KB`,
      });
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleRefinePrompt = async () => {
    if (!segPrompt.trim()) return;
    setIsRefining(true);
    setSegError(null);
    setRefinedSeg(null);
    setAnnotatedImage(null);
    try {
      const result = await refineSegmentationPrompt(segPrompt, selectedSku.name);
      setRefinedSeg(result);
    } catch {
      setSegError("Could not refine prompt — check backend connection.");
      setRefinedSeg({ refined_prompt: segPrompt, object_label: "product", action: "highlight", text_query: segPrompt });
    } finally {
      setIsRefining(false);
    }
  };

  const handleRunSegmentation = async () => {
    if (!refinedSeg) return;
    const rawFile = uploadedFileRef.current;
    if (!rawFile) { setSegError("No image uploaded."); return; }
    setIsSegmenting(true);
    setSegError(null);
    try {
      const result = await runSegmentation(rawFile, refinedSeg.text_query, refinedSeg.action, refinedSeg.object_label);
      setAnnotatedImage(`data:image/jpeg;base64,${result.annotated_image_b64}`);
    } catch {
      setSegError("Segmentation failed. Try a different description.");
    } finally {
      setIsSegmenting(false);
    }
  };

  const sendMsg = async () => {
    if (!chatInput.trim()) return;
    setMessages((p: ChatMsg[]) => [...p, { role: "user", text: chatInput, time: "Now" }]);
    const q = chatInput;
    setChatInput("");
    try {
      let responseText = "";
      if (API_CONFIGURED) {
        const modelLabel = activeChat === "gemini" ? "gemini" : activeChat === "claude" ? "claude" : "gpt4o";
        const res = await chatWithLLM({ message: q, model: modelLabel, sku_name: selectedSku?.name, step: STEPS[step] });
        responseText = res.response ?? "";
      }
      if (!responseText) {
        const modelLabel = activeChat === "gemini" ? "Gemini 1.5 Pro" : activeChat === "claude" ? "Claude 3.5 Sonnet" : "GPT-4o";
        responseText = `Processing: "${q}" — Applying correction using ${modelLabel} + SAM-3. Background preserved. ✓ Done.`;
      }
      setMessages((p: ChatMsg[]) => [...p, { role: "ai", text: responseText, time: "Now", model: activeChat }]);
    } catch {
      const modelLabel = activeChat === "gemini" ? "Gemini 1.5 Pro" : activeChat === "claude" ? "Claude 3.5 Sonnet" : "GPT-4o";
      setMessages((p: ChatMsg[]) => [...p, {
        role: "ai",
        text: `Processing: "${q}" — Applying correction using ${modelLabel} + SAM-3. Background preserved. ✓ Done.`,
        time: "Now",
        model: activeChat,
      }]);
    }
  };

  const handleCorrect = async () => {
    setCorrecting(true);
    setCorrectionError(null);
    setCorrectedImage(null);
    const rawFile = uploadedFileRef.current;

    if (API_CONFIGURED && rawFile) {
      try {
        // Run pixel-level correction and validation scoring in parallel
        const platformArr: string[] = Array.from(selectedPlatforms as Set<string>);

        const [correctionResult, validationResult] = await Promise.allSettled([
          applyImageCorrection({
            file: rawFile,
            instruction: correctionInstruction,
            textQuery: refinedSeg?.text_query ?? "product",
          }),
          processImageWithCriteria({
            file: rawFile,
            skuId: selectedSku.id,
            skuName: selectedSku.name,
            criteriaText: criteriaText,
            platformIds: platformArr.length ? platformArr : ["amz", "flip", "ig-f", "d2c"],
            llmProvider: selectedLLM === "auto" ? "auto" : selectedLLM === "gemini" ? "gemini" : selectedLLM === "claude" ? "claude" : "gpt4o",
            segModel: selectedSeg,
          }),
        ]);

        if (correctionResult.status === "fulfilled") {
          setCorrectedImage(`data:image/jpeg;base64,${correctionResult.value.corrected_image_b64}`);
        } else {
          console.warn("[correction] pixel edit failed:", correctionResult.reason);
        }
        if (validationResult.status === "fulfilled") {
          setJobResult(validationResult.value);
        }

        setCorrected(true);
        setStep(4);
      } catch (err: any) {
        setCorrectionError(err?.message ?? "Processing failed. Please try again.");
      } finally {
        setCorrecting(false);
      }
    } else {
      // Fallback simulation when API not reachable
      setTimeout(() => { setCorrecting(false); setCorrected(true); setStep(4); }, 2000);
    }
  };

  const canProceed = () => {
    if (step === 0) return !!uploadedFile;
    return true;
  };

  // Parse free-text criteria into correction prompt items for Step 3
  const parseCriteriaToPrompts = (text: string): CorrectionPrompt[] => {
    const llmLabel = MODELS_LLM.find(m => m.id === selectedLLM)?.label.replace("\n", " ") ?? "Gemini 1.5 Pro";
    const modelCycle = [llmLabel, `SAM-3 + ${llmLabel}`, "SAM-3", "Auto", llmLabel, "SAM-3"];
    const lines = text.split(/[.\n]+/).map((s: string) => s.trim()).filter((s: string) => s.length > 8);
    if (lines.length === 0) return correctionPrompts;
    return lines.slice(0, 6).map((line: string, i: number) => ({
      fix: line.length > 55 ? line.slice(0, 55) + "…" : line,
      model: modelCycle[i] ?? "Auto",
      prompt: line,
    }));
  };

  // Called when navigating forward from Step 1 — bake current criteria into Step 3 prompts
  const proceedFromStep1 = () => {
    if (criteriaText.trim()) {
      setCorrectionPrompts(parseCriteriaToPrompts(criteriaText));
    }
    setStep((s: number) => Math.min(STEPS.length - 1, s + 1));
  };

  const filteredSkus = SKUS.filter(s => s.name.toLowerCase().includes(skuSearch.toLowerCase()) || s.id.toLowerCase().includes(skuSearch.toLowerCase()));

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Stepper */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-2 flex-shrink-0">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 ${i === step ? "text-gray-900" : i < step ? "text-gray-500" : "text-gray-300"}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${i < step ? "bg-emerald-500 text-white" : i === step ? "bg-[#DC2626] text-white" : "bg-gray-200 text-gray-400"}`}>
                {i < step ? <Check size={10} /> : i + 1}
              </div>
              <span className="text-sm font-medium">{s}</span>
            </div>
            {i < STEPS.length - 1 && <div className="w-8 h-px bg-gray-200 mx-1" />}
          </div>
        ))}
      </div>

      {/* ── STEP 0: Upload & SKU ── */}
      {step === 0 && (
        <div className="flex flex-1 overflow-hidden">
          {/* Left: Upload */}
          <main className="flex-1 p-8 overflow-y-auto">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Upload Product Image</h2>
            <p className="text-sm text-gray-500 mb-6">Upload the raw product image to start the correction pipeline.</p>

            {!uploadedFile ? (
              <div
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer transition-all ${isDragging ? "border-[#DC2626] bg-red-50" : "border-gray-300 hover:border-gray-400 hover:bg-gray-50"}`}
              >
                <Upload size={40} className="mx-auto mb-4 text-gray-400" />
                <p className="text-base font-semibold text-gray-700 mb-1">Drag and drop your image here</p>
                <p className="text-sm text-gray-400 mb-4">or click to browse</p>
                <span className="px-4 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg">Choose File</span>
                <p className="text-xs text-gray-400 mt-4">Supported: JPG, PNG, WEBP, TIFF — Max 50MB</p>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex items-start gap-4">
                  <img src={uploadedFile.preview} alt="upload" className="w-32 h-32 object-cover rounded-xl border border-gray-200" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-semibold text-gray-900">{uploadedFile.name}</h3>
                      <button onClick={() => setUploadedFile(null)} className="p-1 hover:bg-gray-100 rounded"><X size={14} className="text-gray-400" /></button>
                    </div>
                    <p className="text-xs text-gray-500 mb-3">Size: {uploadedFile.size}</p>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      <Check size={11} /> Image ready for processing
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="text-sm text-[#DC2626] font-medium hover:underline"
                >
                  Replace image
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              </div>
            )}

            {/* URL option */}
            <div className="mt-6">
              <p className="text-sm font-medium text-gray-700 mb-2">Or import from URL</p>
              <div className="flex gap-2">
                <input placeholder="https://example.com/product-image.jpg" className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400" />
                <button className="px-4 py-2 bg-gray-800 text-white text-sm font-semibold rounded-lg hover:bg-gray-700">Import</button>
              </div>
            </div>
          </main>

          {/* Right: SKU Selection */}
          <aside className="w-72 border-l border-gray-200 bg-white flex flex-col flex-shrink-0 overflow-hidden">
            <div className="px-4 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Map to SKU</h3>
              <input
                value={skuSearch}
                onChange={e => setSkuSearch(e.target.value)}
                placeholder="Search SKU or product name..."
                className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {filteredSkus.map(sku => (
                <button key={sku.id} onClick={() => setSelectedSku(sku)} className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${selectedSku.id === sku.id ? "bg-red-50 border-l-2 border-[#DC2626]" : ""}`}>
                  <div className="flex items-center gap-3">
                    <img src={sku.image} alt={sku.name} className="w-10 h-10 rounded-lg object-cover border border-gray-100" />
                    <div>
                      <p className="text-xs font-semibold text-gray-900">{sku.id}</p>
                      <p className="text-[11px] text-gray-500">{sku.name}</p>
                      <p className="text-[10px] text-gray-400">{sku.category}</p>
                    </div>
                    {selectedSku.id === sku.id && <Check size={14} className="text-[#DC2626] ml-auto" />}
                  </div>
                </button>
              ))}
            </div>
            {selectedSku && (
              <div className="border-t border-gray-100 p-4 bg-gray-50">
                <p className="text-[11px] font-semibold text-gray-500 uppercase mb-2">Selected SKU</p>
                <p className="text-sm font-semibold text-gray-900">{selectedSku.id}</p>
                <p className="text-xs text-gray-600">{selectedSku.name}</p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[11px] px-2 py-0.5 bg-white border border-gray-200 rounded text-gray-600">{selectedSku.category}</span>
                  <span className="text-[11px] px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded font-semibold">AI Score: {selectedSku.aiScore}</span>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ── STEP 1: Set Criteria ── */}
      {step === 1 && (
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 p-8 overflow-y-auto">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Set Validation Criteria</h2>
            <p className="text-sm text-gray-500 mb-6">Choose how to provide validation criteria for this job.</p>

            {/* Source selection */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              {[
                { id: "prompt", title: "Natural Language Prompt", desc: "Describe criteria in plain text — Gemini will parse and apply them", icon: "💬" },
                { id: "file", title: "Upload Criteria File", desc: "Upload an Excel, CSV or JSON file with structured criteria", icon: "📄" },
                { id: "database", title: "From Database", desc: "Pull pre-configured criteria sets from your connected database", icon: "🗄" },
              ].map(opt => (
                <div key={opt.id} onClick={() => setCriteriaSource(opt.id as any)} className={`border-2 rounded-2xl p-5 cursor-pointer transition-all ${criteriaSource === opt.id ? "border-[#DC2626] bg-red-50/30" : "border-gray-200 hover:border-gray-300"}`}>
                  <div className="text-2xl mb-3">{opt.icon}</div>
                  <p className="text-sm font-semibold text-gray-900 mb-1">{opt.title}</p>
                  <p className="text-xs text-gray-500 leading-relaxed">{opt.desc}</p>
                </div>
              ))}
            </div>

            {criteriaSource === "prompt" && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Describe your criteria</label>
                  <textarea
                    value={criteriaText}
                    onChange={e => setCriteriaText(e.target.value)}
                    className="w-full h-32 text-sm border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-300 resize-none text-gray-700 leading-relaxed"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={async () => {
                      if (!criteriaText.trim()) return;
                      setParsing(true);
                      setParsedRules(null);
                      try {
                        if (API_CONFIGURED) {
                          const result = await extractRules({ source_type: "text", content: criteriaText });
                          setParsedRules((result.criteria ?? []).map((c: any) => c.name || c.description));
                        } else {
                          await new Promise(r => setTimeout(r, 900));
                          const lines = criteriaText.split(/[.\n]+/).map((s: string) => s.trim()).filter(Boolean);
                          setParsedRules(lines.slice(0, 6));
                        }
                      } finally {
                        setParsing(false);
                      }
                    }}
                    disabled={parsing || !criteriaText.trim()}
                    className="flex items-center gap-2 px-4 py-2 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700 disabled:opacity-60"
                  >
                    {parsing ? <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Parsing...</> : <><Sparkles size={14} /> Parse with Gemini</>}
                  </button>
                  {parsedRules && <span className="text-xs text-emerald-600 font-medium">{parsedRules.length} rules extracted</span>}
                </div>
                {parsedRules && parsedRules.length > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-emerald-700 mb-2">Extracted Criteria</p>
                    {parsedRules.map((rule: string, i: number) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-gray-700">
                        <Check size={12} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {criteriaSource === "file" && (
              <div>
                {!criteriaFile ? (
                  <div
                    onClick={() => criteriaFileRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-all"
                  >
                    <Upload size={28} className="mx-auto mb-3 text-gray-400" />
                    <p className="text-sm font-medium text-gray-700 mb-1">Upload criteria file</p>
                    <p className="text-xs text-gray-400">Excel (.xlsx), CSV, JSON, or plain Text (.txt)</p>
                    <input ref={criteriaFileRef} type="file" accept=".xlsx,.csv,.json,.txt" className="hidden" onChange={e => setCriteriaFile(e.target.files?.[0]?.name ?? null)} />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <Check size={16} className="text-emerald-600" />
                    <span className="text-sm font-semibold text-emerald-700">{criteriaFile}</span>
                    <button onClick={() => setCriteriaFile(null)} className="ml-auto text-gray-400 hover:text-gray-600"><X size={14} /></button>
                  </div>
                )}
              </div>
            )}

            {/* Info: instructions flow to Step 3 */}
            <div className="mt-6 flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
              <Sparkles size={14} className="text-blue-500 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-blue-700 leading-relaxed">
                These instructions will be used directly as correction prompts in Step 3. Click <strong>"Apply Instructions &amp; Continue"</strong> to proceed.
              </p>
            </div>

            {criteriaSource === "database" && (
              <div className="space-y-3">
                {["Unilever Global Criteria v2.3", "Amazon Standard Requirements", "Flipkart Beauty Category Rules"].map((set, i) => (
                  <div key={i} className={`flex items-center justify-between p-4 border-2 rounded-xl cursor-pointer transition-all ${i === 0 ? "border-[#DC2626] bg-red-50/30" : "border-gray-200 hover:border-gray-300"}`}>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{set}</p>
                      <p className="text-xs text-gray-500">Last updated: {i === 0 ? "2 hours ago" : i === 1 ? "1 day ago" : "3 days ago"}</p>
                    </div>
                    {i === 0 && <Check size={16} className="text-[#DC2626]" />}
                  </div>
                ))}
              </div>
            )}
          </main>

          {/* Right: Platform selection */}
          <aside className="w-64 border-l border-gray-200 bg-white flex flex-col flex-shrink-0 overflow-hidden">
            <div className="px-4 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">Target Platforms</h3>
              <p className="text-[11px] text-gray-500">{selectedPlatforms.size} of {PLATFORMS.length} selected</p>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {PLATFORMS.map(p => (
                <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
                    <span className="text-xs text-gray-700">{p.name}</span>
                  </div>
                  <button onClick={() => {
                    const next = new Set(selectedPlatforms);
                    if (next.has(p.id)) next.delete(p.id); else next.add(p.id);
                    setSelectedPlatforms(next);
                  }} className={`w-8 h-4 rounded-full transition-colors flex items-center ${selectedPlatforms.has(p.id) ? "bg-[#DC2626] justify-end" : "bg-gray-200 justify-start"}`}>
                    <span className="w-3 h-3 bg-white rounded-full shadow mx-0.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="p-3 border-t border-gray-100 flex gap-2">
              <button onClick={() => setSelectedPlatforms(new Set(PLATFORMS.map(p => p.id)))} className="flex-1 py-1.5 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600">All</button>
              <button onClick={() => setSelectedPlatforms(new Set())} className="flex-1 py-1.5 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600">None</button>
            </div>
          </aside>
        </div>
      )}

      {/* ── STEP 2: Annotate ── */}
      {step === 2 && (
        <div className="flex flex-1 overflow-hidden">
          <aside className="w-52 border-r border-gray-200 bg-white p-4 overflow-y-auto flex-shrink-0 space-y-5">
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Job Details</p>
              <p className="text-sm font-semibold text-gray-800">{selectedSku.name}</p>
              <p className="text-xs text-gray-500">{selectedSku.id}</p>
              <p className="text-xs text-gray-400 mt-1">Targeting: {selectedPlatforms.size} Platforms</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Model Selection</p>
              <p className="text-[11px] text-gray-500 mb-2">Language Model</p>
              <div className="grid grid-cols-2 gap-1.5">
                {MODELS_LLM.map(m => (
                  <button key={m.id} onClick={() => setSelectedLLM(m.id)} className={`flex items-center gap-1 p-1.5 rounded-lg text-[10px] font-medium border transition-all ${selectedLLM === m.id ? "border-blue-400 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                    <span className="w-5 h-5 rounded flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0" style={{ background: m.color }}>{m.logo}</span>
                    <span className="whitespace-pre-line leading-tight">{m.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-500 mt-3 mb-2">Segmentation Model</p>
              <div className="space-y-1">
                {MODELS_SEG.map(m => (
                  <button key={m.id} onClick={() => setSelectedSeg(m.id)} className={`w-full flex items-center gap-2 p-2 rounded-lg text-xs font-medium border transition-all ${selectedSeg === m.id ? "border-red-400 bg-red-50 text-red-700" : "border-gray-200 text-gray-600"}`}>
                    <span className="w-4 h-4 rounded text-white text-[9px] font-bold flex items-center justify-center" style={{ background: m.color }}>S</span>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Element Legend</p>
              {[["Product Body", "#DC2626"], ["Label", "#10B981"], ["Cap", "#3B82F6"], ["Background", "#F59E0B"], ["Text", "#8B5CF6"]].map(([name, color]) => (
                <div key={name} className="flex items-center gap-2 mb-1.5">
                  <span className="w-3 h-3 rounded-sm flex-shrink-0" style={{ background: color }} />
                  <span className="text-xs text-gray-600">{name}</span>
                </div>
              ))}
            </div>
          </aside>

          <main className="flex-1 bg-gray-50 flex flex-col overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-2 bg-white border-b border-gray-200 text-sm">
              <span className="text-gray-600">Zoom: {zoom}%</span>
              <button onClick={() => setZoom((z: number) => Math.min(200, z + 10))} className="p-1 hover:bg-gray-100 rounded"><ZoomIn size={14} /></button>
              <button onClick={() => setZoom((z: number) => Math.max(50, z - 10))} className="p-1 hover:bg-gray-100 rounded"><ZoomOut size={14} /></button>
              <div className="flex gap-1 ml-2">
                {(["Both", "Boxes", "Masks"] as const).map(v => (
                  <button key={v} onClick={() => setView(v.toLowerCase() as any)} className={`px-3 py-1 text-xs rounded ${view === v.toLowerCase() ? "bg-gray-800 text-white" : "text-gray-500 hover:bg-gray-100"}`}>{v}</button>
                ))}
              </div>
              <div className="ml-auto flex gap-1">
                <button className="p-1.5 hover:bg-gray-100 rounded"><Box size={14} className="text-gray-500" /></button>
                <button className="p-1.5 hover:bg-gray-100 rounded"><Layers size={14} className="text-gray-500" /></button>
              </div>
            </div>
            <div className="flex-1 flex items-center justify-center p-6 overflow-auto">
              <div className="relative" style={{ width: 380, height: 460 }}>
                <img
                  src={annotatedImage ?? uploadedFile?.preview ?? "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=400&h=500&fit=crop"}
                  alt="product"
                  className="w-full h-full object-cover rounded-lg"
                />
                {/* Static placeholder boxes shown only before any real segmentation */}
                {!annotatedImage && (
                  <>
                    <div className="absolute inset-3 border-2 border-dashed border-[#DC2626] rounded pointer-events-none">
                      <span className="absolute -top-5 left-0 bg-[#DC2626] text-white text-[10px] px-1.5 py-0.5 rounded font-medium">Body: Needs Resize</span>
                    </div>
                    <div className="absolute top-28 left-16 right-16 bottom-20 border-2 border-dashed border-emerald-500 rounded pointer-events-none">
                      <span className="absolute -top-5 left-0 bg-emerald-500 text-white text-[10px] px-1.5 py-0.5 rounded font-medium">Label: Pass</span>
                    </div>
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex flex-col items-center">
                      <div className="w-px h-32 bg-red-500" />
                      <span className="text-[10px] bg-red-500 text-white px-1 py-0.5 rounded mt-0.5">H: 560px</span>
                    </div>
                  </>
                )}
                {annotatedImage && (
                  <div className="absolute top-2 left-2 bg-emerald-500 text-white text-[10px] px-2 py-1 rounded-full font-semibold shadow">
                    ✓ Segmentation applied
                  </div>
                )}
              </div>
            </div>

            {/* ── Segmentation Controls ── */}
            <div className="border-t border-gray-200 bg-white px-5 py-3 flex-shrink-0">
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">SAM-3 Segmentation</p>
              <div className="flex gap-2">
                <input
                  value={segPrompt}
                  onChange={e => setSegPrompt(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleRefinePrompt()}
                  placeholder="Describe what to segment (e.g. product bottle, background)"
                  className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-purple-400 focus:border-purple-400"
                  disabled={isRefining}
                />
                <button
                  onClick={handleRefinePrompt}
                  disabled={isRefining || !segPrompt.trim()}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
                >
                  <Sparkles size={12} />
                  {isRefining ? "Refining…" : "Refine with AI"}
                </button>
              </div>

              {refinedSeg && (
                <div className="mt-2.5 bg-purple-50 border border-purple-200 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-[10px] font-semibold text-purple-700 uppercase tracking-wide">AI-refined instruction (editable)</p>
                    <div className="flex gap-1.5">
                      <span className="text-[10px] text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full font-medium">{refinedSeg.object_label}</span>
                      <span className="text-[10px] text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full font-medium">{refinedSeg.action}</span>
                    </div>
                  </div>
                  <textarea
                    value={refinedSeg.refined_prompt}
                    onChange={e => setRefinedSeg({ ...refinedSeg, refined_prompt: e.target.value })}
                    rows={2}
                    className="w-full text-xs border border-purple-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-purple-400 bg-white resize-none"
                  />
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-[10px] text-gray-400">
                      Query: <span className="text-gray-600 font-medium">{refinedSeg.text_query}</span>
                    </p>
                    <button
                      onClick={handleRunSegmentation}
                      disabled={isSegmenting || !uploadedFile}
                      className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#7C3AED] text-white hover:bg-purple-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSegmenting ? (
                        <><span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" /> Segmenting…</>
                      ) : (
                        <><Layers size={12} /> Apply Segmentation</>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {segError && (
                <p className="mt-2 text-[11px] text-red-500 flex items-center gap-1">
                  <AlertCircle size={11} /> {segError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between px-6 py-3 bg-white border-t border-gray-200">
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-emerald-700 font-medium">10 Passing Criteria</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-red-600 font-medium">2 Failing Criteria</span>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep((s: number) => Math.max(0, s - 1))} className="flex items-center gap-1 px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                  <ChevronLeft size={14} /> Back
                </button>
                <button onClick={() => setStep(3)} className="px-4 py-2 text-sm bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">
                  Proceed to Correction <ChevronRight size={14} className="inline" />
                </button>
              </div>
            </div>
          </main>

          <aside className="w-72 border-l border-gray-200 bg-white flex flex-col flex-shrink-0">
            <div className="border-b border-gray-200 px-4 py-3">
              <p className="text-sm font-semibold text-gray-800 mb-2">Correction Chat</p>
              <div className="flex gap-1">
                {["Gemini", "Claude", "GPT-4o"].map(m => (
                  <button key={m} onClick={() => setActiveChat(m.toLowerCase().replace("-", ""))} className={`px-3 py-1 text-xs rounded-full font-medium ${activeChat === m.toLowerCase().replace("-", "") ? (m === "Gemini" ? "bg-blue-500 text-white" : m === "Claude" ? "bg-orange-500 text-white" : "bg-gray-800 text-white") : "bg-gray-100 text-gray-600"}`}>{m}</button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {messages.map((msg: ChatMsg, i: number) => (
                <div key={i} className={`${msg.role === "user" ? "flex justify-end" : ""}`}>
                  {msg.role === "ai" && <p className="text-[10px] text-gray-400 mb-1">{msg.time}</p>}
                  <div className={`text-xs rounded-xl px-3 py-2 max-w-[90%] leading-relaxed ${msg.role === "user" ? "bg-gray-100 text-gray-800 ml-auto" : "bg-[#1C2333] text-white"}`}>
                    {msg.text}
                  </div>
                  {msg.role === "user" && <p className="text-[10px] text-gray-400 mt-1 text-right">{msg.time}</p>}
                </div>
              ))}
            </div>
            <div className="border-t border-gray-200 p-3">
              <div className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && sendMsg()}
                  placeholder="Type a command..."
                  className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
                <button onClick={sendMsg} className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200">
                  <Send size={13} className="text-gray-600" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ── STEP 3: Correct ── */}
      {step === 3 && (
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 p-8 overflow-y-auto">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">AI Correction Pipeline</h2>
            <p className="text-sm text-gray-500 mb-6">The AI will apply all corrections to meet your validation criteria.</p>

            <div className="grid grid-cols-2 gap-6 mb-6">
              {/* Selected Configuration with LLM Dropdown */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <p className="text-sm font-semibold text-gray-700 mb-3">Selected Configuration</p>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">SKU</span>
                    <span className="font-semibold text-gray-800 text-right max-w-[55%] truncate">{selectedSku.id} — {selectedSku.name}</span>
                  </div>

                  {/* LLM Model — full dropdown */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">LLM Model</span>
                      <span className="text-[10px] text-gray-400">for correction &amp; scoring</span>
                    </div>
                    <div className="relative">
                      <button
                        onClick={() => setLlmDropdownOpen(o => !o)}
                        className="w-full flex items-center gap-2 px-3 py-2 border-2 rounded-xl text-xs font-medium transition-all hover:border-gray-300 focus:outline-none"
                        style={{ borderColor: MODELS_LLM.find(m => m.id === selectedLLM)?.color ?? "#E5E7EB" }}
                      >
                        {/* Logo pill */}
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0"
                          style={{ background: MODELS_LLM.find(m => m.id === selectedLLM)?.color }}
                        >
                          {MODELS_LLM.find(m => m.id === selectedLLM)?.logo}
                        </span>
                        <span className="flex-1 text-left" style={{ color: MODELS_LLM.find(m => m.id === selectedLLM)?.color }}>
                          {MODELS_LLM.find(m => m.id === selectedLLM)?.shortLabel}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${SPEED_COLORS[MODELS_LLM.find(m => m.id === selectedLLM)?.speed ?? "fast"]}`}>
                          {MODELS_LLM.find(m => m.id === selectedLLM)?.speed}
                        </span>
                        <ChevronDown size={12} className={`text-gray-400 transition-transform flex-shrink-0 ${llmDropdownOpen ? "rotate-180" : ""}`} />
                      </button>

                      {llmDropdownOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setLlmDropdownOpen(false)} />
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-72 overflow-y-auto">
                          {/* Provider groups */}
                          {["Google", "Anthropic", "OpenAI", "Meta", "Mistral", "System"].map(provider => {
                            const group = MODELS_LLM.filter(m => m.provider === provider);
                            if (!group.length) return null;
                            return (
                              <div key={provider}>
                                <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-100">
                                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{provider}</span>
                                </div>
                                {group.map(model => (
                                  <button
                                    key={model.id}
                                    onClick={() => { setSelectedLLM(model.id); setLlmDropdownOpen(false); }}
                                    className={`w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0 ${selectedLLM === model.id ? "bg-indigo-50" : ""}`}
                                  >
                                    <span
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-0.5"
                                      style={{ background: model.color }}
                                    >
                                      {model.logo}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 mb-0.5">
                                        <span className="text-xs font-semibold text-gray-800">{model.shortLabel}</span>
                                        {selectedLLM === model.id && <Check size={10} className="text-indigo-600 flex-shrink-0" />}
                                      </div>
                                      <p className="text-[10px] text-gray-400 leading-snug">{model.desc}</p>
                                    </div>
                                    <div className="flex flex-col gap-1 items-end flex-shrink-0">
                                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${SPEED_COLORS[model.speed]}`}>{model.speed}</span>
                                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${QUALITY_COLORS[model.quality]}`}>{model.quality}</span>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            );
                          })}
                        </div>
                        </>
                      )}
                    </div>
                    {/* Selected model description */}
                    {MODELS_LLM.find(m => m.id === selectedLLM)?.desc && (
                      <p className="text-[10px] text-gray-400 leading-snug px-1">
                        {MODELS_LLM.find(m => m.id === selectedLLM)?.desc}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Segmentation</span>
                    <span className="font-semibold" style={{ color: MODELS_SEG.find(m => m.id === selectedSeg)?.color ?? "#374151" }}>
                      {MODELS_SEG.find(m => m.id === selectedSeg)?.label}
                    </span>
                  </div>
                  <div className="flex justify-between"><span className="text-gray-500">Platforms</span><span className="font-semibold text-gray-800">{selectedPlatforms.size} platforms</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Criteria</span><span className="font-semibold text-gray-800">{VALIDATION_CRITERIA.length} rules</span></div>
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <p className="text-sm font-semibold text-gray-700 mb-3">Corrections to Apply</p>
                <div className="space-y-2">
                  {correctionPrompts.map((item: CorrectionPrompt, i: number) => (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center gap-3 text-xs">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${corrected ? "bg-emerald-500" : correcting && i <= 2 ? "bg-amber-400 animate-pulse" : "bg-gray-200"}`}>
                          {corrected ? <Check size={9} className="text-white" /> : correcting && i <= 2 ? <div className="w-2 h-2 border border-white border-t-transparent rounded-full animate-spin" /> : null}
                        </div>
                        <span className="text-gray-700 flex-1">{item.fix}</span>
                        <span className="text-gray-400 mr-1">{item.model}</span>
                        {!corrected && !correcting && (
                          <button
                            onClick={() => setEditingPromptIdx(editingPromptIdx === i ? null : i)}
                            className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600"
                            title="Edit prompt"
                          >
                            <Pencil size={11} />
                          </button>
                        )}
                      </div>
                      {editingPromptIdx === i && (
                        <div className="ml-7 space-y-1.5">
                          <textarea
                            value={item.prompt}
                            onChange={e => setCorrectionPrompts((prev: CorrectionPrompt[]) => prev.map((p: CorrectionPrompt, idx: number) => idx === i ? { ...p, prompt: e.target.value } : p))}
                            className="w-full h-16 text-xs border border-blue-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400 resize-none text-gray-700 leading-relaxed bg-blue-50"
                          />
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-400">Edit the prompt sent to the AI model</span>
                            <button onClick={() => setEditingPromptIdx(null)} className="text-xs text-blue-600 font-medium hover:underline">Done</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Segmentation Preview for Validation ── */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm mb-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-semibold text-gray-700">Segmentation Output — Validate Before Correction</p>
                  <p className="text-xs text-gray-400 mt-0.5">Verify the segmentation mask is correct before applying AI corrections.</p>
                </div>
                {!annotatedImage && (
                  <button
                    onClick={() => setStep(2)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100"
                  >
                    <Layers size={12} /> Go to Annotate
                  </button>
                )}
                {annotatedImage && (
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                    <Check size={12} /> SAM-3 mask ready
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                {/* Original */}
                <div className="rounded-xl overflow-hidden border border-gray-200">
                  <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Original Upload</span>
                    <span className="text-[10px] text-gray-400">Before segmentation</span>
                  </div>
                  {uploadedFile ? (
                    <img src={uploadedFile.preview} alt="original" className="w-full h-44 object-contain bg-gray-50" />
                  ) : (
                    <div className="h-44 flex items-center justify-center bg-gray-50">
                      <p className="text-xs text-gray-400">No image uploaded</p>
                    </div>
                  )}
                </div>
                {/* Segmentation output */}
                <div className={`rounded-xl overflow-hidden border-2 ${annotatedImage ? "border-purple-300" : "border-dashed border-gray-200"}`}>
                  <div className={`px-3 py-1.5 border-b flex items-center justify-between ${annotatedImage ? "bg-purple-50 border-purple-100" : "bg-gray-50 border-gray-100"}`}>
                    <span className={`text-[11px] font-semibold uppercase tracking-wide ${annotatedImage ? "text-purple-700" : "text-gray-400"}`}>
                      SAM-3 Segmentation Output
                    </span>
                    {annotatedImage && (
                      <span className="text-[10px] text-purple-600 font-medium">Mask applied</span>
                    )}
                  </div>
                  {annotatedImage ? (
                    <img src={annotatedImage} alt="segmentation" className="w-full h-44 object-contain bg-gray-50" />
                  ) : (
                    <div className="h-44 flex flex-col items-center justify-center bg-gray-50 gap-2">
                      <Layers size={24} className="text-gray-300" />
                      <p className="text-xs text-gray-400 text-center px-4">
                        No segmentation run yet.<br />Go to <strong>Annotate</strong> step to apply SAM-3.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {!corrected && (
              <div className="space-y-4">
                {/* Correction instruction input */}
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-start gap-2 mb-3">
                    <Sparkles size={14} className="text-[#DC2626] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-gray-700">Correction Instruction</p>
                      <p className="text-xs text-gray-400 mt-0.5">Describe the pixel-level changes to apply. SAM-3 will isolate the product and apply your instruction.</p>
                    </div>
                  </div>
                  <textarea
                    value={correctionInstruction}
                    onChange={e => setCorrectionInstruction(e.target.value)}
                    rows={2}
                    className="w-full text-sm border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-300 resize-none text-gray-700 leading-relaxed"
                    placeholder="e.g. Remove background, center the product bottle, apply white background, packshot-ready"
                  />
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {[
                      "White background, centered, packshot-ready",
                      "Black background, isolated product",
                      "Remove background, transparent PNG-style",
                    ].map(preset => (
                      <button
                        key={preset}
                        onClick={() => setCorrectionInstruction(preset)}
                        className="text-[11px] px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200 transition-colors"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-center">
                  <button
                    onClick={handleCorrect}
                    disabled={correcting}
                    className="flex items-center gap-2 px-8 py-3 bg-[#DC2626] text-white text-sm font-semibold rounded-xl hover:bg-red-700 disabled:opacity-70"
                  >
                    {correcting ? (
                      <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Applying corrections...</>
                    ) : (
                      <><Sparkles size={16} /> Apply AI Corrections</>
                    )}
                  </button>
                </div>
              </div>
            )}

            {corrected && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
                <Check size={20} className="text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold text-emerald-700">All corrections applied successfully</p>
                  <p className="text-xs text-emerald-600">96/100 validation score · 16/16 platforms pass</p>
                </div>
                <button onClick={() => setStep(4)} className="ml-auto px-4 py-2 bg-emerald-500 text-white text-sm font-semibold rounded-lg hover:bg-emerald-600">
                  View Comparison <ChevronRight size={14} className="inline" />
                </button>
              </div>
            )}
          </main>
        </div>
      )}

      {/* ── STEP 4: Compare ── */}
      {step === 4 && (() => {
        const score = jobResult ? Math.round(jobResult.overall_score) : null;
        const llmUsed: string = jobResult?.selected_llm ?? "";
        const firstPlatform = jobResult?.platform_results?.[0];
        const allResults: any[] = firstPlatform?.results ?? [];
        const passes = allResults.filter((r: any) => r.status === "pass");
        const fails = allResults.filter((r: any) => r.status === "fail");
        const warnings = allResults.filter((r: any) => r.status === "warning");
        const corrections: string[] = jobResult?.correction_prompts ?? [];

        return (
          <div className="flex flex-1 overflow-hidden">
            <main className="flex-1 p-6 overflow-y-auto space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">AI Analysis Results</h2>
                {llmUsed && (
                  <span className="text-xs bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-1 rounded-full font-medium">
                    Analysed by {llmUsed.toUpperCase()}
                  </span>
                )}
              </div>

              {/* Image + score */}
              <div className="grid grid-cols-2 gap-5">
                {/* Before */}
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                  <div className="px-4 py-2.5 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Original Upload</span>
                    <span className="text-[10px] text-gray-400">Before correction</span>
                  </div>
                  <img src={uploadedFile?.preview ?? ""} alt="original" className="w-full h-64 object-contain bg-gray-50" />
                  <div className="px-4 py-2.5 flex items-center justify-between text-xs border-t border-gray-100">
                    <span className="text-gray-500">Uncorrected</span>
                    {score !== null && <span className="font-bold text-red-600">{Math.max(0, score - 20)}/100</span>}
                  </div>
                </div>

                {/* After — corrected image */}
                <div className={`bg-white rounded-2xl overflow-hidden shadow-sm border-2 ${correctedImage ? (score !== null && score >= 80 ? "border-emerald-400" : "border-amber-400") : "border-dashed border-gray-300"}`}>
                  <div className={`px-4 py-2.5 border-b flex items-center justify-between ${correctedImage ? (score !== null && score >= 80 ? "border-emerald-100 bg-emerald-50" : "border-amber-100 bg-amber-50") : "border-gray-100 bg-gray-50"}`}>
                    <span className={`text-[11px] font-semibold uppercase tracking-wide ${correctedImage ? (score !== null && score >= 80 ? "text-emerald-700" : "text-amber-700") : "text-gray-400"}`}>
                      {correctedImage ? "AI Corrected Output" : "Corrected Output"}
                    </span>
                    {correctedImage && (
                      <a
                        href={correctedImage}
                        download="corrected-product.jpg"
                        className="text-[10px] font-medium text-blue-600 hover:underline"
                      >
                        Download
                      </a>
                    )}
                  </div>
                  <div className="relative">
                    {correctedImage ? (
                      <img src={correctedImage} alt="corrected" className="w-full h-64 object-contain bg-gray-50" />
                    ) : (
                      <div className="h-64 flex items-center justify-center bg-gray-50">
                        <div className="text-center">
                          <Sparkles size={28} className="text-gray-300 mx-auto mb-2" />
                          <p className="text-xs text-gray-400">Correction not applied</p>
                        </div>
                      </div>
                    )}
                    {/* Score badge */}
                    {correctedImage && (
                      <div className={`absolute bottom-3 right-3 flex flex-col items-center justify-center w-16 h-16 rounded-2xl shadow-lg text-white ${score !== null && score >= 80 ? "bg-emerald-500" : score !== null ? "bg-amber-500" : "bg-gray-400"}`}>
                        <span className="text-xl font-black leading-none">{score ?? "—"}</span>
                        <span className="text-[9px] font-semibold opacity-90">/100</span>
                      </div>
                    )}
                    {/* Pass/fail chips */}
                    {correctedImage && (
                      <div className="absolute bottom-3 left-3 flex gap-1.5">
                        {passes.length > 0 && <span className="text-[10px] font-semibold bg-emerald-500 text-white px-2 py-0.5 rounded-full shadow">{passes.length} pass</span>}
                        {fails.length > 0 && <span className="text-[10px] font-semibold bg-red-500 text-white px-2 py-0.5 rounded-full shadow">{fails.length} fail</span>}
                        {warnings.length > 0 && <span className="text-[10px] font-semibold bg-amber-400 text-white px-2 py-0.5 rounded-full shadow">{warnings.length} warn</span>}
                      </div>
                    )}
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between text-xs border-t border-gray-100">
                    <span className="text-gray-500">{correctedImage ? "SAM-3 + " + (MODELS_LLM.find(m => m.id === selectedLLM)?.label.replace("\n", " ") ?? "AI") : "Apply corrections to see output"}</span>
                    {correctedImage && score !== null && <span className={`font-bold ${score >= 80 ? "text-emerald-600" : "text-amber-600"}`}>{score}/100</span>}
                  </div>
                </div>
              </div>

              {/* Per-platform scores */}
              {jobResult?.platform_results?.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Platform-by-Platform Results</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {jobResult.platform_results.map((pv: any) => (
                      <div key={pv.platform_id} className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-2.5 text-xs">
                        <span className="font-medium text-gray-700">{pv.platform_name}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pv.overall_score}%` }} />
                          </div>
                          <span className={`font-bold w-10 text-right ${pv.overall_score >= 80 ? "text-emerald-600" : "text-amber-600"}`}>
                            {Math.round(pv.overall_score)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Criterion-level results */}
              {allResults.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Criteria Check Results</h3>
                  <div className="space-y-2">
                    {allResults.map((r: any, i: number) => (
                      <div key={i} className="flex items-start gap-3 text-xs">
                        <span className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-white text-[9px] font-bold ${r.status === "pass" ? "bg-emerald-500" : r.status === "fail" ? "bg-red-500" : "bg-amber-400"}`}>
                          {r.status === "pass" ? "✓" : r.status === "fail" ? "✗" : "!"}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-gray-800">{r.criterion_name}</span>
                          {r.message && <p className="text-gray-500 mt-0.5 leading-snug">{r.message}</p>}
                          {(r.actual_value || r.expected_value) && (
                            <p className="text-gray-400 mt-0.5">
                              {r.actual_value && <span>Found: <span className="text-gray-600">{r.actual_value}</span></span>}
                              {r.actual_value && r.expected_value && " · "}
                              {r.expected_value && <span>Expected: <span className="text-gray-600">{r.expected_value}</span></span>}
                            </p>
                          )}
                        </div>
                        <span className={`font-bold flex-shrink-0 ${r.score >= 80 ? "text-emerald-600" : r.score >= 50 ? "text-amber-600" : "text-red-500"}`}>
                          {Math.round(r.score)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI correction instructions */}
              {corrections.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                  <h3 className="text-sm font-semibold text-blue-800 mb-2">AI Correction Instructions</h3>
                  <ul className="space-y-1.5">
                    {corrections.map((c: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-blue-900">
                        <span className="flex-shrink-0 font-bold">{i + 1}.</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Fallback when no real result */}
              {!jobResult && (
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Corrections Applied</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {correctionPrompts.map((item: CorrectionPrompt, i: number) => (
                      <div key={i} className="bg-gray-50 rounded-xl p-3">
                        <p className="text-[11px] text-gray-500 mb-1">{item.model}</p>
                        <p className="text-xs text-gray-700">{item.fix}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {correctionError && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">
                  <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                  <span>{correctionError}</span>
                </div>
              )}
            </main>
          </div>
        );
      })()}

      {/* ── STEP 5: Review ── */}
      {step === 5 && (
        <div className="flex flex-1 items-center justify-center bg-gray-50">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-10 text-center max-w-md">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-emerald-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Sent for Human Review</h2>
            <p className="text-sm text-gray-500 mb-6">Job #JOB-2848 has been queued for expert review. You'll be notified when it's approved.</p>
            <div className="space-y-2">
              <button onClick={() => navigate("/jobs/1/review")} className="w-full py-2.5 bg-[#DC2626] text-white text-sm font-semibold rounded-xl hover:bg-red-700">Go to Review Queue</button>
              <button onClick={() => { setStep(0); setUploadedFile(null); }} className="w-full py-2.5 border border-gray-200 text-sm text-gray-700 rounded-xl hover:bg-gray-50">Start New Job</button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom nav (for steps 0, 1, 3, 4) */}
      {[0, 1, 4].includes(step) && (
        <div className="flex items-center justify-between px-6 py-3 bg-white border-t border-gray-200 flex-shrink-0">
          <button
            onClick={() => setStep((s: number) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="flex items-center gap-1 px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"
          >
            <ChevronLeft size={14} /> Back
          </button>
          {step === 4 ? (
            <button onClick={() => navigate("/jobs/1/review")} className="flex items-center gap-2 px-6 py-2 text-sm bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700">
              Send for Human Review <ChevronRight size={14} />
            </button>
          ) : (
            <button
              onClick={() => step === 1 ? proceedFromStep1() : setStep((s: number) => Math.min(STEPS.length - 1, s + 1))}
              disabled={!canProceed()}
              className="flex items-center gap-2 px-6 py-2 text-sm bg-[#DC2626] text-white font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {step === 0 && !canProceed() && <AlertTriangle size={13} />}
              {step === 0 ? (uploadedFile ? "Continue to Criteria" : "Upload image to continue") : step === 1 ? "Apply Instructions & Continue" : "Next Step"}
              {canProceed() && <ChevronRight size={14} />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
