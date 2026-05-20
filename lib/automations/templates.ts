import type { ActionStep, TriggerType } from "./types";

export type AutomationTemplate = {
  key: string;
  name: string;
  description: string;
  industry: string[];
  trigger: TriggerType;
  actions: ActionStep[];
};

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  {
    key: "booking_confirmation",
    name: "Send booking confirmation SMS",
    description:
      "When a customer books an appointment, send them an SMS confirmation with the time and address.",
    industry: ["DENTAL_CLINIC", "SALON_SPA", "MEDICAL_PRACTICE", "OTHER"],
    trigger: "APPOINTMENT_CONFIRMED",
    actions: [
      {
        type: "SEND_SMS",
        label: "SMS the customer",
        config: {
          to: "{{customer.phone}}",
          body: "Hi {{customer.name}} — your appointment is confirmed for {{appointment.time}}. Reply STOP to cancel.",
        },
      },
    ],
  },
  {
    key: "lead_to_slack",
    name: "Post new leads to Slack",
    description:
      "Whenever the agent captures a lead, post the details to your team's Slack channel.",
    industry: ["LAW_FIRM", "REAL_ESTATE", "ACCOUNTING_FIRM", "OTHER"],
    trigger: "LEAD_CAPTURED",
    actions: [
      {
        type: "SLACK_NOTIFY",
        label: "Slack #leads",
        config: {
          webhookUrl: "",
          message:
            "🎯 New lead: {{customer.name}} ({{customer.phone}}). Source: {{agent.name}}. Notes: {{conversation.summary}}",
        },
      },
    ],
  },
  {
    key: "log_to_sheet",
    name: "Log every call to Google Sheets",
    description:
      "Append every completed call (caller, duration, outcome, summary) to a Google Sheet for reporting.",
    industry: ["DENTAL_CLINIC", "SALON_SPA", "LAW_FIRM", "REAL_ESTATE", "OTHER"],
    trigger: "CALL_ENDED",
    actions: [
      {
        type: "GOOGLE_SHEETS_APPEND",
        label: "Append row",
        config: {
          sheetId: "",
          tab: "Calls",
          row: [
            "{{conversation.startedAt}}",
            "{{customer.name}}",
            "{{customer.phone}}",
            "{{conversation.durationSec}}",
            "{{conversation.outcome}}",
            "{{conversation.summary}}",
          ],
        },
      },
    ],
  },
  {
    key: "reminder_24h",
    name: "24-hour appointment reminder",
    description:
      "When an appointment is booked, schedule an SMS reminder 24 hours before.",
    industry: ["DENTAL_CLINIC", "SALON_SPA", "MEDICAL_PRACTICE"],
    trigger: "APPOINTMENT_CONFIRMED",
    actions: [
      {
        type: "WAIT",
        label: "Wait until 24h before",
        config: { until: "{{appointment.time | minus 24h}}" },
      },
      {
        type: "SEND_SMS",
        label: "Reminder SMS",
        config: {
          to: "{{customer.phone}}",
          body: "Reminder: your appointment is tomorrow at {{appointment.time}}. Reply C to confirm or R to reschedule.",
        },
      },
    ],
  },
  {
    key: "missed_call_followup",
    name: "Follow up on missed calls",
    description:
      "If a call ends without a booking or resolved outcome, send a WhatsApp/SMS asking how the agent can help.",
    industry: ["DENTAL_CLINIC", "SALON_SPA", "LAW_FIRM", "REAL_ESTATE", "OTHER"],
    trigger: "CALL_ENDED",
    actions: [
      {
        type: "SEND_WHATSAPP",
        label: "WhatsApp follow-up",
        config: {
          to: "{{customer.phone}}",
          body: "Hi — looks like we got cut off. Was there something I can help with? Reply here anytime.",
          onlyIf: "conversation.outcome IN (MISSED, ABANDONED)",
        },
      },
    ],
  },
  {
    key: "crm_upsert",
    name: "Sync every customer to your CRM",
    description:
      "Whenever the agent talks to a customer (new or returning), upsert them in your CRM (HubSpot/Pipedrive/etc) via webhook.",
    industry: ["LAW_FIRM", "REAL_ESTATE", "ACCOUNTING_FIRM", "SMALL_BUSINESS", "OTHER"],
    trigger: "CONVERSATION_ENDED",
    actions: [
      {
        type: "CRM_UPSERT",
        label: "Upsert in CRM",
        config: {
          provider: "hubspot",
          webhookUrl: "",
          fields: {
            email: "{{customer.email}}",
            phone: "{{customer.phone}}",
            name: "{{customer.name}}",
            lastContact: "{{conversation.startedAt}}",
            source: "AI Agent ({{agent.name}})",
          },
        },
      },
    ],
  },
  {
    key: "calendar_book",
    name: "Auto-book Google Calendar",
    description:
      "When the agent confirms an appointment, create the event on your Google Calendar with the customer attached.",
    industry: ["DENTAL_CLINIC", "SALON_SPA", "MEDICAL_PRACTICE", "LAW_FIRM"],
    trigger: "APPOINTMENT_CONFIRMED",
    actions: [
      {
        type: "CALENDAR_BOOK",
        label: "Create calendar event",
        config: {
          provider: "google",
          calendarId: "",
          title: "{{appointment.service}} — {{customer.name}}",
          start: "{{appointment.time}}",
          durationMin: 30,
          attendees: ["{{customer.email}}"],
          notes: "{{conversation.summary}}",
        },
      },
    ],
  },
  {
    key: "weekly_recap",
    name: "Weekly performance email to client",
    description:
      "Every Monday at 9am, email the client a recap of last week (calls, bookings, leads, top customer questions).",
    industry: ["DENTAL_CLINIC", "SALON_SPA", "LAW_FIRM", "REAL_ESTATE", "OTHER"],
    trigger: "SCHEDULE",
    actions: [
      {
        type: "SEND_EMAIL",
        label: "Send recap email",
        config: {
          to: "{{workspace.contactEmail}}",
          subject: "Your AI agent — weekly recap",
          template: "weekly_recap",
        },
      },
    ],
  },
];

export function getTemplate(key: string): AutomationTemplate | undefined {
  return AUTOMATION_TEMPLATES.find((t) => t.key === key);
}

export function templatesForIndustry(industry: string): AutomationTemplate[] {
  return AUTOMATION_TEMPLATES.filter(
    (t) => t.industry.includes(industry) || t.industry.includes("OTHER")
  );
}
