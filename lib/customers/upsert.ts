import { db } from "@/lib/db";

type UpsertInput = {
  workspaceId: string;
  phone?: string | null;
  email?: string | null;
  whatsappId?: string | null;
  name?: string | null;
};

/**
 * Find-or-create a Customer for a given workspace by phone/email/whatsappId.
 * Used by Vapi + WhatsApp webhooks to thread incoming events to a stable identity.
 *
 * Lookup precedence: phone > whatsappId > email. First match wins.
 * If multiple identifiers are provided, the existing row gets filled in.
 */
export async function upsertCustomerByContact(input: UpsertInput) {
  const { workspaceId, phone, email, whatsappId, name } = input;

  if (!phone && !email && !whatsappId) {
    return null;
  }

  let existing = phone
    ? await db.customer.findFirst({ where: { workspaceId, phone } })
    : null;

  if (!existing && whatsappId) {
    existing = await db.customer.findFirst({ where: { workspaceId, whatsappId } });
  }

  if (!existing && email) {
    existing = await db.customer.findFirst({ where: { workspaceId, email } });
  }

  if (existing) {
    return db.customer.update({
      where: { id: existing.id },
      data: {
        phone: existing.phone ?? phone ?? null,
        email: existing.email ?? email ?? null,
        whatsappId: existing.whatsappId ?? whatsappId ?? null,
        name: existing.name ?? name ?? null,
        lastSeenAt: new Date(),
      },
    });
  }

  return db.customer.create({
    data: {
      workspaceId,
      phone: phone ?? null,
      email: email ?? null,
      whatsappId: whatsappId ?? null,
      name: name ?? null,
    },
  });
}
