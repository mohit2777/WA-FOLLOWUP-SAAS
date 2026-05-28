import { mkdir, readFile, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import {
  getDurableStorageRequirementMessage,
  isStrictProductionStorageMode,
} from "@/lib/storage-safety";

const LOCAL_SCHEME = "asset://";

function getLocalStorageRoot() {
  if (process.env.LOCAL_STORAGE_ROOT) {
    return path.join(process.env.LOCAL_STORAGE_ROOT, "business-assets");
  }

  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "leadflow", "business-assets");
  }

  return path.join(process.cwd(), "storage", "business-assets");
}

function normalizeRelativePath(relativePath: string) {
  const normalized = relativePath
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join("/");

  const segments = normalized.split("/").filter(Boolean);
  if (
    path.isAbsolute(relativePath) ||
    segments.length === 0 ||
    segments.some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error("Invalid business asset storage path.");
  }

  return normalized;
}

function resolveAbsolutePath(relativePath: string) {
  const normalized = normalizeRelativePath(relativePath);
  const root = path.resolve(getLocalStorageRoot());
  const absolutePath = path.resolve(root, ...normalized.split("/"));

  if (absolutePath !== root && !absolutePath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Business asset storage path escapes the configured root.");
  }

  return absolutePath;
}

export function toLocalBusinessAssetUrl(relativePath: string) {
  return `${LOCAL_SCHEME}${normalizeRelativePath(relativePath)}`;
}

export function isLocalBusinessAssetUrl(fileUrl: string) {
  return fileUrl.startsWith(LOCAL_SCHEME);
}

export function assertBusinessAssetStorageReady() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (isStrictProductionStorageMode()) {
      throw new Error(
        getDurableStorageRequirementMessage("Business-asset uploads")
      );
    }
  }
}

export async function saveBusinessAssetFile(relativePath: string, buffer: Buffer) {
  const absolutePath = resolveAbsolutePath(relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, buffer);

  return {
    fileUrl: toLocalBusinessAssetUrl(relativePath),
    absolutePath,
  };
}

export async function readBusinessAssetFile(fileUrl: string) {
  if (isLocalBusinessAssetUrl(fileUrl)) {
    const relativePath = fileUrl.slice(LOCAL_SCHEME.length);
    return readFile(resolveAbsolutePath(relativePath));
  }

  const response = await fetch(fileUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch business asset: ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

export async function deleteLocalBusinessAssetFile(fileUrl: string) {
  if (!isLocalBusinessAssetUrl(fileUrl)) {
    return false;
  }

  const relativePath = fileUrl.slice(LOCAL_SCHEME.length);
  await rm(resolveAbsolutePath(relativePath), { force: true });
  return true;
}
