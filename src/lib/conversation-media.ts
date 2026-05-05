import { mkdir, readFile, writeFile } from "fs/promises";
import crypto from "crypto";
import os from "os";
import path from "path";

import {
  getDurableStorageRequirementMessage,
  isStrictProductionStorageMode,
} from "@/lib/storage-safety";
import {
  ensureManagedStorageBucket,
  getSupabaseServiceClient,
} from "@/lib/supabase-storage";
import { sanitizeStoredFileName } from "@/lib/upload-validation";

const LOCAL_SCHEME = "conversation-media://";

export type ConversationMediaKind = "image" | "video" | "audio" | "document";

export type StoredConversationMedia = {
  kind: ConversationMediaKind;
  fileName: string;
  mimeType: string;
  size: number;
  publicUrl: string;
  storageUrl: string;
  storagePath: string;
};

export type MediaRule = {
  kind: ConversationMediaKind;
  maxBytes: number;
};

const MB = 1024 * 1024;
export const CONVERSATION_MEDIA_MAX_FILES = 5;
export const CONVERSATION_MEDIA_ACCEPT = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/3gpp",
  "audio/aac",
  "audio/mp4",
  "audio/mpeg",
  "audio/amr",
  "audio/ogg",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
].join(",");

const MIME_RULES: Record<string, MediaRule> = {
  "image/jpeg": { kind: "image", maxBytes: 5 * MB },
  "image/png": { kind: "image", maxBytes: 5 * MB },
  "image/webp": { kind: "image", maxBytes: 5 * MB },
  "video/mp4": { kind: "video", maxBytes: 16 * MB },
  "video/3gpp": { kind: "video", maxBytes: 16 * MB },
  "audio/aac": { kind: "audio", maxBytes: 16 * MB },
  "audio/mp4": { kind: "audio", maxBytes: 16 * MB },
  "audio/mpeg": { kind: "audio", maxBytes: 16 * MB },
  "audio/amr": { kind: "audio", maxBytes: 16 * MB },
  "audio/ogg": { kind: "audio", maxBytes: 16 * MB },
  "application/pdf": { kind: "document", maxBytes: 25 * MB },
  "text/plain": { kind: "document", maxBytes: 25 * MB },
  "text/csv": { kind: "document", maxBytes: 25 * MB },
  "application/csv": { kind: "document", maxBytes: 25 * MB },
  "application/msword": { kind: "document", maxBytes: 25 * MB },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    kind: "document",
    maxBytes: 25 * MB,
  },
  "application/vnd.ms-excel": { kind: "document", maxBytes: 25 * MB },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    kind: "document",
    maxBytes: 25 * MB,
  },
  "application/vnd.ms-powerpoint": { kind: "document", maxBytes: 25 * MB },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    kind: "document",
    maxBytes: 25 * MB,
  },
};

function getLocalStorageRoot() {
  if (process.env.LOCAL_STORAGE_ROOT) {
    return path.join(process.env.LOCAL_STORAGE_ROOT, "conversation-media");
  }

  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "leadflow", "conversation-media");
  }

  return path.join(process.cwd(), "storage", "conversation-media");
}

function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function hasSupabaseStorageConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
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
    throw new Error("Invalid conversation-media storage path.");
  }

  return normalized;
}

function resolveAbsolutePath(relativePath: string) {
  const normalized = normalizeRelativePath(relativePath);
  const root = path.resolve(getLocalStorageRoot());
  const absolutePath = path.resolve(root, ...normalized.split("/"));

  if (absolutePath !== root && !absolutePath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Conversation-media storage path escapes the configured root.");
  }

  return absolutePath;
}

function toLocalConversationMediaUrl(relativePath: string) {
  return `${LOCAL_SCHEME}${normalizeRelativePath(relativePath)}`;
}

function toPublicLocalConversationMediaUrl(relativePath: string) {
  const encoded = normalizeRelativePath(relativePath)
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${getAppBaseUrl()}/api/conversations/media/${encoded}`;
}

export function getConversationMediaRule(mimeType: string): MediaRule | null {
  return MIME_RULES[mimeType.toLowerCase()] || null;
}

export function validateConversationMediaFile(input: {
  fileName: string;
  mimeType: string;
  size: number;
}) {
  const rule = getConversationMediaRule(input.mimeType);
  if (!rule) {
    throw new Error(
      `${input.fileName || "File"} is not a supported WhatsApp media type.`
    );
  }

  if (input.size <= 0) {
    throw new Error(`${input.fileName || "File"} is empty.`);
  }

  if (input.size > rule.maxBytes) {
    throw new Error(
      `${input.fileName || "File"} is too large for WhatsApp ${rule.kind} messages.`
    );
  }

  return rule;
}

export async function saveConversationMediaFile(input: {
  workspaceId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<StoredConversationMedia> {
  const rule = validateConversationMediaFile({
    fileName: input.fileName,
    mimeType: input.mimeType,
    size: input.buffer.byteLength,
  });
  const safeFileName = sanitizeStoredFileName(input.fileName, "media");
  const storagePath = [
    input.workspaceId,
    `${Date.now()}-${crypto.randomBytes(10).toString("hex")}-${safeFileName}`,
  ].join("/");

  if (hasSupabaseStorageConfig()) {
    const supabase = getSupabaseServiceClient();
    await ensureManagedStorageBucket("conversation-media", supabase);
    const { error } = await supabase.storage
      .from("conversation-media")
      .upload(storagePath, input.buffer, {
        contentType: input.mimeType,
        upsert: false,
      });

    if (!error) {
      const { data } = supabase.storage
        .from("conversation-media")
        .getPublicUrl(storagePath);

      return {
        kind: rule.kind,
        fileName: safeFileName,
        mimeType: input.mimeType,
        size: input.buffer.byteLength,
        publicUrl: data.publicUrl,
        storageUrl: data.publicUrl,
        storagePath,
      };
    }

    if (isStrictProductionStorageMode()) {
      throw new Error(
        `Manual media upload to Supabase Storage failed: ${error.message}`
      );
    }
  } else if (isStrictProductionStorageMode()) {
    throw new Error(
      getDurableStorageRequirementMessage("Manual conversation media uploads")
    );
  }

  const absolutePath = resolveAbsolutePath(storagePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, input.buffer);

  return {
    kind: rule.kind,
    fileName: safeFileName,
    mimeType: input.mimeType,
    size: input.buffer.byteLength,
    publicUrl: toPublicLocalConversationMediaUrl(storagePath),
    storageUrl: toLocalConversationMediaUrl(storagePath),
    storagePath,
  };
}

export async function readConversationMediaFile(relativePath: string) {
  return readFile(resolveAbsolutePath(relativePath));
}
