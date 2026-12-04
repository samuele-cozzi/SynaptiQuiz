import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const version = "v1";

function encryptionKey() {
  const secret = process.env.SESSION_SECRET ?? process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is required to encrypt LLM tokens.");
  }
  return createHash("sha256").update(`synaptiquiz:llm-token:${secret ?? "synaptiquiz-development-session-secret"}`).digest();
}

export function encryptLlmToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [version, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(":");
}

export function decryptLlmToken(encryptedToken: string) {
  const [storedVersion, iv, authTag, ciphertext, ...extra] = encryptedToken.split(":");
  if (storedVersion !== version || !iv || !authTag || !ciphertext || extra.length) {
    throw new Error("Unsupported or invalid encrypted LLM token.");
  }

  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(authTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}