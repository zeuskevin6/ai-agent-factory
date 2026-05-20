export const INDUSTRIES = [
  "DENTAL_CLINIC",
  "SALON_SPA",
  "LAW_FIRM",
  "REAL_ESTATE",
  "MEDICAL_PRACTICE",
  "ACCOUNTING_FIRM",
  "SMALL_BUSINESS",
  "OTHER",
] as const;

export const PLANS = ["FREE", "STARTER", "GROWTH", "ENTERPRISE"] as const;

export type Industry = (typeof INDUSTRIES)[number];
export type Plan = (typeof PLANS)[number];
