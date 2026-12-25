import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Première barrière (session valide). Les droits fins sont vérifiés côté serveur dans chaque page/action.
export async function middleware(req: NextRequest) {
  const t = req.cookies.get("smp_session")?.value;
  try {
    if (!t) throw 0;
    await jwtVerify(t, new TextEncoder().encode(process.env.SESSION_SECRET!));
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}
export const config = { matcher: ["/((?!login|privacy-policy|terms|api/paiements/webhook|api/sante|_next|favicon.ico).*)"] };
