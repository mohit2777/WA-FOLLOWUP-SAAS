import { mkdir, readFile, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import {
  getDurableStorageRequirementMessage,
  isStrictProductionStorageMode,
} from "@/lib/storage-safety";

const LOCAL_SCHEME = "local://";

function getLocalStorageRoot() {
  if (process.env.LOCAL_STORAGE_ROOT) {
    return process.env.LOCAL_STORAGE_ROOT;
  }

  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "leadflow", "knowledge-base");
  }

  return path.join(process.cwd(), "storage", "knowledge-base");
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
    throw new Error("Invalid knowledge-base storage path.");
  }

  return normalized;
}

function resolveAbsolutePath(relativePath: string) {
  const normalized = normalizeRelativePath(relativePath);
  const root = path.resolve(getLocalStorageRoot());
  const absolutePath = path.resolve(root, ...normalized.split("/"));

  if (absolutePath !== root && !absolutePath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Knowledge-base storage path escapes the configured root.");
  }

  return absolutePath;
}

export function hasSupabaseStorageConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function assertKnowledgeBaseStorageReady() {
  if (!hasSupabaseStorageConfig() && isStrictProductionStorageMode()) {
    throw new Error(
      getDurableStorageRequirementMessage("Knowledge-base uploads")
    );
  }
}

export function toLocalKnowledgeFileUrl(relativePath: string) {
  return `${LOCAL_SCHEME}${normalizeRelativePath(relativePath)}`;
}

export function isLocalKnowledgeFileUrl(fileUrl: string) {
  return fileUrl.startsWith(LOCAL_SCHEME);
}

export async function saveKnowledgeBaseFile(
  relativePath: string,
  buffer: Buffer
) {
  const absolutePath = resolveAbsolutePath(relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, buffer);

  return {
    fileUrl: toLocalKnowledgeFileUrl(relativePath),
    absolutePath,
  };
}

export async function readKnowledgeBaseFile(fileUrl: string) {
  if (isLocalKnowledgeFileUrl(fileUrl)) {
    const relativePath = fileUrl.slice(LOCAL_SCHEME.length);
    return readFile(resolveAbsolutePath(relativePath));
  }

  const response = await fetch(fileUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch knowledge document: ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}
