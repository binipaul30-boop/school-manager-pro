"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { uploadDocuments, type UploadState } from "@/app/(app)/examens/actions";
import { EXTS, INLINE_OK, MAX_FILE, MAX_FILES, extOf } from "@/lib/exams";

const kb = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + " Mo" : Math.ceil(n / 1024) + " Ko");
function Send({ n }: { n: number }) { const { pending } = useFormStatus(); return <button disabled={pending || !n} className="rounded bg-navy-700 px-4 py-2 text-white disabled:opacity-50">{pending ? "Import en cours…" : `Importer ${n || ""} fichier(s)`}</button>; }

export default function UploadBox({ examId }: { examId: string }) {
  const [state, action] = useFormState<UploadState, FormData>(uploadDocuments, undefined);
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]), [over, setOver] = useState(false), [warn, setWarn] = useState("");
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls]);
  useEffect(() => { if (state?.ok) { setFiles([]); if (input.current) input.current.value = ""; } }, [state]);

  function sync(list: File[]) { const dt = new DataTransfer(); list.forEach((f) => dt.items.add(f)); if (input.current) input.current.files = dt.files; setFiles(list); }
  function add(fl: FileList | null) {
    if (!fl) return; const next = [...files], bad: string[] = [];
    for (const f of Array.from(fl)) {
      if (!(EXTS as readonly string[]).includes(extOf(f.name))) bad.push(`${f.name} : format refusé`);
      else if (f.size > MAX_FILE) bad.push(`${f.name} : plus de ${MAX_FILE / 1048576} Mo`);
      else if (!next.some((m) => m.name === f.name && m.size === f.size)) next.push(f);
    }
    if (next.length > MAX_FILES) bad.push(`${MAX_FILES} fichiers maximum`);
    setWarn(bad.join(" · ")); sync(next.slice(0, MAX_FILES));
  }
  return (
    <form action={action} className="space-y-3 rounded-lg border bg-white p-4">
      <input type="hidden" name="examId" value={examId} />
      <div role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center text-sm ${over ? "border-navy-700 bg-sky-100" : "border-slate-300"}`}>
        Glissez vos fichiers ici, ou touchez pour les choisir (appareil photo et fichiers du téléphone acceptés)<br />
        <span className="text-xs text-slate-500">PDF, Word, Excel, PowerPoint, JPG, PNG · {MAX_FILE / 1048576} Mo maximum par fichier · {MAX_FILES} fichiers maximum</span>
        <input ref={input} name="files" type="file" multiple hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,image/*" onChange={(e) => add(e.target.files)} />
      </div>
      {warn && <p role="alert" className="text-sm text-red-700">{warn}</p>}
      {state?.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded bg-green-50 p-3 text-sm text-green-800">{state.ok}</p>}
      {!!files.length && (
        <ul className="space-y-2 text-sm">{files.map((f, i) => { const ext = extOf(f.name), img = /^image\//.test(f.type);
          return (<li key={f.name + f.size} className="flex items-center gap-3 rounded border p-2">
            {img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={urls[i]} alt="" className="h-12 w-12 rounded object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded bg-slate-100 text-xs font-bold">{ext.toUpperCase()}</span>}
            <span className="min-w-0 flex-1 truncate">{f.name}<span className="ml-2 text-slate-500">{kb(f.size)}</span></span>
            {INLINE_OK.has(ext) ? <a href={urls[i]} target="_blank" rel="noopener" className="underline">Aperçu</a> : <span className="text-xs text-slate-400">Aperçu indisponible</span>}
            <button type="button" onClick={() => sync(files.filter((_, j) => j !== i))} className="text-red-700 underline">Retirer</button></li>); })}</ul>)}
      <Send n={files.length} />
    </form>
  );
}
