import { IconaPreparatore } from "@/components/icone-sport";
import {
  COLORE_ASSENTE,
  COLORE_PRESENTE,
  situazionePreparatore,
  TIPI_PREPARATORE,
  type PersonaPreparatore,
  type Preparatori,
  type StaffPreparatori,
  type TipoPreparatore,
} from "@/lib/preparatore";

// Un preparatore previsto: icona (verde se c'è, rossa se assente), il ruolo
// e, se si sa, chi è o chi lo sostituisce
export function StatoPreparatore({
  tipo,
  p,
  persone,
  dimensione = "h-4 w-4",
  conNomi = true,
}: {
  tipo: TipoPreparatore;
  p: Preparatori[TipoPreparatore];
  persone?: PersonaPreparatore[];
  dimensione?: string;
  conNomi?: boolean;
}) {
  const t = TIPI_PREPARATORE.find((x) => x.id === tipo)!;
  const s = situazionePreparatore(p, persone);
  if (!s.previsto) return null;
  const coperto = s.assente && s.sostituto;
  return (
    <span className="inline-flex items-center gap-1.5">
      <IconaPreparatore tipo={tipo} colore={s.assente && !coperto ? COLORE_ASSENTE : COLORE_PRESENTE} className={dimensione} />
      <span className={s.assente && !coperto ? "font-semibold text-red-700" : "text-slate-700"}>
        {t.nome}
        {s.assente ? (
          coperto ? (
            <>
              {" "}
              <span className="text-slate-500">
                · {conNomi && s.chi ? `${s.chi} assente, ` : "assente, "}sostituito da <b className="text-slate-800">{s.sostituto}</b>
              </span>
            </>
          ) : (
            <>
              {" "}
              <b>ASSENTE</b>
              {conNomi && s.chi ? <span className="font-normal"> ({s.chi})</span> : null}
            </>
          )
        ) : conNomi && s.chi ? (
          <span className="text-slate-500"> · {s.chi}</span>
        ) : null}
      </span>
    </span>
  );
}

// I preparatori previsti (quelli che non ci sono non si mostrano)
export function PreparatoriPrevisti({
  preparatori,
  staff,
  dimensione,
  className = "flex flex-wrap gap-x-3 gap-y-1 text-xs",
}: {
  preparatori: Preparatori;
  staff?: StaffPreparatori;
  dimensione?: string;
  className?: string;
}) {
  const previsti = TIPI_PREPARATORE.filter((t) => preparatori[t.id].presenza === "si");
  if (!previsti.length) return null;
  return (
    <span className={className}>
      {previsti.map((t) => (
        <StatoPreparatore key={t.id} tipo={t.id} p={preparatori[t.id]} persone={staff?.[t.id]} dimensione={dimensione} />
      ))}
    </span>
  );
}
