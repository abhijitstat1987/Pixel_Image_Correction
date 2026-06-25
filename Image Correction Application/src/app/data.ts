export const PLATFORMS = [
  { id: "amz", name: "Amazon", abbr: "AMZ", color: "#FF9900", dimensions: "2000×2000", bg: "Pure white" },
  { id: "flip", name: "Flipkart", abbr: "FLIP", color: "#2874F0", dimensions: "1000×1000", bg: "White/light grey" },
  { id: "ig-f", name: "Instagram Feed", abbr: "IG-F", color: "#E1306C", dimensions: "1080×1080", bg: "Brand aesthetic" },
  { id: "ig-s", name: "Instagram Story", abbr: "IG-S", color: "#C13584", dimensions: "1080×1920", bg: "Full bleed" },
  { id: "fb", name: "Facebook", abbr: "FB", color: "#1877F2", dimensions: "1200×628", bg: "Flexible" },
  { id: "shop", name: "Shopify", abbr: "SHOP", color: "#96BF48", dimensions: "2048×2048", bg: "Flexible" },
  { id: "d2c", name: "D2C Website", abbr: "D2C", color: "#6366F1", dimensions: "1200×1200", bg: "Brand" },
  { id: "wlmt", name: "Walmart", abbr: "WLMT", color: "#0071CE", dimensions: "2000×2000", bg: "Pure white" },
  { id: "tgrt", name: "Target", abbr: "TGRT", color: "#CC0000", dimensions: "1500×1500", bg: "White" },
  { id: "myn", name: "Myntra", abbr: "MYN", color: "#FF3F6C", dimensions: "1080×1440", bg: "White/light" },
  { id: "nyk", name: "Nykaa", abbr: "NYK", color: "#FC2779", dimensions: "800×800", bg: "White" },
  { id: "bgb", name: "BigBasket", abbr: "BGB", color: "#84C225", dimensions: "800×800", bg: "White" },
  { id: "yt", name: "YouTube", abbr: "YT", color: "#FF0000", dimensions: "1280×720", bg: "Brand" },
  { id: "tktk", name: "TikTok", abbr: "TKTK", color: "#010101", dimensions: "1080×1920", bg: "Full bleed" },
  { id: "pin", name: "Pinterest", abbr: "PIN", color: "#E60023", dimensions: "1000×1500", bg: "Lifestyle" },
  { id: "snap", name: "Snapchat", abbr: "SNAP", color: "#FFFC00", dimensions: "1080×1920", bg: "Full bleed" },
];

