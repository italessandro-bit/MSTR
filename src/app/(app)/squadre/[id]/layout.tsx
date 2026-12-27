import { BarraSquadra } from "@/components/barra-squadra";

// Area della squadra: le pagine scorrono sopra la barra fissa in basso.
export default async function LayoutSquadra({ children, params }: LayoutProps<"/squadre/[id]">) {
  const { id } = await params;
  return (
    <>
      <div className="pb-16">{children}</div>
      <BarraSquadra squadraId={id} />
    </>
  );
}
