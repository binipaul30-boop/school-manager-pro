"use client";
import { useFormStatus } from "react-dom";
/** Bouton qui se désactive pendant l'envoi : évite le double clic, donc le double encaissement. */
export default function SubmitOnce({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={`${className ?? ""} disabled:opacity-50`}>{pending ? "Enregistrement…" : children}</button>;
}
