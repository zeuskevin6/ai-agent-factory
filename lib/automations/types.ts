import { z } from "zod";

export const AUTOMATION_TRIGGERS = [
  "LEAD_CAPTURED",
  "APPOINTMENT_REQUESTED",
  "APPOINTMENT_CONFIRMED",
  "CALL_ENDED",
  "MESSAGE_RECEIVED",
  "CONVERSATION_ENDED",
  "KB_UPDATED",
  "SCHEDULE",
  "WEBHOOK",
] as const;

export const ACTION_TYPES = [
  "SEND_EMAIL",
  "SEND_SMS",
  "SEND_WHATSAPP",
  "HTTP_REQUEST",
  "GOOGLE_SHEETS_APPEND",
  "SLACK_NOTIFY",
  "CRM_UPSERT",
  "CALENDAR_BOOK",
  "WAIT",
  "TAG_CUSTOMER",
  "FORWARD_TO_N8N",
] as const;

export type ActionType = (typeof ACTION_TYPES)[number];
export type TriggerType = (typeof AUTOMATION_TRIGGERS)[number];

export const ActionStepSchema = z.object({
  type: z.enum(ACTION_TYPES),
  label: z.string().optional(),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const ActionsSchema = z.array(ActionStepSchema);

export type ActionStep = z.infer<typeof ActionStepSchema>;
