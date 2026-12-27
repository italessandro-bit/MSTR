// Mostrato subito mentre la pagina successiva si carica.
export default function Caricamento() {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="Caricamento">
      <div className="h-7 w-40 rounded-lg bg-slate-200" />
      <div className="h-4 w-56 rounded bg-slate-200" />
      <div className="h-20 rounded-2xl bg-slate-200" />
      <div className="h-20 rounded-2xl bg-slate-200" />
      <div className="h-20 rounded-2xl bg-slate-200" />
    </div>
  );
}
