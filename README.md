# MSTR

Piattaforma per la gestione dell'attività sportiva delle società calcistiche giovanili.

Stato attuale: **Modulo 1, primo passo**. Squadre, rosa, staff e anagrafica delle persone, con storico delle appartenenze.

## Com'è fatta

| Parte | Tecnologia |
| --- | --- |
| App (telefono, tablet, computer) | Next.js 16 + React, TypeScript, Tailwind CSS |
| Database, accessi | Supabase (PostgreSQL, regione UE) |
| Pubblicazione | Vercel |

Cartelle principali:

- `src/app` – le schermate (login, squadre, rosa, staff, persone)
- `src/lib` – accesso al database, traduzione degli errori, formattazione
- `supabase/migrations` – la struttura del database, una migrazione per ogni passo
- `supabase/tests` – le prove automatiche del database

## Regole fondamentali del database

- Ogni dato appartiene a una società; la sicurezza per riga (RLS) impedisce di vedere i dati di altre società.
- Le persone sono separate dagli account e dalle squadre.
- L'**appartenenza** a una squadra ha una data di inizio e una di fine: uscite e trasferimenti chiudono un periodo, non cancellano nulla.
- Un giocatore ha al massimo una squadra **principale** alla volta; può averne altre come **secondarie**.
- Non esiste la cancellazione: ogni modifica finisce nel registro modifiche.

## Configurazione (una sola volta)

1. Nel progetto Supabase apri **SQL Editor**, incolla il contenuto di `supabase/migrations/0001_modulo1_fondamenta.sql` ed esegui.
2. In **Authentication → Sign In / Providers → Email** disattiva "Confirm email" (fase pilota).
3. Importa il repository su Vercel: non servono variabili d'ambiente, i valori pubblici di Supabase sono in `src/lib/supabase/config.ts`.
4. Apri l'app, crea il tuo account, configura società e squadra.
5. Torna su Supabase e disattiva **Allow new users to sign up**, così nessun altro può registrarsi.

## Sviluppo in locale

```bash
npm install
npm run dev
```
