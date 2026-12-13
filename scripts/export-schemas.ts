/**
 * Writes the invitation content rules as JSON Schema for the PHP API.
 * Run after changing src/lib/invitation/schema.ts:  npm run schema:export
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { draftContentSchema, publishContentSchema } from "../src/lib/invitation/schema.ts";

export function exportedSchemas(): Record<string, unknown> {
  // "input" describes what a client may send: fields with defaults are optional.
  const opts = { io: "input", unrepresentable: "throw" } as const;
  return {
    "invitation-content.draft.json": z.toJSONSchema(draftContentSchema, opts),
    "invitation-content.publish.json": z.toJSONSchema(publishContentSchema, opts),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [name, schema] of Object.entries(exportedSchemas())) {
    const path = new URL(`../api/schema/${name}`, import.meta.url);
    writeFileSync(path, JSON.stringify(schema, null, 2) + "\n");
    console.log(`wrote api/schema/${name}`);
  }
}
