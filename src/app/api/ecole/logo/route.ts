import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { sessionContext } from "@/lib/session";
import { schoolDir } from "@/lib/storage";

export async function GET() {
  const school = (await sessionContext())?.school;
  if (!school?.logoPath) return new NextResponse("Not found", { status: 404 });
  try {
    const buf = await readFile(path.join(schoolDir(school.id, "logo"), path.basename(school.logoPath)));
    return new NextResponse(buf, { headers: { "Content-Type": school.logoPath.endsWith(".png") ? "image/png" : "image/jpeg", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
  } catch { return new NextResponse("Not found", { status: 404 }); }
}
