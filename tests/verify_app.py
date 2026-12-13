"""
Script di verifica automatica per MethodPrestations (UncCalib Web).

Esegue in un browser Chromium reale:
1. Controllo avvio pulito e assenza di errori JavaScript.
2. Esecuzione dell'intera batteria di validazione nella scheda 'Verifica Validazione'
   (tutti i casi in VALIDATION_TEST_CASES devono risultare SUPERATI).
3. Verifica del salvataggio automatico della bozza, ripristino alla riapertura
   (incluso escaping HTML) e pulizia automatica creando un nuovo progetto.
"""

import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_local_server(directory: Path):
    handler = functools.partial(QuietHandler, directory=str(directory))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def run_checks() -> int:
    server, port = start_local_server(REPO_ROOT)
    url = f"http://127.0.0.1:{port}/index.html"
    page_errors: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context()
            page = context.new_page()

            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on("dialog", lambda dialog: dialog.accept())

            print(f"[1/5] Apertura applicazione su {url}...")
            page.goto(url, wait_until="networkidle", timeout=60000)

            # Verifica che simple-statistics sia caricata correttamente
            has_ss = page.evaluate("() => typeof window.ss !== 'undefined'")
            if not has_ss:
                raise RuntimeError(
                    "Libreria simple-statistics (ss) non caricata: verificare l'accesso di rete ai CDN."
                )

            # Verifica avvio pulito (nessuna bozza, nessun modale aperto)
            draft_on_start = page.evaluate(
                "() => localStorage.getItem('unccalib_autosave_draft')"
            )
            assert draft_on_start is None, f"Attesa bozza vuota all'avvio, trovato: {draft_on_start}"
            autosave_hidden = page.locator("#autosave-status-text").evaluate(
                "el => el.classList.contains('hidden')"
            )
            assert autosave_hidden, "L'indicatore di salvataggio automatico deve essere nascosto all'avvio."
            print("  OK - Avvio pulito verificato.")

            # 2. Esecuzione completa della batteria di validazione
            print("[2/5] Esecuzione della batteria completa di validazione...")
            page.click("#tab-validazione")
            page.click("#run-all-validation-btn")
            page.locator("#validation-suite-results-container").wait_for(state="visible", timeout=15000)

            suite_results = page.evaluate("() => window.appState.validation.suiteResults")
            assert suite_results is not None, "suiteResults non popolato dopo il clic su Esegui Tutti i Test."

            total = suite_results["total"]
            passed = suite_results["passed"]
            failed = suite_results["failed"]

            print(f"  Risultati batteria (v{suite_results['appVersion']}): {passed}/{total} superati, {failed} falliti")
            for idx, res in enumerate(suite_results["results"], start=1):
                ok = bool(res.get("allPassed") and not res.get("error"))
                mark = "PASS" if ok else "FAIL"
                origin = "Norma/Guida" if res.get("sourceType") == "normative" else "Sintetico"
                print(f"    [{mark}] {idx:02d}. {res['testName']} ({origin})")
                if not ok:
                    print(f"           Dettaglio errore/confronto: {json.dumps(res, ensure_ascii=False)}")

            assert total >= 10, f"Attesi almeno 10 test di validazione, trovati {total}."
            assert suite_results["allPassed"] and failed == 0, (
                f"Validazione fallita: {failed} test su {total} non superati."
            )

            banner_text = page.locator("#validation-suite-results-container").inner_text()
            assert f"CONFORME ({passed}/{total} superati)" in banner_text, (
                "Banner CONFORME non visualizzato correttamente nella scheda Validazione."
            )

            # Verifica che eseguire i test non segni il progetto come sporco
            still_hidden = page.locator("#autosave-status-text").evaluate(
                "el => el.classList.contains('hidden')"
            )
            assert still_hidden, "L'esecuzione dei test non deve attivare il salvataggio automatico del progetto."
            print("  OK - Tutti i test di validazione superati.")

            # 3. Verifica salvataggio automatico della bozza, ripristino ed escaping HTML
            print("[3/5] Verifica salvataggio automatico bozza e ripristino...")
            page.click("#tab-frontespizio")
            test_name = "Verifica CI <b>Sicurezza</b>"
            test_obj = "Controllo automatico salvataggio bozza"
            page.fill("#project-name", test_name)
            page.fill("#project-objective", test_obj)

            page.locator("#autosave-status-text").wait_for(state="visible", timeout=5000)
            autosave_text = page.locator("#autosave-status-text").inner_text()
            assert "Bozza salvata automaticamente alle" in autosave_text, (
                f"Testo autosave inatteso: {autosave_text}"
            )

            raw_draft = page.evaluate("() => localStorage.getItem('unccalib_autosave_draft')")
            assert raw_draft is not None, "Bozza non salvata in localStorage."
            parsed_draft = json.loads(raw_draft)
            assert parsed_draft["projectName"] == test_name
            assert "libraries" not in parsed_draft["state"], "Le librerie non devono essere duplicate nella bozza."

            # Ricarica e ripristina
            page.reload(wait_until="networkidle", timeout=60000)
            page.locator("#choice-modal-backdrop").wait_for(state="visible", timeout=10000)
            modal_title = page.locator("#choice-modal-title").inner_text()
            assert "Bozza non salvata trovata" in modal_title, f"Titolo modale inatteso: {modal_title}"
            # Verifica escaping HTML (nessun tag <b> iniettato dal nome progetto)
            injected_bold = page.locator("#choice-modal-body b").count()
            assert injected_bold == 0, "Rilevato tag <b> non escapato nel modale di ripristino bozza!"

            page.get_by_role("button", name="Ripristina bozza").click()
            page.locator("#choice-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert page.input_value("#project-name") == test_name
            assert page.input_value("#project-objective") == test_obj

            # Nuovo progetto deve pulire la bozza
            page.click("#file-menu-button")
            page.click("#btn-new-project")
            page.locator("#choice-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.get_by_role("button", name="Crea Nuovo senza Salvare").click()
            page.locator("#choice-modal-backdrop").wait_for(state="hidden", timeout=5000)

            draft_after_new = page.evaluate(
                "() => localStorage.getItem('unccalib_autosave_draft')"
            )
            assert draft_after_new is None, "La bozza deve essere rimossa dopo 'Nuovo Progetto'."
            print("  OK - Salvataggio automatico, ripristino e pulizia verificati.")

            # 4. Verifica Retta dei Minimi Quadrati (riattivata)
            print("[4/5] Verifica calcolatore Retta dei Minimi Quadrati...")
            page.click("#tab-taratura")
            page.click("#btn-select-regression")
            page.locator("#regression-calculator").wait_for(state="visible", timeout=5000)

            page.fill("#regression-x-manual", "1.0")
            page.fill("#regression-p", "3")
            page.click("#btn-calculate-regression")
            page.locator("#regression-results").wait_for(state="visible", timeout=5000)

            reg_text = page.locator("#regression-results").inner_text()
            assert "Equazione della retta" in reg_text, "Equazione della retta non visualizzata."
            assert "Campione Manuale" in reg_text, "Risultato Campione Manuale non visualizzato."
            assert "Errore di Calcolo" not in reg_text, f"Errore imprevisto nel calcolo regressione: {reg_text}"

            # Verifica ritorno alla scelta metodo e cambio verso Fattore di Risposta con modale di conferma
            page.click("#btn-back-to-calibration-choice-1")
            page.locator("#calibration-choice").wait_for(state="visible", timeout=5000)
            page.click("#btn-select-response-factor")
            page.locator("#choice-modal-backdrop").wait_for(state="visible", timeout=5000)
            assert "Cambio Metodo di Taratura" in page.locator("#choice-modal-title").inner_text()
            page.get_by_role("button", name="Conferma e Resetta").click()
            page.locator("#responseFactor-calculator").wait_for(state="visible", timeout=5000)
            print("  OK - Retta dei Minimi Quadrati e cambio metodo verificati.")

            # 5. Verifica assenza errori JavaScript
            print("[5/5] Verifica assenza errori JavaScript non gestiti...")
            assert len(page_errors) == 0, f"Rilevati errori JavaScript in pagina: {page_errors}"
            print("  OK - Nessun errore JavaScript rilevato.")

            browser.close()
    finally:
        server.shutdown()

    print("\nTUTTI I CONTROLLI AUTOMATICI SONO STATI SUPERATI CON SUCCESSO!")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(run_checks())
    except Exception as exc:
        print(f"\nERRORE NELLA VERIFICA AUTOMATICA: {exc}", file=sys.stderr)
        sys.exit(1)
