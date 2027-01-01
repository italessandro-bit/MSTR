"use client";

import { useEffect, useState } from "react";
import { clientBrowser } from "@/lib/supabase/browser";
import type { Collegamento } from "@/lib/seduta";

// Link e immagini di un esercizio, in sola lettura
export function VediAllegati({ link, immagini }: { link: Collegamento[]; immagini: string[] }) {
  const [url, setUrl] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!immagini.length) return;
    let vivo = true;
    clientBrowser()
      .storage.from("esercizi")
      .createSignedUrls(immagini, 3600)
      .then(({ data }: { data: { path: string | null; signedUrl: string }[] | null }) => {
        if (vivo && data) setUrl(Object.fromEntries(data.filter((d) => d.path).map((d) => [d.path!, d.signedUrl])));
      });
    return () => {
      vivo = false;
    };
  }, [immagini]);
  if (!link.length && !immagini.length) return null;
  return (
    <div className="mt-2 space-y-2">
      {link.length ? (
        <ul className="space-y-1">
          {link.map((l, i) => (
            <li key={i}>
              <a href={l.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-emerald-700 underline">
                {/youtube\.com|youtu\.be/.test(l.url) ? "▶️ " : "🔗 "}
                {l.titolo || l.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {immagini.length ? (
        <div className="flex flex-wrap gap-1.5">
          {immagini.map((p) =>
            url[p] ? (
              <a key={p} href={url[p]} target="_blank" rel="noreferrer" className="block h-24 w-24 overflow-hidden rounded-lg border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url[p]} alt="" className="h-full w-full object-cover" />
              </a>
            ) : (
              <span key={p} className="h-24 w-24 rounded-lg bg-slate-100" />
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
