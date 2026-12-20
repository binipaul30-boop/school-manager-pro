"use client";
export default function PrintButton({ label = "Imprimer la fiche" }: { label?: string }) {
  return <button type="button" onClick={() => window.print()} className="rounded border px-3 py-2 text-sm print:hidden">{label}</button>;
}
