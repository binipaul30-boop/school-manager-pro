import Link from "next/link";
export default function FinanceTabs({ current }: { current: "bord" | "caisse" | "depenses" }) {
  const t = [["bord", "/finances", "Tableau de bord"], ["caisse", "/finances/caisse", "Journal de caisse"], ["depenses", "/finances/depenses", "Dépenses"]] as const;
  return <nav className="mb-4 flex gap-2 text-sm print:hidden">{t.map(([k, h, l]) => <Link key={k} href={h} className={`rounded px-3 py-1.5 ${current === k ? "bg-navy-700 text-white" : "border"}`}>{l}</Link>)}</nav>;
}
