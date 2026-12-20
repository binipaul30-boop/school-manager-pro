import { readFile } from "node:fs/promises";
import path from "node:path";
import { schoolDir } from "@/lib/storage";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canSeeStudent } from "@/lib/access";
import { db } from "@/lib/db";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
export async function GET(_: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u = await currentUser();
  if (!u || !(await canSeeStudent(u, params.id))) return new NextResponse("Not found", { status: 404 });
  const s = await db.student.findFirst({ where: { id: params.id, deletedAt: null }, select: { photoPath: true, schoolId: true } });
  if (!s?.photoPath) return new NextResponse("Not found", { status: 404 });
  try {
    const name = path.basename(s.photoPath); // pas de traversée de dossier
    const buf = await readFile(schoolDir(s.schoolId, "students", name));
    return new NextResponse(buf, { headers: { "Content-Type": TYPES[name.split(".").pop()!] ?? "application/octet-stream", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
  } catch { return new NextResponse("Not found", { status: 404 }); }
}
