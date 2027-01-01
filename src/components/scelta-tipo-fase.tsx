import type { Categoria } from "@/lib/categorie-lavoro";

// Tipo della fase (ne è anche il nome): bottoni a scelta singola nel modulo
export function SceltaTipoFase({ tipi, scelto }: { tipi: Categoria[]; scelto?: string | null }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">Tipo di fase</legend>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {tipi.map((t) => (
          <label
            key={t.id}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold has-[:checked]:border-slate-900 has-[:checked]:bg-slate-900 has-[:checked]:text-white"
          >
            <input type="radio" name="categoria_id" value={t.id} defaultChecked={t.id === scelto} required className="sr-only" />
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: t.colore }} />
            {t.nome}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
