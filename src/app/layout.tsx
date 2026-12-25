import "./globals.css";
export const metadata = {
  title: "School Manager Pro",
  description: "Gestion d'etablissement scolaire",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "School Manager" },
  icons: { apple: "/icons/icon-192.png" },
};
export const viewport = { themeColor: "#1d4ed8", width: "device-width", initialScale: 1 };
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        {children}
        <script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))}" }} />
      </body>
    </html>
  );
}