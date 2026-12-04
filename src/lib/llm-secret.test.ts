import { afterEach, describe, expect, it } from "vitest";
import { decryptLlmToken, encryptLlmToken } from "./llm-secret";

const originalSessionSecret = process.env.SESSION_SECRET;

afterEach(() => {
  if (originalSessionSecret === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = originalSessionSecret;
});

describe("LLM token encryption", () => {
  it("round-trips tokens with authenticated encryption", () => {
    process.env.SESSION_SECRET = "unit-test-session-secret";
    const token = "test-token-not-real";

    expect(decryptLlmToken(encryptLlmToken(token))).toBe(token);
  });

  it("rejects modified ciphertext", () => {
    process.env.SESSION_SECRET = "unit-test-session-secret";
    const encrypted = encryptLlmToken("test-token-not-real");
    const parts = encrypted.split(":");
    parts[3] = "AA";

    expect(() => decryptLlmToken(parts.join(":"))).toThrow();
  });
});