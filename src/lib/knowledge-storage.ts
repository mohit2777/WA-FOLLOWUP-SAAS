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
  return relativePath
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join("/");
}

function resolveAbsolutePath(relativePath: string) {
  const normalized = normalizeRelativePath(relativePath);
  return path.join(getLocalStorageRoot(), ...normalized.split("/"));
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
