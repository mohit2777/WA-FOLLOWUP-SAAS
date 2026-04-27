import { prisma } from "@/lib/db";
import { normalizeLoginId } from "@/lib/user-credentials";

function normalizeIdentifier(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "-");
}

export function getAdminLoginId() {
  return (
    process.env.ADMIN_LOGIN_ID ||
    process.env.ADMIN_USER_ID ||
    ""
  ).trim();
}

export function getNormalizedAdminLoginId() {
  const loginId = getAdminLoginId();
  return loginId ? normalizeLoginId(loginId) : "";
}

export function isReservedAdminLoginId(value: string) {
  const adminLoginId = getNormalizedAdminLoginId();
  return Boolean(adminLoginId) && normalizeLoginId(value) === adminLoginId;
}

export function getAdminPassword() {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

export function getAdminEmail() {
  const explicit = (process.env.ADMIN_EMAIL || "").trim();
  if (explicit) return explicit.toLowerCase();

  const loginId = getAdminLoginId();
  const normalized = loginId ? normalizeIdentifier(loginId) : "admin";
  return `${normalized}@leadflow.local`;
}

export function getAdminDisplayName() {
  return (process.env.ADMIN_DISPLAY_NAME || "LeadFlow Admin").trim();
}

export async function ensureAdminUser() {
  const email = getAdminEmail();
  const name = getAdminDisplayName();

  return prisma.user.upsert({
    where: { email },
    create: {
      email,
      name,
      isSuperAdmin: true,
      emailVerified: new Date(),
    },
    update: {
      name,
      isSuperAdmin: true,
      emailVerified: new Date(),
    },
    select: {
      id: true,
      email: true,
      name: true,
      isSuperAdmin: true,
    },
  });
}
