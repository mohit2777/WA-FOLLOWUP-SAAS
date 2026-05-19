import { NextResponse } from "next/server";

import { readConversationMediaFile } from "@/lib/conversation-media";
import { safeContentDispositionInline } from "@/lib/upload-validation";

export const dynamic = "force-dynamic";

function guessContentType(fileName: string) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".3gp")) return "video/3gpp";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".aac")) return "audio/aac";
  if (lower.endsWith(".amr")) return "audio/amr";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".txt")) return "text/plain";
  return "application/octet-stream";
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  try {
    const relativePath = path.join("/");
    const fileName = path[path.length - 1] || "media";
    const buffer = await readConversationMediaFile(relativePath);

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": guessContentType(fileName),
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": safeContentDispositionInline(fileName),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }
}
