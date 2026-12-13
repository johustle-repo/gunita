import { describe, expect, it } from "vitest";
import { isValidPublicId } from "./public-id";

describe("public id shape", () => {
  it("accepts 22 base64url characters only", () => {
    expect(isValidPublicId("k7m2x9q4AbCdEfGh_-1234")).toBe(true);
    expect(isValidPublicId("demo")).toBe(false);
    expect(isValidPublicId("../../etc/passwd")).toBe(false);
    expect(isValidPublicId("k7m2x9q4AbCdEfGh_-12345")).toBe(false);
  });
});
