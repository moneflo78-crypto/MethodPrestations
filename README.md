# MethodPrestations (UncCalib Web)

Applicazione web per la **valutazione delle prestazioni dei metodi analitici** e il **calcolo dell'incertezza estesa** secondo i principi delle guide **GUM**, **Eurachem/CITAC** e **Unichim**.

Tutti i calcoli vengono eseguiti direttamente nel browser, in locale, senza inviare dati a server esterni.

---

## Funzionalità principali

- **Gestione progetti (`.json`):** salvataggio, apertura, duplicazione, elenco dei file recenti e aggiornamento automatico dei progetti di versioni precedenti.
- **Analisi dei campioni:**
  - Modalità **Standard** e modalità gravimetrica **Solidi Sospesi Totali (SST)**.
  - Statistiche descrittive, test di normalità (**Shapiro-Wilk**) e rilevazione outlier (**Grubbs**, **Dixon**, **Huber**).
- **Incertezza di preparazione:** preparazione di soluzioni di taratura, *matrix spike* (con supporto a materiale unico, codice prodotto e lotto) e catene di trattamenti (diluizione, estrazione con matraccio o pipetta, concentrazione).
- **Incertezza di taratura:** metodo della **Retta dei Minimi Quadrati** (regressione lineare multi-punto), metodo del **Fattore di Risposta (RF)** e controllo di taratura (**ICV**).
- **Incertezza estesa e massima garantita:** combinazione dei contributi con formula di Welch-Satterthwaite e fattore di copertura *k*.
- **Librerie personalizzabili e Atlante Tarature:** gestione di vetreria, pipette, bilance e metodi/criteri (salvati nel browser ed esportabili/importabili in `.json`), più l'**Atlante dei Dati di Taratura** completo: lettura offline singola e **importazione massiva di più certificati PDF** (con controllo automatico **anti-duplicati** tramite impronta digitale SHA-256 + numero certificato/lotto, decodifica font PUA e **Materiali di Riferimento multi-componente** con decine di analiti), storico certificati, semafori scadenze, sincronizzazione controllata *Prima/Dopo* verso le librerie di calcolo, catalogo **Profili di Accettabilità** con **Conferma Metrologica ILAC-G8 a 3 colori**, esportazione del **Verbale di Conferma Metrologica (PDF)** e registro Excel offline a 4 fogli (`Componenti_CRM` incluso).
- **Reportistica:** report singolo (esteso o compatto) e multiprogetto esportabili in **PDF**, **Excel** e **Word**.
- **Verifica validazione:** 20 casi di test integrati (9 da norme/guide ufficiali Eurachem QUAM 2012, Unichim 179/1, NIST, JCGM 100 GUM, EURAMET cg-18 + 11 di verifica interna a doppio calcolo) con dettaglio dei passaggi di calcolo, **quaderno Excel indipendente (`VALIDAZIONE_DOPPIO_CALCOLO.xlsx`)** con formule vive per tutti i 20 test ed esportazione Verbale PDF/Word con richiamo diretto alla scheda Excel.

---

## Come usare l'applicazione

Non è richiesta alcuna installazione. Hai due modi:

1. **Direttamente online (sempre aggiornata):** apri il link ufficiale nel browser:  
   **https://moneflo78-crypto.github.io/MethodPrestations/**
2. **In locale dal computer (anche senza internet):** scarica (o clona) questo repository e apri il file `index.html` con un browser moderno (Chrome, Edge, Firefox). Tutte le librerie di grafica, calcolo, formule ed esportazione sono incluse localmente nella cartella `lib/`.

*(In entrambi i casi tutti i tuoi dati analitici e le tue librerie restano salvati esclusivamente sul tuo computer e non vengono mai inviati a server esterni.)*

---

## Documentazione

- **[Guida Utente (`GUIDA_UTENTE.md`)](GUIDA_UTENTE.md)** — Istruzioni passo-passo per l'uso quotidiano dell'applicazione.
- **[Manuale Tecnico (`MANUALE_TECNICO.md`)](MANUALE_TECNICO.md)** — Formule matematiche, riferimenti normativi e dettaglio dei test di validazione.

---

## Struttura principale dei file

| File / Cartella | Descrizione |
| :--- | :--- |
| `index.html` | Pagina principale e interfaccia utente dell'applicazione |
| `script.js` | Punto di avvio dell'applicazione e collegamento dei pulsanti/eventi |
| `js/` | Moduli JavaScript ordinati per argomento (`validation-cases.js`, `statistics.js`, `state-and-utils.js`, `render.js`, `calculations.js`, `libraries-and-projects.js`, `calibration-pdf-reader.js`, `calibration-criteria.js`, `calibration-atlas.js`, `reports.js`, `validation.js`) |
| `style.css` | Stili personalizzati dell'interfaccia e notifiche toast |
| `lib/` | Librerie locali per funzionamento 100% offline (grafica Tailwind, statistiche, generazione/lettura PDF, Excel, Word e formule MathJax) |
| `VALIDAZIONE_DOPPIO_CALCOLO.xlsx` | Quaderno Excel indipendente con 21 schede (`00_Riepilogo` + 20 schede con formule vive) richiamato nel Verbale di Validazione |
| `GUIDA_UTENTE.md` | Guida operativa per l'utente |
| `MANUALE_TECNICO.md` | Documentazione matematica e tecnica |
| `unccalib.py` | Script Python standalone per il calcolo dell'incertezza da retta dei minimi quadrati |
| `test_project.json` | Progetto di esempio in formato JSON |
| `tests/generate_validation_excel.py` | Script Python che genera in modo riproducibile il quaderno `VALIDAZIONE_DOPPIO_CALCOLO.xlsx` |
| `tests/verify_app.py` | Script di verifica automatica offline (avvio pulito, tutti i test di validazione, coerenza Excel, esportazioni, bozza automatica e retta di taratura) |
| `.github/workflows/ci-validation.yml` | Controllo automatico su GitHub Actions eseguito a ogni modifica/proposta |
| `.github/workflows/pages.yml` | Pubblicazione automatica dell'app web su GitHub Pages |
