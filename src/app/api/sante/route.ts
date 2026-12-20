import { NextResponse } from "next/server";
import { platformDb } from "@/lib/platformDb";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await platformDb.plan.count(); return NextResponse.json({ ok: true }); }
  catch { return NextResponse.json({ ok: false }, { status: 503 }); }
}
