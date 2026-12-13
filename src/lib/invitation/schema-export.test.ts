import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exportedSchemas } from "../../../scripts/export-schemas.ts";

describe("PHP API schema files", () => {
  it("match the TypeScript rules (run `npm run schema:export` if this fails)", () => {
    for (const [name, schema] of Object.entries(exportedSchemas())) {
      const onDisk = JSON.parse(readFileSync(new URL(`../../../api/schema/${name}`, import.meta.url), "utf8"));
      expect(onDisk, name).toEqual(JSON.parse(JSON.stringify(schema)));
    }
  });
});
