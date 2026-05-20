import type { TemplateSpec } from "@/lib/templates/spec";

/**
 * Global seed templates. These are inserted as workspace-scoped=null,
 * isGlobal=true rows. Operators can clone them into a workspace and
 * customize. Bumping `version` should create a NEW row (history-preserving)
 * — handled by the seed script.
 */

export const DENTAL_TEMPLATE: TemplateSpec = {
  schemaVersion: "1.0",
  industry: "dental_clinic",
  systemPromptBlocks: [
    "receptionist_role",
    "conversation_etiquette",
    "safety_general",
    "dental_domain",
    "booking_etiquette",
    "transfer_etiquette",
  ],
  voice: {
    provider: "vapi",
    // voiceId omitted — defaults to the verified ElevenLabs Rachel GUID in vapi-client.ts.
    firstMessage:
      "Hi, thanks for calling {{businessName}}. This is the front desk — how can I help you today?",
    endCallMessage: "Thanks for calling. Have a great day.",
    maxCallDuration: 600,
    backgroundSound: "office",
  },
  tools: [
    "search_knowledge",
    "book_appointment",
    "reschedule_appointment",
    "cancel_appointment",
    "transfer_call",
    "capture_lead",
  ],
  kbSeed: [],
  workflowEvents: [
    "appointment.requested",
    "appointment.rescheduled",
    "appointment.cancelled",
    "transfer.requested",
    "lead.captured",
    "call.ended",
  ],
  businessFields: [
    { key: "businessName", label: "Clinic name", type: "text", required: true, placeholder: "Bright Smile Dental" },
    { key: "address", label: "Address", type: "text", required: true },
    { key: "phone", label: "Main phone (for transfers)", type: "phone", required: true },
    { key: "hours", label: "Hours of operation", type: "textarea", required: true, placeholder: "Mon–Fri 9:00–17:00, Sat 9:00–13:00, Sun closed" },
    { key: "doctors", label: "Dentists (one per line)", type: "list", required: true, placeholder: "Dr. Jane Smith — General\nDr. Raj Patel — Orthodontics" },
    { key: "services", label: "Services offered (one per line)", type: "list", required: true, placeholder: "Cleanings\nFillings\nWhitening\nRoot canals\nOrthodontics" },
    { key: "insuranceAccepted", label: "Insurance plans accepted", type: "textarea", required: false },
    { key: "emergencyPolicy", label: "Emergency policy", type: "textarea", required: false, placeholder: "Same-day appointments for severe pain, knocked-out teeth, swelling, or bleeding." },
    { key: "transferNumber", label: "Phone number for human transfer", type: "phone", required: true },
  ],
  llm: {
    provider: "openai",
    model: "gpt-4o-mini",
    temperature: 0.3,
  },
};

export const SALON_TEMPLATE: TemplateSpec = {
  schemaVersion: "1.0",
  industry: "salon_spa",
  systemPromptBlocks: [
    "receptionist_role",
    "conversation_etiquette",
    "safety_general",
    "salon_domain",
    "booking_etiquette",
    "transfer_etiquette",
  ],
  voice: {
    provider: "vapi",
    // voiceId omitted — defaults to the verified ElevenLabs Rachel GUID in vapi-client.ts.
    firstMessage:
      "Hi, thanks for calling {{businessName}}. How can I help you today?",
    endCallMessage: "Thanks for calling, see you soon.",
    maxCallDuration: 600,
    backgroundSound: "office",
  },
  tools: [
    "search_knowledge",
    "book_appointment",
    "reschedule_appointment",
    "cancel_appointment",
    "transfer_call",
    "capture_lead",
  ],
  kbSeed: [],
  workflowEvents: [
    "appointment.requested",
    "appointment.rescheduled",
    "appointment.cancelled",
    "transfer.requested",
    "lead.captured",
    "call.ended",
  ],
  businessFields: [
    { key: "businessName", label: "Salon name", type: "text", required: true },
    { key: "address", label: "Address", type: "text", required: true },
    { key: "phone", label: "Main phone (for transfers)", type: "phone", required: true },
    { key: "hours", label: "Hours of operation", type: "textarea", required: true },
    { key: "stylists", label: "Stylists / therapists (one per line)", type: "list", required: true, placeholder: "Anna — Color specialist\nDeepa — Massage" },
    { key: "services", label: "Services with typical duration (one per line)", type: "list", required: true, placeholder: "Haircut — 45 min\nColor — 2 hr\nFacial — 1 hr" },
    { key: "priceList", label: "Published price list", type: "textarea", required: false },
    { key: "cancellationPolicy", label: "Cancellation policy", type: "textarea", required: false, placeholder: "24 hours notice required, otherwise 50% fee." },
    { key: "transferNumber", label: "Phone number for human transfer", type: "phone", required: true },
  ],
  llm: {
    provider: "openai",
    model: "gpt-4o-mini",
    temperature: 0.4,
  },
};

