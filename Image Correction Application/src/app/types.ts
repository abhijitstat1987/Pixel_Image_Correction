export type NavPage =
  | "dashboard" | "jobs" | "sku-master" | "validation-sets" | "reports" | "configuration";

export type JobStatus = "completed" | "in_progress" | "pending" | "failed" | "draft" | "review";
export type ValidationStatus = "pass" | "fail" | "warning" | "pending";
export type LLMProvider = "gemini" | "claude" | "openai" | "huggingface";
export type SegModel = "sam3" | "sam2" | "pixel-sam" | "efficient-sam" | "mobile-sam";

export interface KPICard {
  label: string;
  value: string | number;
  delta: string;
  trend: "up" | "down";
}

export interface Platform {
  id: string;
  name: string;
  abbr: string;
  color: string;
  dimensions: string;
  maxFileSizeMB: number;
  bgRule: string;
  enabled: boolean;
}

export interface SKU {
  id: string;
  name: string;
  brand: string;
  category: string;
  imageUrl: string;
  variants: string[];
  platforms: number;
  ruleSets: string[];
  masterVersion: string;
  aiScore: number;
}

export interface Job {
  id: string;
  skuId: string;
  skuName: string;
  imageFile: string;
  status: JobStatus;
  aiScore?: number;
  platforms: number;
  type: "single" | "batch" | "generated";
  priority: "high" | "medium" | "low";
  createdAt: string;
  llmModel?: string;
  segModel?: string;
  passCount?: number;
  totalCount?: number;
}

export interface ValidationCriterion {
  id: string;
  name: string;
  category: "Dimensional" | "Color" | "Typography" | "Compliance" | "AI-Scored";
  weight: "High" | "Medium" | "Low";
  platformScores: Record<string, number | null>;
}

export interface Version {
  id: string;
  label: string;
  score: number;
  author: string;
  timestamp: string;
  description: string;
  platformsValidated: number;
}

export interface DatabaseConnection {
  id: string;
  name: string;
  type: "PostgreSQL" | "MySQL" | "DynamoDB" | "MongoDB";
  host: string;
  status: "connected" | "slow" | "disconnected";
  lastSync: string;
  tables: string;
  user: string;
}

export interface LLMConfig {
  provider: LLMProvider;
  name: string;
  model: string;
  apiKey: string;
  temperature: number;
  maxTokens: number;
  capabilities: string[];
  usedFor: string[];
  isPrimary: boolean;
  status: "connected" | "not_configured";
  color: string;
  icon: string;
}

export interface ProcessingLogEntry {
  time: string;
  message: string;
  type: "info" | "success" | "error" | "warning";
}

export interface ReviewItem {
  id: string;
  skuId: string;
  skuName: string;
  imageFile: string;
  type: "single" | "batch" | "generated";
  priority: "high" | "medium" | "low";
  aiScore: number;
  platforms: number;
  createdAt: string;
}
