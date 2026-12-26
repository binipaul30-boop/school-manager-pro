/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "frame-src 'self' blob:", "object-src 'self' blob:", "connect-src 'self'",
  "frame-ancestors 'self'", "base-uri 'self'", "form-action 'self'",
].join("; ");
const headers = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
// Les téléversements de sujets passent par des actions serveur : limite relevée (4 fichiers de 15 Mo ≈ marge incluse).
module.exports = {
  poweredByHeader: false,
  output: "standalone",
  serverExternalPackages: ["@node-rs/argon2"], // module natif (Argon2id) : chargé tel quel côté serveur
  experimental: { serverActions: { bodySizeLimit: "70mb" } },
  // Les routes de documents gardent leur propre CSP « sandbox ».
  headers: async () => [{ source: "/((?!api/exams/documents).*)", headers }],
};
