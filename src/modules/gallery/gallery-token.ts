import "server-only";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { galleryEncryptionKey } from "@/server/env";

export function createGalleryToken(weddingId: string) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", galleryEncryptionKey(), iv);
  // Bind the sealed value to this wedding so records cannot be swapped.
  cipher.setAAD(Buffer.from(weddingId));
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const encryptedToken = ["v1", iv.toString("base64url"), ciphertext.toString("base64url"),
    cipher.getAuthTag().toString("base64url")].join(".");
  return { tokenHash, encryptedToken };
}
