# My Love Dolce Convivium · App ordini

App interna per il banco e il laboratorio: ordini su prenotazione, preselezioni con foto, produzione del giorno e archivio.

## Cosa fa

- **Preselezioni con disegni o foto**: pulsanti rapidi (buffet con o senza torta, piccola e grande pasticceria, torta al kg, panettone, kit da 3, kit cesta…), ognuno con il suo disegno o una foto tua. Si creano da *Impostazioni* oppure da un ordine con "Salva come nuova preselezione".
- **Ordini personalizzati**: cliente, ritiro, kg (o persone e pezzi), gusto scritto a mano, contenuti, scritta sulla torta, note, foto di riferimento, prezzo, acconto e stato.
- **Ruoli**:
  - **Amministratore**: può fare tutto, anche gestire preselezioni, PIN e backup.
  - **Banconista**: ordini e archivio.
  - **Pasticciere**: vede produzione e ordini senza prezzi né telefoni, e cambia solo lo stato.
- **Produzione**: quantità totali e conteggio dei gusti per giorno.
- **Archivio**: ordini passati e consegnati, filtrati per mese, con export in Excel o Google Fogli e backup completo.
- **Andamenti** (solo amministratore): ordini e incassi nel tempo, prodotti più e meno venduti, gusti più richiesti e mai scelti, giorni più carichi, con il confronto rispetto al periodo precedente.

## Due modi di funzionare

1. **Locale (subito, senza configurare nulla).** I dati restano salvati sul dispositivo e funzionano anche senza internet, ma ogni dispositivo ha i suoi.
2. **Tempo reale.** Tutti i tablet e i telefoni vedono gli stessi ordini all'istante. Se cade la rete si continua a lavorare e le modifiche partono appena torna. Richiede un progetto Firebase gratuito (vedi sotto).

## Pubblicare con GitHub Pages

1. Nel repository vai in **Settings → Pages**.
2. In *Source* scegli **Deploy from a branch**, poi branch `main` e cartella `/ (root)`, e salva.
3. Dopo un minuto l'app è su `https://<tuo-utente>.github.io/<nome-repository>/`.
4. Su tablet e telefoni apri il link e usa **Aggiungi a schermata Home**: si apre come un'app.

## Tempo reale con Firebase (gratis)

1. Vai su <https://console.firebase.google.com> e fai **Crea progetto** (Google Analytics non serve).
2. **Firestore Database** → *Crea database* → modalità produzione, zona `europe-west` (per esempio `eur3`).
3. Nella scheda **Regole** di Firestore incolla il contenuto del file [`firestore.rules`](firestore.rules) e pubblica.
4. **Authentication** → *Inizia* → attiva **Email/password**.
5. In **Authentication → Utenti** crea un account per ogni persona o dispositivo (per esempio `banco@...` e `laboratorio@...`).
6. Sempre in **Authentication → Impostazioni → Domini autorizzati** aggiungi `<tuo-utente>.github.io`.
7. **Impostazioni progetto** (ingranaggio) → *Le tue app* → icona **Web `</>`** → registra l'app e copia il blocco `firebaseConfig`.
8. Su GitHub apri `firebase-config.js`, premi la matita, sostituisci `null` con il blocco copiato e fai *Commit*.

Da quel momento ogni dispositivo che apre l'app chiede di accedere e lavora sugli stessi dati. Al primo accesso le preselezioni e gli ordini già presenti sul dispositivo vengono caricati nel cloud.

La configurazione di Firebase non è segreta: protegge i dati il login, insieme alle regole del punto 3.

## Note

- Le foto vengono ridotte automaticamente prima di essere salvate.
- **Il PIN amministratore** serve a evitare cambi di ruolo per sbaglio. La vera protezione è il login di Firebase.
- **Privacy:** l'app contiene nomi e numeri di telefono dei clienti. Usa password robuste e conserva i backup al sicuro.
- **Aggiornamenti:** quando modifichi `app.js` o `firebase-config.js`, aumenta il numero `?v=` nei due `<script>` in fondo a `index.html`, così tutti i dispositivi scaricano la versione nuova.
- **File del progetto:**
  - `index.html`: aspetto dell'app.
  - `app.js`: funzionamento.
  - `firebase-config.js`: collegamento in tempo reale.
  - `firestore.rules`: regole di sicurezza.
