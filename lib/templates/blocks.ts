import fs from "fs";
import path from "path";

const BLOCKS_DIR = path.join(process.cwd(), "lib", "templates", "prompt-blocks");

let cache: Record<string, string> | null = null;

/**
 * Loads all prompt blocks from disk into an in-memory map keyed by filename
 * (without the .md extension). Cached after the first call in production
 * only — in dev, each call re-reads the directory so edits to .md files
 * are picked up without a server restart.
 *
 * Block files live in lib/templates/prompt-blocks/<name>.md.
 * A template spec references blocks by name in `systemPromptBlocks`.
 */
export function loadPromptBlocks(): Record<string, string> {
  if (cache && process.env.NODE_ENV === "production") return cache;

  const entries = fs.readdirSync(BLOCKS_DIR);
  const blocks: Record<string, string> = {};

  for (const entry of entries) {
    if (!entry.endsWith(".md")) continue;
    const key = entry.replace(/\.md$/, "");
    const filePath = path.join(BLOCKS_DIR, entry);
    blocks[key] = fs.readFileSync(filePath, "utf-8").trim();
  }

  if (process.env.NODE_ENV === "production") cache = blocks;
  return blocks;
}

/**
 * Resolves only the blocks named by a template spec, in order.
 * Throws if a referenced block is missing — fail loud at deploy time.
 */
export function resolveBlocksForTemplate(blockNames: string[]): Record<string, string> {
  const all = loadPromptBlocks();
  const resolved: Record<string, string> = {};

  for (const name of blockNames) {
    if (!(name in all)) {
      throw new Error(
        `Prompt block "${name}" not found in lib/templates/prompt-blocks/. ` +
          `Available: ${Object.keys(all).join(", ")}`
      );
    }
    resolved[name] = all[name];
  }

  return resolved;
}
