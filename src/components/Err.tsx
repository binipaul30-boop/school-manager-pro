export default function Err({ msg }: { msg?: string }) {
  return msg ? <p role="alert" className="mb-3 rounded bg-red-50 p-3 text-sm text-red-700">{msg}</p> : null;
}
