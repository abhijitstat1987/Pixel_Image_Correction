import { useNavigate } from "react-router";
import { X, Grid, Wand2, Layers, ArrowRight, CheckCircle } from "lucide-react";
import { RECENT_JOBS } from "../data";

export default function ModeSelection() {
  const navigate = useNavigate();
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="text-center mb-10">
        <h1 className="text-2xl font-semibold text-gray-900">What would you like to do?</h1>
        <p className="text-gray-500 mt-2">Choose a workflow to begin your image correction process</p>
      </div>

      <div className="space-y-4">
        {/* Single Image */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl border-2 border-gray-200 flex items-center justify-center flex-shrink-0">
              <X size={18} className="text-gray-500" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-gray-900">Single Image Processing</h2>
              <p className="text-sm text-gray-500 mt-1">Upload one image, map to SKU, apply validation criteria via prompt or file, get AI corrections and expert sign-off</p>
              <div className="flex gap-2 mt-3">
                {["LLM Correction", "Segmentation", "Comparison", "Human Review"].map((t) => (
                  <span key={t} className="text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full">{t}</span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="border border-gray-200 rounded-xl p-4 w-44 cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-colors" onClick={() => navigate("/master-images/generate")}>
                <div className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center mb-2">
                  <Wand2 size={14} className="text-purple-600" />
                </div>
                <p className="text-xs font-semibold text-gray-800">Generate Master Image</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Create realistic product image from prompt + references</p>
              </div>
              <div className="border border-gray-200 rounded-xl p-4 w-44 cursor-pointer hover:border-emerald-300 hover:bg-emerald-50 transition-colors" onClick={() => navigate("/jobs/new/single")}>
                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center mb-2">
                  <Layers size={14} className="text-emerald-600" />
                </div>
                <p className="text-xs font-semibold text-gray-800">Correct with Master</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Use master image as reference to correct this image</p>
              </div>
              <button onClick={() => navigate("/jobs/new/single")} className="flex items-center gap-2 px-5 py-2.5 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700">
                Start <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Batch Processing */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl border-2 border-gray-200 flex items-center justify-center flex-shrink-0">
              <Grid size={18} className="text-gray-500" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-gray-900">Batch Processing</h2>
              <p className="text-sm text-gray-500 mt-1">Upload multiple images, auto-map to SKUs, apply corrections and validations across all platforms simultaneously</p>
              <div className="flex gap-2 mt-3">
                {["Auto-SKU Mapping", "Bulk Corrections", "16 Platforms"].map((t) => (
                  <span key={t} className="text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full">{t}</span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="border border-gray-200 rounded-xl p-4 w-44 cursor-pointer hover:border-purple-300 hover:bg-purple-50 transition-colors" onClick={() => navigate("/master-images/generate")}>
                <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center mb-2">
                  <Wand2 size={14} className="text-blue-600" />
                </div>
                <p className="text-xs font-semibold text-gray-800">Generate Master Images</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Bulk generate master images for multiple SKUs</p>
              </div>
              <div className="border border-gray-200 rounded-xl p-4 w-44 cursor-pointer hover:border-emerald-300 hover:bg-emerald-50 transition-colors" onClick={() => navigate("/jobs/new/batch")}>
                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center mb-2">
                  <Layers size={14} className="text-emerald-600" />
                </div>
                <p className="text-xs font-semibold text-gray-800">Correct with Master</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Apply master-based correction to entire batch</p>
              </div>
              <button onClick={() => navigate("/jobs/new/batch")} className="flex items-center gap-2 px-5 py-2.5 bg-[#DC2626] text-white text-sm font-semibold rounded-lg hover:bg-red-700">
                Start <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Jobs */}
      <div className="mt-10">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Recent Jobs</h3>
        <div className="grid grid-cols-5 gap-3">
          {RECENT_JOBS.map((job) => (
            <div key={job.id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm cursor-pointer hover:border-gray-300">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-800">{job.id}</span>
                <span className="text-[11px] px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded font-medium">{job.status}</span>
              </div>
              <p className="text-[11px] text-gray-500">{job.sku}</p>
              <p className="text-[11px] text-gray-400 mt-1">{job.time}</p>
              <div className="flex items-center gap-1 mt-2">
                <CheckCircle size={11} className="text-emerald-500" />
                <span className="text-xs font-bold text-emerald-700">{job.score}/100</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
