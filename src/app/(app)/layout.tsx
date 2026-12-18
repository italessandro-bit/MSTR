import Link from "next/link";
import { caricaContesto } from "@/lib/contesto";
import { esci } from "@/app/login/azioni";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const ctx = await caricaContesto();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="text-lg font-black tracking-tight text-emerald-700">MSTR</span>
            {ctx.societa ? (
              <span className="truncate text-sm text-slate-600">{ctx.societa.nome}</span>
            ) : null}
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {ctx.societa ? (
              <>
                <Link href="/" className="rounded-lg px-2 py-1.5 font-medium text-slate-700 hover:bg-slate-100">
                  Squadre
                </Link>
                <Link
                  href="/persone"
                  className="rounded-lg px-2 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Persone
                </Link>
              </>
            ) : null}
            <form action={esci}>
              <button className="rounded-lg px-2 py-1.5 font-medium text-slate-500 hover:bg-slate-100">
                Esci
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5 pb-24">
        {ctx.erroreDb ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">L&apos;app non riesce a leggere i dati dal database.</p>
            <p className="mt-1">Manda questo messaggio a chi segue lo sviluppo:</p>
            <p className="mt-2 break-words font-mono text-xs">{ctx.erroreDb}</p>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