export const SKUS = [
  { id: "SKU-0042", name: "Sunlight Dish 500ml", brand: "Unilever", category: "Homecare", image: "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=120&h=120&fit=crop", masterVersion: "v1.3", aiScore: 96 },
  { id: "SKU-0043", name: "Sunlight 1L", brand: "Unilever", category: "Homecare", image: "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=120&h=120&fit=crop", masterVersion: "v1.1", aiScore: 94 },
  { id: "SKU-0044", name: "Sunlight 250ml", brand: "Unilever", category: "Homecare", image: "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=120&h=120&fit=crop", masterVersion: "v2.0", aiScore: 88 },
  { id: "SKU-0051", name: "Dove Beauty Bar", brand: "Unilever", category: "Personal Care", image: "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=120&h=120&fit=crop", masterVersion: "v3.1", aiScore: 97 },
  { id: "SKU-0052", name: "Dove Body Wash", brand: "Unilever", category: "Personal Care", image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=120&h=120&fit=crop", masterVersion: "v1.0", aiScore: 91 },
  { id: "SKU-0053", name: "Dove Men+Care", brand: "Unilever", category: "Personal Care", image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=120&h=120&fit=crop", masterVersion: "v1.2", aiScore: 85 },
  { id: "SKU-0061", name: "Rexona Women", brand: "Unilever", category: "Deodorant", image: "https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=120&h=120&fit=crop", masterVersion: "v2.1", aiScore: 78 },
  { id: "SKU-0062", name: "Rexona Men", brand: "Unilever", category: "Deodorant", image: "https://images.unsplash.com/photo-1585687433141-b9f8fb30e7d7?w=120&h=120&fit=crop", masterVersion: "v1.4", aiScore: 92 },
  { id: "SKU-0071", name: "Lipton Tea 100pk", brand: "Unilever", category: "Food & Bev", image: "https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=120&h=120&fit=crop", masterVersion: "v1.0", aiScore: 89 },
  { id: "SKU-0081", name: "Knorr Soup Mix", brand: "Unilever", category: "Food & Bev", image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=120&h=120&fit=crop", masterVersion: "v1.1", aiScore: 83 },
];

export const RECENT_JOBS = [
  { id: "#JOB-82911", sku: "SKU-0042 Sunlight", status: "Completed", time: "2h ago", score: 96 },
  { id: "#JOB-82912", sku: "SKU-0042 Sunlight", status: "Completed", time: "2h ago", score: 94 },
  { id: "#JOB-82913", sku: "SKU-0042 Sunlight", status: "Completed", time: "2h ago", score: 88 },
  { id: "#JOB-82914", sku: "SKU-0042 Sunlight", status: "Completed", time: "2h ago", score: 97 },
  { id: "#JOB-82915", sku: "SKU-0042 Sunlight", status: "Completed", time: "2h ago", score: 91 },
];

export const PLATFORM_PERFORMANCE = [
  { name: "Amazon", images: "2.1k", passRate: 98, trend: "up" },
  { name: "Flipkart", images: "1.8k", passRate: 95, trend: "right" },
  { name: "Instagram", images: "1.2k", passRate: 97, trend: "up" },
  { name: "Walmart", images: "940", passRate: 91, trend: "down" },
  { name: "Myntra", images: "860", passRate: 93, trend: "right" },
  { name: "Nykaa", images: "720", passRate: 89, trend: "down" },
];

export const RECENT_ACTIVITY = [
  { icon: "ai", text: "AI corrected SKU-0042 for Amazon", time: "2m ago" },
  { icon: "human", text: "Human approved SKU-0089 batch", time: "4m ago" },
  { icon: "batch", text: "Batch job #B-0291 started", time: "6m ago" },
  { icon: "criteria", text: "New criteria uploaded for Flipkart", time: "8m ago" },
];

export const PROCESSING_TRENDS = [
  { date: "Jan 1", images: 320, corrections: 210, validations: 180 },
  { date: "Jan 5", images: 480, corrections: 290, validations: 260 },
  { date: "Jan 10", images: 420, corrections: 250, validations: 230 },
  { date: "Jan 15", images: 650, corrections: 410, validations: 380 },
  { date: "Jan 20", images: 580, corrections: 350, validations: 320 },
  { date: "Jan 25", images: 720, corrections: 480, validations: 440 },
  { date: "Jan 30", images: 890, corrections: 560, validations: 510 },
];

export const TOP_SKUS = [
  { name: "SKU-0042 Sunlight", count: 312 },
  { name: "Dove Bar Soap", count: 280 },
  { name: "Rexona Men Gel", count: 245 },
  { name: "Lipton Tea 100pk", count: 198 },
  { name: "Knorr Soup Mix", count: 167 },
];

export const VALIDATION_CRITERIA = [
  { id: 1, name: "Product occupies 60% of frame", category: "Dimensional", weight: "High" },
  { id: 2, name: "Background clean", category: "Dimensional", weight: "High" },
  { id: 3, name: "No watermarks", category: "Dimensional", weight: "High" },
  { id: 4, name: "Min resolution 72dpi", category: "Dimensional", weight: "High" },
  { id: 5, name: "White background", category: "Dimensional", weight: "High" },
  { id: 6, name: "Label text size", category: "Dimensional", weight: "High" },
  { id: 7, name: "Brand color accuracy", category: "Color", weight: "High" },
  { id: 8, name: "Shadow", category: "Compliance", weight: "Medium" },
  { id: 9, name: "Reflection", category: "Compliance", weight: "Medium" },
  { id: 10, name: "EXIF stripped", category: "Compliance", weight: "Medium" },
  { id: 11, name: "Aspect ratio", category: "Dimensional", weight: "High" },
  { id: 12, name: "File size limit", category: "Compliance", weight: "High" },
  { id: 13, name: "Product vertical alignment", category: "Dimensional", weight: "High" },
  { id: 14, name: "Label legibility", category: "Typography", weight: "High" },
  { id: 15, name: "Background color (#FFFFFF)", category: "Color", weight: "High" },
];

export const REVIEW_QUEUE = [
  { id: "JOB-2847", sku: "SKU-0042", name: "sunlight_dish_raw.jpg", type: "SINGLE", priority: "High", score: 96, platforms: 16, time: "2m ago" },
  { id: "JOB-2846", sku: "SKU-0089", name: "dove_bar_hero.png", type: "BATCH", priority: "Medium", score: 92, platforms: 12, time: "15m ago" },
  { id: "JOB-2845", sku: "SKU-0124", name: "rexona_gel_front.jpg", type: "GENERATED", priority: "Low", score: 88, platforms: 4, time: "1h ago" },
  { id: "JOB-2844", sku: "SKU-0056", name: "knorr_soup_mix.jpg", type: "SINGLE", priority: "High", score: 94, platforms: 16, time: "2h ago" },
  { id: "JOB-2843", sku: "SKU-0092", name: "lipton_tea_100.png", type: "BATCH", priority: "Medium", score: 91, platforms: 8, time: "3h ago" },
  { id: "JOB-2842", sku: "SKU-0043", name: "sunlight_refill.jpg", type: "SINGLE", priority: "High", score: 95, platforms: 16, time: "4h ago" },
  { id: "JOB-2841", sku: "SKU-0111", name: "cif_cream_500.png", type: "BATCH", priority: "Low", score: 89, platforms: 12, time: "5h ago" },
  { id: "JOB-2840", sku: "SKU-0021", name: "comfort_liquid.jpg", type: "SINGLE", priority: "Medium", score: 93, platforms: 10, time: "6h ago" },
];

export const BATCH_IMAGES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  name: `IMG_8291_${i}.jpg`,
  sku: "SKU-0042",
  platforms: 16,
  status: i < 4 ? "Completed" : i < 6 ? "Processing" : "Pending",
  image: "https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=200&h=200&fit=crop",
}));