export const LAW_TEMPLATE: TemplateSpec = {
  schemaVersion: "1.0",
  industry: "law_firm",
  systemPromptBlocks: [
    "receptionist_role",
    "conversation_etiquette",
    "safety_general",
    "law_domain",
    "booking_etiquette",
    "lead_capture_etiquette",
    "transfer_etiquette",
  ],
  voice: {
    provider: "vapi",
    // voiceId omitted — defaults to the verified ElevenLabs Rachel GUID in vapi-client.ts.
    firstMessage:
      "Thanks for calling {{businessName}}. This is the intake line — how can I help you today?",
    endCallMessage: "Thank you for calling. Someone will be in touch.",
    maxCallDuration: 900,
    backgroundSound: "office",
  },
  tools: [
    "search_knowledge",
    "book_appointment",
    "capture_lead",
    "transfer_call",
  ],
  kbSeed: [],
  workflowEvents: [
    "lead.captured",
    "appointment.requested",
    "transfer.requested",
    "call.ended",
  ],
  businessFields: [
    { key: "businessName", label: "Firm name", type: "text", required: true },
    { key: "address", label: "Address", type: "text", required: true },
    { key: "phone", label: "Main phone (for transfers)", type: "phone", required: true },
    { key: "hours", label: "Hours of operation", type: "textarea", required: true },
    { key: "attorneys", label: "Attorneys and their practice areas (one per line)", type: "list", required: true, placeholder: "Sara Lopez — Family law\nMichael Chen — Personal injury" },
    { key: "practiceAreas", label: "Practice areas the firm handles", type: "list", required: true, placeholder: "Family law\nEstate planning\nPersonal injury\nCriminal defense" },
    { key: "doesNotHandle", label: "Practice areas the firm does NOT handle (so the agent can decline gracefully)", type: "list", required: false },
    { key: "consultationFee", label: "Initial consultation fee or policy", type: "textarea", required: false, placeholder: "Free 15-minute phone consultation, then $300/hour." },
    { key: "transferNumber", label: "Phone number for human transfer", type: "phone", required: true },
  ],
  llm: {
    provider: "openai",
    model: "gpt-4o-mini",
    temperature: 0.2,
  },
};

export const REAL_ESTATE_TEMPLATE: TemplateSpec = {
  schemaVersion: "1.0",
  industry: "real_estate",
  systemPromptBlocks: [
    "receptionist_role",
    "conversation_etiquette",
    "safety_general",
    "realestate_domain",
    "lead_capture_etiquette",
    "booking_etiquette",
    "transfer_etiquette",
  ],
  voice: {
    provider: "vapi",
    // voiceId omitted — defaults to the verified ElevenLabs Rachel GUID in vapi-client.ts.
    firstMessage:
      "Hi, thanks for calling {{businessName}}. Are you calling about a property or looking to list?",
    endCallMessage: "Thanks for calling, talk soon.",
    maxCallDuration: 600,
    backgroundSound: "office",
  },
  tools: [
    "search_knowledge",
    "capture_lead",
    "book_appointment",
    "transfer_call",
  ],
  kbSeed: [],
  workflowEvents: [
    "lead.captured",
    "appointment.requested",
    "transfer.requested",
    "call.ended",
  ],
  businessFields: [
    { key: "businessName", label: "Agency name", type: "text", required: true },
    { key: "address", label: "Office address", type: "text", required: true },
    { key: "phone", label: "Main phone (for transfers)", type: "phone", required: true },
    { key: "hours", label: "Hours of operation", type: "textarea", required: true },
    { key: "agents", label: "Agents and their specializations (one per line)", type: "list", required: true, placeholder: "Priya Singh — Residential, downtown\nMark Davis — Commercial" },
    { key: "serviceAreas", label: "Service areas (cities, neighborhoods)", type: "list", required: true },
    { key: "specializations", label: "Specializations", type: "list", required: false, placeholder: "Luxury\nFirst-time buyers\nInvestment properties" },
    { key: "listingsUrl", label: "URL where active listings can be found", type: "url", required: false },
    { key: "transferNumber", label: "Phone number for human transfer", type: "phone", required: true },
  ],
  llm: {
    provider: "openai",
    model: "gpt-4o-mini",
    temperature: 0.4,
  },
};

export const SEED_TEMPLATES: Array<{
  name: string;
  version: string;
  spec: TemplateSpec;
}> = [
  { name: "Dental Clinic Receptionist", version: "1.0.0", spec: DENTAL_TEMPLATE },
  { name: "Salon & Spa Receptionist", version: "1.0.0", spec: SALON_TEMPLATE },
  { name: "Law Firm Intake", version: "1.0.0", spec: LAW_TEMPLATE },
  { name: "Real Estate Lead Capture", version: "1.0.0", spec: REAL_ESTATE_TEMPLATE },
];
