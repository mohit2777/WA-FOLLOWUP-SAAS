import bcrypt from "bcryptjs";

const LOGIN_ID_PATTERN = /^[a-z0-9._-]{3,40}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeLoginId(value: string) {
  return value.trim().toLowerCase();
}

export function validateLoginId(value: string) {
  const normalized = normalizeLoginId(value);
  if (!LOGIN_ID_PATTERN.test(normalized)) {
    return {
      valid: false,
      error:
        "Login ID must be 3-40 characters and use only lowercase letters, numbers, dots, underscores, or hyphens.",
    } as const;
  }

  return { valid: true, loginId: normalized } as const;
}

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function validateEmailAddress(value: string) {
  const normalized = normalizeEmail(value);
  if (!EMAIL_PATTERN.test(normalized)) {
    return {
      valid: false,
      error: "Enter a valid email address.",
    } as const;
  }

  return { valid: true, email: normalized } as const;
}

export function validatePasswordStrength(password: string) {
  if (password.length < 8) {
    return {
      valid: false,
      error: "Password must be at least 8 characters.",
    } as const;
  }

  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      error: "Password must contain uppercase, lowercase, and a number.",
    } as const;
  }

  return { valid: true } as const;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}
