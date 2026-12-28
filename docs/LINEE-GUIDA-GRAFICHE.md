# MSTR · Linee guida grafiche (tema "Numero di maglia", colori 100% del club)

Valgono per tutte le schermate esistenti e per tutto ciò che verrà.

### 1. Principi
- MSTR si riconosce da **caratteri, tagli obliqui, numeri grandi e maglie**. Il colore appartiene al club.
- Pochi colori: neutri più i due colori sociali. Un colore extra è ammesso solo se dà un'informazione.
- Molta identità dove si guarda (testate, punteggio), poca confusione dove si opera.

### 2. Colori
Il club sceglie solo **colore principale** e **colore secondario**. Tutto il resto è calcolato dall'app.

Neutri fissi:
- Sfondo `#FFFFFF`
- Testo `#101012`
- Testo secondario `#66666C`
- Linee `#DCDCE0`

Colori calcolati:
- **Testo sopra un colore:** bianco o `#111111`, quello con più contrasto.
- **Accento** (pulsante principale, numeri, collegamenti, selezioni): colore principale se ha contrasto almeno 3:1 sul bianco; altrimenti il secondario se ha almeno 3:1; altrimenti `#101012`. Il testo piccolo richiede 4,5:1: se l'accento non ci arriva, scuriscilo per quel testo.
- **Testata:** fondo colore principale, con una fascia o un filetto del secondario.
- **Barra in basso e secondo pulsante forte:** il più scuro tra i due colori sociali, mescolato con il 35% di nero; testo bianco. Voce attiva nel colore principale, oppure bianca se non si distingue (contrasto sotto 1,6:1).
- **Pulsanti secondari:** 14% di accento e 86% di bianco, testo `#101012`.
- **Fondo del campo:** 8% di accento e 92% di bianco, linee bianche.
- **Maglie:** colore principale. Se si confondono con il fondo, aggiungi un contorno scuro.

Segnali:
- Giallo `#FFCC00` solo per il cartellino giallo.
- Rosso `#B91C1C` solo per cartellino rosso, errori e azioni che eliminano, sempre con parola o icona. Le eliminazioni chiedono conferma e non usano mai il pulsante pieno (così non si confondono con un club rosso).
- Presenze: "? in dubbio" e "× assente" in grigio, con simbolo e parola; il presente non ha etichetta.
- Nessuna informazione affidata al solo colore.

**Club non ancora configurato:** testata e barra `#101012`, accento e maglie `#1F3BE0`.

### 3. Carattere
- **Barlow Condensed**, caricato con `next/font/google`.
- Titoli, punteggi, numeri di maglia, pulsanti: peso 800 corsivo, di norma in maiuscolo.
- Testi e moduli: peso 600, non corsivo, mai in maiuscolo per testi lunghi.
- Dimensioni: testo almeno 16 px, secondario almeno 14 px, pulsanti 22-25 px, titoli di testata circa 56 px, punteggio circa 100 px.
- I nomi lunghi di società e squadre vanno a capo o si riducono, senza tagliarsi.

### 4. Forme
- Angoli vivi: niente schede arrotondate e niente ombre.
- Testata con taglio obliquo: `clip-path: polygon(0 0, 100% 0, 100% 82%, 0 100%)`.
- Pulsanti di azione a parallelogramma: `clip-path: polygon(7% 0, 100% 0, 93% 100%, 0 100%)`. Alti almeno 48 px (62 px nel Bordocampo). Il testo non deve toccare i bordi obliqui. Il contorno di selezione da tastiera deve restare visibile (il `clip-path` lo taglia: mettilo su un contenitore).
- Elenchi a righe separate da una linea sottile, senza riquadri.
- Blocco della prossima attività: barra obliqua spessa nel colore secondario a sinistra (inclinazione -6°); se non si vede sul bianco, usa l'accento.

### 5. Elementi di riconoscimento
- **Marchio:** due barre inclinate seguite da "MSTR" in 800 corsivo.
- **Stemma del club:** in alto a destra nella testata, su riquadro bianco, mai deformato né ritagliato.
- **Numero gigante** in filigrana nella testata (es. "11" per l'annata 2011), solo decorativo.
- **Numeri di maglia** grandi nell'accento all'inizio di ogni riga della rosa.
- **Giocatori in campo a forma di maglia** (46 × 46 px): `clip-path: polygon(22% 0, 35% 0, 50% 12%, 65% 0, 78% 0, 100% 20%, 86% 40%, 80% 34%, 80% 100%, 20% 100%, 20% 34%, 14% 40%, 0 20%)`. Restano leggibili ammonizioni e altri segnali già presenti.

### 6. Schermate
- Home di squadra: testata piena, prossima attività, rosa a righe, barra in basso scura.
- Bordocampo: testata con punteggio e tempo grandi, campo chiaro, pulsanti a parallelogramma su due colonne. Leggibile al sole e usabile con una mano.
- Moduli di inserimento: sobri, campi rettangolari con bordo netto, etichetta sempre visibile, un solo pulsante principale.

### 7. Accessibilità
Contrasto minimo WCAG AA (4,5:1 per i testi, 3:1 per testi grandi e componenti), aree toccabili di almeno 48 px, icone sempre con un'etichetta comprensibile.

### 8. Configurazione del club (Società → Identità del club)
- **Stemma:** caricamento, anteprima, sostituzione e rimozione. Formati PNG, JPG, WebP, massimo 2 MB. File in Supabase Storage, in una cartella separata per ogni società.
- **Colori:** principale e secondario, con due modi di sceglierli:
  - *Da tavolozza:* circa 12 colori sportivi già pronti (rosso, granata, arancio, giallo, verde, verde scuro, celeste, azzurro, blu, viola, nero, bianco) più un campo per il codice esatto.
  - *Dallo stemma:* l'app estrae i colori dominanti dal logo, li propone e lascia scegliere quale è principale e quale secondario. L'analisi avviene nel browser, senza servizi esterni; ignora le zone trasparenti e non dà per scontato che il bianco di sfondo sia un colore sociale.
- **Anteprima immediata** di testata, pulsante, numero e maglia prima di salvare; pulsante "Salva" e "Torna ai colori MSTR".
- **Permessi:** tutti gli utenti della società vedono stemma e colori; possono modificarli solo i ruoli che oggi gestiscono la società. Il controllo deve valere anche nel database e nell'archivio file, e nessuna società può toccare i file di un'altra.
- **Database:** nuova migrazione che aggiunge alla società stemma e due colori. Spiegami come applicarla, senza cancellare dati.
- Stemma e colori si applicano a tutta l'app per gli utenti di quella società.

### 9. Casi da provare sempre
Rosso e blu · bianco e rosso · giallo e blu · nero e azzurro · verde e nero · bianco e nero · club senza stemma · nome molto lungo.