export const LIVE_LOG = [
  { time: "14:32:01", msg: "SKU-0042 — SAM-2 segmentation complete", type: "info" },
  { time: "14:32:03", msg: "SKU-0042 — Gemini resize applied: 312px→349px", type: "info" },
  { time: "14:32:04", msg: "SKU-0042 — Validation: 16/16 platforms pass", type: "success" },
  { time: "14:32:05", msg: "SKU-0043 — Product detected: Dove Bar", type: "info" },
  { time: "14:32:07", msg: "SKU-0043 — Applying criteria set C-Flipkart-03", type: "info" },
  { time: "14:32:09", msg: "ERROR SKU-0001 — Low resolution, skipping", type: "error" },
  { time: "14:32:11", msg: "SKU-0044 — Correction applied successfully", type: "success" },
];

export const AGENT_LOG = [
  { time: "14:32:01", step: "CONTEXT LOADED", type: "info", detail: "Fetched 143 historical jobs for SKU-0042. Best model: Gemini 1.5 Pro (97.2% pass rate). Loaded platform specs for 16 platforms." },
  { time: "14:32:02", step: "CRITERIA ANALYSIS", type: "info", detail: "Parsed 100 validation criteria. Identified 8 critical, 42 high priority. Critical criteria: product height ≥65%, white background, label visibility, contrast ≥4.5:1." },
  { time: "14:32:03", step: "MODEL ASSIGNMENT", type: "info", detail: "Assigned Gemini 1.5 Pro for validation reasoning. SAM-2 for product segmentation. Rationale: Gemini achieved 97.2% on identical SKU category in past 143 jobs." },
  { time: "14:32:05", step: "EXECUTING", type: "active", detail: "Running Prompt #1: Resize product body to 72% frame height using SAM-2 boundary detection. Background preservation mode: active." },
];

export const VERSIONS = [
  { label: "v1.3 FINAL", score: 96, author: "John D.", time: "2 hours ago", desc: "Applied Gemini 1.5 Pro color correction and SAM-2 resize. Background preserved. Neutral point mapping calibrated.", platforms: 16, isFinal: true },
  { label: "v1.2", score: 88, author: "AI Auto", time: "5 hours ago", desc: "Auto-correction via Claude 3.5 Sonnet. Label contrast improved. Saturation adjusted for Amazon compliance.", platforms: 14, isFinal: false },
  { label: "v1.1", score: 72, author: "Sarah K.", time: "1 day ago", desc: "Manual crop adjustment. Product centered in frame. Shadow artifact removed from bottom left.", platforms: 10, isFinal: false },
  { label: "v1.0 RAW", score: 0, author: "Upload", time: "2 days ago", desc: "Original upload from production studio. No processing applied.", platforms: 0, isFinal: false },
];

export const LLM_PROVIDERS = [
  { id: "gemini", name: "Gemini (Google)", model: "Gemini 1.5 Pro", color: "#4285F4", capabilities: ["Text", "Vision", "Code", "Multimodal"], usedFor: ["Correction", "Validation", "Generation"], isPrimary: true, status: "Connected", temp: 0.7, tokens: 4096 },
  { id: "claude", name: "Claude (Anthropic)", model: "Claude 3.5 Sonnet", color: "#FF6B35", capabilities: ["Text", "Vision", "Code"], usedFor: ["Validation", "Analysis"], isPrimary: false, status: "Connected", temp: 0.5, tokens: 8000 },
  { id: "openai", name: "OpenAI", model: "GPT-4o", color: "#10B981", capabilities: ["Text", "Vision", "Code"], usedFor: ["Compliance", "Review"], isPrimary: false, status: "Connected", temp: 0.6, tokens: 4096 },
  { id: "hugging", name: "HuggingFace", model: "florence-2-large", color: "#FFD21E", capabilities: ["Vision", "Segmentation"], usedFor: ["Segmentation"], isPrimary: false, status: "Not Configured", temp: 0.5, tokens: 2048 },
];

export const DB_CONNECTIONS = [
  { id: 1, name: "Unilever Product Database", type: "PostgreSQL", host: "prod-db.unilever.internal:5432 / pixel_s...", syncStatus: "Last sync: 2 min ago", tables: "skus (18.4k), validation_criteria (4.2k),...", user: "pixel_app", status: "Connected" },
  { id: 2, name: "Validation Rules DB", type: "MySQL", host: "rules-db.unilever.internal:3306 / rules_...", syncStatus: "Last sync: 15 min ago", tables: "criteria_sets (230), platform_rules (1.8k)", user: "rules_reader", status: "Connected" },
  { id: 3, name: "S3 Metadata Store", type: "DynamoDB", host: "aws-dynamodb.ap-south-1:443 / meta...", syncStatus: "Last sync: 1 hour ago", tables: "image_versions, job_results, sku_mappi...", user: "iam_pixel_service", status: "Slow Response" },
];
