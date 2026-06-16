# Portale Allenamento Click Day

Questo e un portale separato dal portale con le 50 prove.

Funziona cosi:

- ogni partecipante entra con le proprie credenziali;
- vede una sola sezione: Prova generale;
- puo fare Quiz 1, Quiz 2 e Quiz 3;
- dopo aver completato i 3 quiz, puo premere Genera nuova sessione;
- il sistema crea altri 3 quiz diversi per quel partecipante;
- le domande vengono generate con logiche diverse tra loro;
- l'amministratore vede tutti i tentativi, i punteggi e i tempi dei ragazzi;
- lo storico dei tempi e dei tentativi resta salvato se il sito e pubblicato come Web Service con disco persistente.

Credenziali principali:

- Admin: `admin` / `admin123`
- Partecipanti: username nel formato nome.cognome / `prova123`
- Riccardo Aiello e stato sostituito da `elia.bonetti`
- Leonardo Aganetti e stato sostituito da `pietro.pioli`

Per pubblicarlo su Render usa un Web Service Node, non Static Site.
Su Render serve un disco persistente montato su:

`/opt/render/project/src/data`

Comandi:

- Build Command: `npm install`
- Start Command: `npm start`
