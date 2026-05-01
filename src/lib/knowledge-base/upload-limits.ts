export const MAX_KNOWLEDGE_BASE_FILE_BYTES = 10 * 1024 * 1024;

// Keep headroom under Vercel's request-body cap for multipart and JSON overhead.
export const MAX_VERCEL_SAFE_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_BROWSER_PDF_SOURCE_BYTES = 25 * 1024 * 1024;
export const MAX_BROWSER_PDF_TEXT_FALLBACK_BYTES = 3_500_000;
