import Link from "next/link";
export default function ScopeNav({ current, canSms, canRegistry }: { current: "bord" | "appel" | "registre" | "sms"; canSms: boolean; canRegistry: boolean }) {
  const t = [["bord", "/vie-scolaire", "Tableau de bord", true], ["appel", "/vie-scolaire/appel", "Appel en classe", true], ["registre", "/vie-scolaire/registre", "Registre", canRegistry], ["sms", "/vie-scolaire/sms", "Messages aux parents", canSms]] as const;
  return <nav className="mb-4 flex flex-wrap gap-2 text-sm print:hidden">{t.filter((x) => x[3]).map(([k, h, l]) => <Link key={k} href={h} className={`rounded px-3 py-1.5 ${current === k ? "bg-navy-700 text-white" : "border"}`}>{l}</Link>)}</nav>;
}
