import { NextResponse, type NextRequest } from "next/server";
import { allowed, currentUser } from "@/lib/auth";
import { templateCsv, type ImportType } from "@/lib/import/columns";

export async function GET(req: NextRequest) {
  const u = await currentUser(), type = req.nextUrl.searchParams.get("type") as ImportType;
  if (!u) return new NextResponse("Unauthorized", { status: 401 });
  const ok = type === "students" ? await allowed(u, "students", "create") && await allowed(u, "enrollments", "create") : type === "teachers" ? await allowed(u, "teachers", "create") : type === "staff" ? await allowed(u, "staff", "create") : false;
  if (!ok) return new NextResponse("Forbidden", { status: 403 });
  return new NextResponse(templateCsv(type), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="modele-import-${type}.csv"` } });
}
