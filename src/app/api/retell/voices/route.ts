import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// Retell built-in voice options (ElevenLabs voices available in Retell)
const RETELL_VOICES = [
  { id: "11labs-Adrian", name: "Adrian", gender: "Male", accent: "American" },
  { id: "11labs-Myra", name: "Myra", gender: "Female", accent: "American" },
  { id: "11labs-Rachel", name: "Rachel", gender: "Female", accent: "American" },
  { id: "11labs-Drew", name: "Drew", gender: "Male", accent: "American" },
  { id: "11labs-Clyde", name: "Clyde", gender: "Male", accent: "American" },
  { id: "11labs-Domi", name: "Domi", gender: "Female", accent: "American" },
  { id: "11labs-Dave", name: "Dave", gender: "Male", accent: "British" },
  { id: "11labs-Fin", name: "Fin", gender: "Male", accent: "Irish" },
  { id: "11labs-Sarah", name: "Sarah", gender: "Female", accent: "American" },
  { id: "11labs-Antoni", name: "Antoni", gender: "Male", accent: "American" },
  { id: "11labs-Thomas", name: "Thomas", gender: "Male", accent: "American" },
  { id: "11labs-Charlie", name: "Charlie", gender: "Male", accent: "Australian" },
  { id: "11labs-Emily", name: "Emily", gender: "Female", accent: "American" },
  { id: "11labs-Elli", name: "Elli", gender: "Female", accent: "American" },
  { id: "11labs-Callum", name: "Callum", gender: "Male", accent: "Transatlantic" },
  { id: "11labs-Jessica", name: "Jessica", gender: "Female", accent: "American" },
  { id: "11labs-Liam", name: "Liam", gender: "Male", accent: "American" },
  { id: "11labs-George", name: "George", gender: "Male", accent: "British" },
];

// GET /api/retell/voices — list available voices
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  });
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  return NextResponse.json({ voices: RETELL_VOICES });
}
