/**
 * x-forwarded-for est falsifiable : on ne le lit que derrière un proxy de confiance déclaré.
 * TRUSTED_PROXY_HOPS = nombre de proxys entre Internet et l'application (ex. 1 pour un seul nginx).
 */
export function clientIp(forwardedFor: string | null, hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0)): string | null {
  if (!forwardedFor || !Number.isInteger(hops) || hops < 1) return null;
  const chain = forwardedFor.split(",").map((x) => x.trim()).filter(Boolean);
  return chain[chain.length - hops] ?? null;
}
