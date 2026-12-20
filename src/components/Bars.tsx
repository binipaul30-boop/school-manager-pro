export default function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <section className="mt-8">
      <h2 className="mb-2 font-semibold">{title}</h2>
      <div className="space-y-2 rounded-lg border bg-white p-4 text-sm">
        {rows.map(([label, v]) => (
          <div key={label} className="flex items-center gap-2">
            <span className="w-20 shrink-0">{label}</span>
            <div className="flex-1"><div className="h-4 rounded bg-navy-700" style={{ width: `${(v / max) * 100}%` }} /></div>
            <b className="w-24 text-right">{v.toLocaleString("fr-FR")}</b>
          </div>
        ))}
        {!rows.length && <p className="text-slate-500">Aucune donnée.</p>}
      </div>
    </section>
  );
}
