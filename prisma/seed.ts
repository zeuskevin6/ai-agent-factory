import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { SEED_TEMPLATES } from "../lib/templates/seed-data";

try {
  if (typeof process.loadEnvFile === "function") process.loadEnvFile(".env.local");
} catch { /* .env.local absent */ }

/**
 * Seeds the database with global industry templates.
 *
 * Run:  npm run db:seed
 *
 * Idempotent — re-running upserts each template's spec for the current version.
 * Bumping the version inside seed-data.ts creates a NEW row (history-preserving)
 * rather than overwriting the old one.
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");

  const adapter = new PrismaPg(connectionString);
  const db = new PrismaClient({ adapter });

  console.log(`Seeding ${SEED_TEMPLATES.length} global templates…`);

  for (const t of SEED_TEMPLATES) {
    const industry = t.spec.industry.toUpperCase() as
      | "DENTAL_CLINIC"
      | "SALON_SPA"
      | "LAW_FIRM"
      | "REAL_ESTATE"
      | "MEDICAL_PRACTICE"
      | "ACCOUNTING_FIRM"
      | "SMALL_BUSINESS"
      | "OTHER";

    // Look up an existing global template at this name+version, otherwise create.
    const existing = await db.template.findFirst({
      where: {
        isGlobal: true,
        name: t.name,
        version: t.version,
      },
    });

    if (existing) {
      await db.template.update({
        where: { id: existing.id },
        data: {
          industry,
          specJson: t.spec as unknown as object,
        },
      });
      console.log(`  · updated ${t.name} v${t.version}`);
    } else {
      await db.template.create({
        data: {
          name: t.name,
          industry,
          version: t.version,
          isGlobal: true,
          workspaceId: null,
          specJson: t.spec as unknown as object,
        },
      });
      console.log(`  · created ${t.name} v${t.version}`);
    }
  }

  await db.$disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
