import Link from "next/link";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Scheda } from "@/components/ui";
import { accedi, registrati } from "./azioni";

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const { modo } = await searchParams;
  const registrazione = modo === "registrazione";

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <p className="text-3xl font-black tracking-tight text-emerald-700">MSTR</p>
        <p className="mt-1 text-sm text-slate-600">Gestione dell&apos;attività sportiva</p>
      </div>
      <Scheda>
        <h1 className="mb-4 text-lg font-bold">{registrazione ? "Crea un account" : "Accedi"}</h1>
        <ModuloAzione
          key={registrazione ? "r" : "a"}
          azione={registrazione ? registrati : accedi}
          testoInvio={registrazione ? "Crea account" : "Accedi"}
        >
          <Campo etichetta="Email" name="email" type="email" autoComplete="email" required />
          <Campo
            etichetta="Password"
            name="password"
            type="password"
            autoComplete={registrazione ? "new-password" : "current-password"}
            minLength={registrazione ? 8 : undefined}
            required
          />
        </ModuloAzione>
      </Scheda>
      <p className="mt-4 text-center text-sm text-slate-600">
        {registrazione ? (
          <Link href="/login" className="font-semibold text-emerald-700">
            Hai già un account? Accedi
          </Link>
        ) : (
          <Link href="/login?modo=registrazione" className="font-semibold text-emerald-700">
            Non hai un account? Registrati
          </Link>
        )}
      </p>
    </main>
  );
}
