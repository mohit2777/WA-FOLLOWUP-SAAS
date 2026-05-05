import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const MANAGED_STORAGE_BUCKET_SPECS = {
  "knowledge-base": {
    public: true,
    fileSizeLimit: 10 * 1024 * 1024,
    allowedMimeTypes: [
      "application/pdf",
      "text/csv",
      "application/csv",
      "application/vnd.ms-excel",
      "text/plain",
    ],
  },
  "business-assets": {
    public: true,
    fileSizeLimit: 10 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "conversation-media": {
    public: true,
    fileSizeLimit: 25 * 1024 * 1024,
    allowedMimeTypes: [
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
    ],
  },
} as const;

export type ManagedStorageBucketName =
  keyof typeof MANAGED_STORAGE_BUCKET_SPECS;

type ManagedStorageBucketStatus = {
  exists: boolean;
  public: boolean;
  fileSizeLimit: number | null;
  allowedMimeTypes: string[] | null;
};

type StorageBucketEnsureCache = Map<string, Promise<void>>;

declare global {
  // eslint-disable-next-line no-var
  var __leadflowSupabaseBucketEnsureCache:
    | StorageBucketEnsureCache
    | undefined;
}

export function getSupabaseServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Supabase Storage requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey);
}

export async function ensureManagedStorageBucket(
  bucketName: ManagedStorageBucketName,
  client = getSupabaseServiceClient()
) {
  const cacheKey = `${process.env.NEXT_PUBLIC_SUPABASE_URL || "unknown"}:${bucketName}`;
  const cache = getEnsureCache();
  const existing = cache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const ensurePromise = ensureManagedStorageBucketInner(bucketName, client).catch(
    (error) => {
      cache.delete(cacheKey);
      throw error;
    }
  );

  cache.set(cacheKey, ensurePromise);
  return ensurePromise;
}

export async function inspectManagedStorageBucket(
  bucketName: ManagedStorageBucketName,
  client = getSupabaseServiceClient()
): Promise<ManagedStorageBucketStatus> {
  const { data, error } = await client.storage.getBucket(bucketName);

  if (error) {
    if (isBucketMissingError(error)) {
      return {
        exists: false,
        public: false,
        fileSizeLimit: null,
        allowedMimeTypes: null,
      };
    }

    throw new Error(
      `Failed to inspect Supabase Storage bucket "${bucketName}": ${error.message}`
    );
  }

  return {
    exists: true,
    public: Boolean(data.public),
    fileSizeLimit:
      typeof data.file_size_limit === "number" ? data.file_size_limit : null,
    allowedMimeTypes: data.allowed_mime_types || null,
  };
}

async function ensureManagedStorageBucketInner(
  bucketName: ManagedStorageBucketName,
  client: SupabaseClient
) {
  const spec = MANAGED_STORAGE_BUCKET_SPECS[bucketName];
  const current = await inspectManagedStorageBucket(bucketName, client);

  if (!current.exists) {
    const { error } = await client.storage.createBucket(bucketName, {
      public: spec.public,
      fileSizeLimit: spec.fileSizeLimit,
      allowedMimeTypes: [...spec.allowedMimeTypes],
    });

    if (error && !isBucketAlreadyExistsError(error)) {
      throw new Error(
        `Failed to create Supabase Storage bucket "${bucketName}": ${error.message}`
      );
    }
  }

  const latest = current.exists
    ? current
    : await inspectManagedStorageBucket(bucketName, client);

  const needsVisibilityUpdate = latest.public !== spec.public;
  const needsSizeUpdate =
    latest.fileSizeLimit !== spec.fileSizeLimit;
  const needsMimeUpdate = !sameMimeTypeSet(
    latest.allowedMimeTypes,
    spec.allowedMimeTypes
  );

  if (!needsVisibilityUpdate && !needsSizeUpdate && !needsMimeUpdate) {
    return;
  }

  const { error } = await client.storage.updateBucket(bucketName, {
    public: spec.public,
    fileSizeLimit: spec.fileSizeLimit,
    allowedMimeTypes: [...spec.allowedMimeTypes],
  });

  if (error) {
    throw new Error(
      `Failed to configure Supabase Storage bucket "${bucketName}": ${error.message}`
    );
  }
}

function sameMimeTypeSet(
  current: string[] | null,
  expected: readonly string[]
) {
  if (!current) {
    return false;
  }

  if (current.length !== expected.length) {
    return false;
  }

  const currentSet = new Set(current);
  return expected.every((mimeType) => currentSet.has(mimeType));
}

function isBucketMissingError(error: { message?: string; status?: number }) {
  const message = (error.message || "").toLowerCase();
  return error.status === 404 || message.includes("bucket not found");
}

function isBucketAlreadyExistsError(error: { message?: string; status?: number }) {
  const message = (error.message || "").toLowerCase();
  return error.status === 409 || message.includes("already exists");
}

function getEnsureCache() {
  if (!globalThis.__leadflowSupabaseBucketEnsureCache) {
    globalThis.__leadflowSupabaseBucketEnsureCache = new Map();
  }

  return globalThis.__leadflowSupabaseBucketEnsureCache;
}
