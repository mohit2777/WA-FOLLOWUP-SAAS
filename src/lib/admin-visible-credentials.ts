import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getCredentialKey() {
  const secret = process.env.ADMIN_CREDENTIALS_SECRET || process.env.NEXTAUTH_SECRET;

  if (!secret) {
    throw new Error(
      "Missing ADMIN_CREDENTIALS_SECRET or NEXTAUTH_SECRET for admin credential encryption."
    );
  }

  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptAdminVisiblePassword(password: string) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getCredentialKey(), iv);
  const encrypted = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv, authTag, encrypted].map((value) => value.toString("base64url")).join(".");
}

export function decryptAdminVisiblePassword(ciphertext: string | null | undefined) {
  if (!ciphertext) {
    return null;
  }

  const [ivPart, authTagPart, encryptedPart] = ciphertext.split(".");
  if (!ivPart || !authTagPart || !encryptedPart) {
    return null;
  }

  try {
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      getCredentialKey(),
      Buffer.from(ivPart, "base64url")
    );
    decipher.setAuthTag(Buffer.from(authTagPart, "base64url"));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedPart, "base64url")),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
