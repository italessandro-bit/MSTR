"use client";

import { useEffect, useRef, useState } from "react";
import { clientBrowser } from "@/lib/supabase/browser";
import { MAX_IMMAGINI, MAX_LINK, type Collegamento } from "@/lib/seduta";

const classiInput = "block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900";

// Da dove viene un link (per l'icona)
function fonte(url: string) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    if (/youtube\.com|youtu\.be/.test(h)) return { icona: "▶️", nome: "YouTube" };
    if (/instagram\.com/.test(h)) return { icona: "📷", nome: "Instagram" };
    if (/tiktok\.com/.test(h)) return { icona: "🎵", nome: "TikTok" };
    if (/vimeo\.com/.test(h)) return { icona: "▶️", nome: "Vimeo" };
    return { icona: "🔗", nome: h };
  } catch {
    return { icona: "🔗", nome: url };
  }
}

// Link (siti, video) e immagini di un esercizio. Le immagini si caricano
// subito nello storage della società ("esercizi/<società>/<cartella>/...").
export function Allegati({
  societaId,
  cartella,
  link,
  onLink,
  immagini,
  onImmagini,
}: {
  societaId: string;
  cartella: string;
  link: Collegamento[];
  onLink: (l: Collegamento[]) => void;
  immagini: string[];
  onImmagini: (l: string[]) => void;
}) {
  const [nuovo, setNuovo] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [carico, setCarico] = useState(false);
  const [anteprime, setAnteprime] = useState<Record<string, string>>({});
  const file = useRef<HTMLInputElement>(null);

  // Indirizzi temporanei per vedere le immagini (il bucket è privato)
  useEffect(() => {
    const mancano = immagini.filter((p) => !anteprime[p]);
    if (!mancano.length) return;
    let vivo = true;
    clientBrowser()
      .storage.from("esercizi")
      .createSignedUrls(mancano, 3600)
      .then(({ data }: { data: { path: string | null; signedUrl: string }[] | null }) => {
        if (!vivo || !data) return;
        setAnteprime((a) => ({ ...a, ...Object.fromEntries(data.filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl])) }));
      });
    return () => {
      vivo = false;
    };
  }, [immagini, anteprime]);

  function aggiungiLink() {
    let url = nuovo.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try {
      new URL(url);
    } catch {
      setErrore("Link non valido.");
      return;
    }
    setErrore(null);
    onLink([...link, { url, titolo: "" }].slice(0, MAX_LINK));
    setNuovo("");
  }

  async function carica(elenco: FileList | null) {
    if (!elenco?.length) return;
    setErrore(null);
    setCarico(true);
    const nuove: string[] = [];
    for (const f of [...elenco].slice(0, MAX_IMMAGINI - immagini.length)) {
      if (!f.type.startsWith("image/")) continue;
      if (f.size > 8 * 1024 * 1024) {
        setErrore(`${f.name}: troppo grande (massimo 8 MB).`);
        continue;
      }
      const nome = f.name.replace(/[^\w.-]+/g, "_").slice(-60);
      const percorso = `${societaId}/${cartella}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${nome}`;
      const { error } = await clientBrowser().storage.from("esercizi").upload(percorso, f, { contentType: f.type });
      if (error) setErrore(`${f.name}: caricamento non riuscito (${error.message}).`);
      else nuove.push(percorso);
    }
    if (nuove.length) onImmagini([...immagini, ...nuove]);
    setCarico(false);
    if (file.current) file.current.value = "";
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
      <div>
        <p className="mb-1 text-xs font-bold text-slate-600">Link (siti, video YouTube…)</p>
        {link.length ? (
          <ul className="mb-1.5 space-y-1">
            {link.map((l, i) => {
              const f = fonte(l.url);
              return (
                <li key={i} className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 text-xs">
                  <span>{f.icona}</span>
                  <input
                    value={l.titolo}
                    onChange={(e) => onLink(link.map((x, j) => (j === i ? { ...x, titolo: e.target.value.slice(0, 80) } : x)))}
                    placeholder={f.nome}
                    className="min-w-0 flex-1 rounded border border-transparent px-1 py-0.5 hover:border-slate-200 focus:border-slate-300"
                    aria-label="Titolo del link"
                  />
                  <a href={l.url} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700">
                    Apri
                  </a>
                  <button type="button" onClick={() => onLink(link.filter((_, j) => j !== i))} className="px-1 font-bold text-red-700" aria-label="Togli link">
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        {link.length < MAX_LINK ? (
          <div className="flex gap-1.5">
            <input
              value={nuovo}
              onChange={(e) => setNuovo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  aggiungiLink();
                }
              }}
              inputMode="url"
              placeholder="Incolla un link"
              className={classiInput}
            />
            <button type="button" onClick={aggiungiLink} className="shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white">
              Aggiungi
            </button>
          </div>
        ) : null}
      </div>

      <div>
        <p className="mb-1 text-xs font-bold text-slate-600">Immagini</p>
        <div className="flex flex-wrap gap-1.5">
          {immagini.map((p) => (
            <div key={p} className="relative h-20 w-20 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {anteprime[p] ? (
                <a href={anteprime[p]} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={anteprime[p]} alt="" className="h-full w-full object-cover" />
                </a>
              ) : (
                <span className="flex h-full items-center justify-center text-[10px] text-slate-400">…</span>
              )}
              <button
                type="button"
                onClick={() => onImmagini(immagini.filter((x) => x !== p))}
                className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/70 text-[10px] font-bold text-white"
                aria-label="Togli immagine"
              >
                ✕
              </button>
            </div>
          ))}
          {immagini.length < MAX_IMMAGINI ? (
            <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white text-center text-[10px] font-semibold text-slate-500">
              <span className="text-xl">{carico ? "…" : "＋"}</span>
              {carico ? "Carico" : "Foto"}
              <input ref={file} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => carica(e.target.files)} disabled={carico} />
            </label>
          ) : null}
        </div>
      </div>
      {errore ? <p className="text-xs font-semibold text-red-700">{errore}</p> : null}
    </div>
  );
}
