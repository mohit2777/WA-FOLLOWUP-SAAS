export type SafeImageFile = {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
};

export type KnowledgeSourceType = "PDF" | "CSV" | "TXT";

const TEXT_CONTROL_CHAR_LIMIT = 0.02;

export function sanitizeStoredFileName(fileName: string, fallback = "file") {
  const cleaned = fileName
    .replace(/[/\\]/g, "_")
    .replace(/\.\./g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 160);

  return cleaned || fallback;
}

export function normalizeFileNameExtension(
  fileName: string,
  extension: string,
  fallbackBase = "file"
) {
  const sanitized = sanitizeStoredFileName(fileName, fallbackBase);
  const withoutExtension = sanitized.replace(/\.[^.]*$/, "") || fallbackBase;

  return `${withoutExtension}.${extension}`;
}

export function inspectImageFileBuffer(buffer: Buffer): SafeImageFile | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", extension: "png" };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

export function inspectKnowledgeFile(input: {
  fileName: string;
  mimeType?: string;
  buffer: Buffer;
}): { sourceType: KnowledgeSourceType; mimeType: string } | null {
  const mimeType = (input.mimeType || "").toLowerCase();
  const fileName = input.fileName.toLowerCase();

  if (input.buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { sourceType: "PDF", mimeType: "application/pdf" };
  }

  if (!isLikelyTextBuffer(input.buffer)) {
    return null;
  }

  if (
    mimeType === "text/csv" ||
    mimeType === "application/csv" ||
    mimeType === "application/vnd.ms-excel" ||
    fileName.endsWith(".csv")
  ) {
    return { sourceType: "CSV", mimeType: "text/csv" };
  }

  if (
    mimeType === "text/plain" ||
    mimeType === "text/markdown" ||
    fileName.endsWith(".txt") ||
    fileName.endsWith(".md")
  ) {
    return { sourceType: "TXT", mimeType: "text/plain" };
  }

  return null;
}

export function safeContentDispositionInline(fileName?: string | null) {
  if (!fileName) {
    return "inline";
  }

  const safeName = sanitizeStoredFileName(fileName, "download");
  return `inline; filename="${safeName}"`;
}

function isLikelyTextBuffer(buffer: Buffer) {
  if (buffer.length === 0 || buffer.includes(0)) {
    return false;
  }

  const sample = buffer.subarray(0, Math.min(buffer.length, 8192));
  let controlChars = 0;

  for (let index = 0; index < sample.length; index += 1) {
    const byte = sample[index];
    const isAllowedControl =
      byte === 0x09 || byte === 0x0a || byte === 0x0d;
    if (byte < 0x20 && !isAllowedControl) {
      controlChars += 1;
    }
  }

  return controlChars / sample.length <= TEXT_CONTROL_CHAR_LIMIT;
}
