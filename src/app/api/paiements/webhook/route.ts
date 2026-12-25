import { NextResponse } from "next/server";
import { z } from "zod";
import { platformDb } from "@/lib/platformDb";
import { confirmPayment, verifyWebhook } from "@/lib/billing";

const event = z.object({ eventId: z.string().min(1).max(100), reference: z.string().max(100), amount: z.number().int().positive(), status: z.string() });

/** Seule cette notification serveur, signée, valide un paiement. À adapter au format du fournisseur choisi. */
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 10_000 || !verifyWebhook(body, req.headers.get("x-timestamp"), req.headers.get("x-signature"), process.env.PAYMENT_WEBHOOK_SECRET))
    return new NextResponse("Signature invalide", { status: 401 });
  let e: z.infer<typeof event>;
  try { e = event.parse(JSON.parse(body)); } catch { return new NextResponse("Requête invalide", { status: 400 }); }
  if (e.status !== "PAID") return NextResponse.json({ result: "ignored" });
  const result = await confirmPayment(platformDb, e);
  return NextResponse.json({ result }, { status: result === "unknown" ? 404 : result === "amount_mismatch" ? 409 : 200 });
}
