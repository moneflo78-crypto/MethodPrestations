"""
Script di verifica automatica per MethodPrestations (UncCalib Web).

Esegue in un browser Chromium reale con accesso esterno a internet BLOCCATO (modalità offline):
1. Controllo avvio pulito, caricamento librerie locali (grafica, statistiche, PDF, Excel, Word)
   e assenza totale di richieste verso internet.
2. Esecuzione dell'intera batteria di validazione nella scheda 'Verifica Validazione'
   (tutti i casi in VALIDATION_TEST_CASES devono risultare SUPERATI) + download Verbale PDF e Word.
3. Verifica del salvataggio automatico della bozza, ripristino alla riapertura
   (incluso escaping HTML) e pulizia automatica creando un nuovo progetto.
4. Verifica calcolatore Retta dei Minimi Quadrati e cambio metodo di taratura.
5. Verifica assenza totale di errori JavaScript non gestiti.
"""

import functools
import http.server
import json
import sys
import threading
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent


def read_xlsx_sheet_names(xlsx_path: Path) -> list[str]:
    """Legge i nomi delle schede da un file .xlsx usando solo la libreria standard Python."""
    with zipfile.ZipFile(xlsx_path, "r") as zf:
        xml_bytes = zf.read("xl/workbook.xml")
    root = ET.fromstring(xml_bytes)
    sheets = []
    for elem in root.iter():
        if elem.tag.endswith("}sheet") or elem.tag == "sheet":
            name = elem.attrib.get("name")
            if name:
                sheets.append(name)
    return sheets


def read_xlsx_sheets_text(xlsx_path: Path) -> dict[str, str]:
    """Legge il testo di ciascuna scheda di un .xlsx usando solo la stdlib Python."""
    with zipfile.ZipFile(xlsx_path, "r") as zf:
        names = zf.namelist()
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in names:
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root:
                if si.tag.endswith("}si") or si.tag == "si":
                    parts = [el.text or "" for el in si.iter() if el.tag.endswith("}t") or el.tag == "t"]
                    shared_strings.append("".join(parts))

        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        sheet_defs: list[tuple[str, str]] = []
        for elem in wb_root.iter():
            if elem.tag.endswith("}sheet") or elem.tag == "sheet":
                name = elem.attrib.get("name", "")
                rid = next((v for k, v in elem.attrib.items() if k.endswith("}id") or k == "r:id"), "")
                if name and rid:
                    sheet_defs.append((name, rid))

        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rid_to_target: dict[str, str] = {}
        for rel in rels_root.iter():
            if rel.tag.endswith("}Relationship") or rel.tag == "Relationship":
                rid = rel.attrib.get("Id", "")
                target = rel.attrib.get("Target", "")
                if rid and target:
                    target_path = target.lstrip("/")
                    if not target_path.startswith("xl/"):
                        target_path = f"xl/{target_path}"
                    rid_to_target[rid] = target_path

        out: dict[str, str] = {}
        for name, rid in sheet_defs:
            ws_path = rid_to_target.get(rid)
            if not ws_path or ws_path not in names:
                continue
            ws_root = ET.fromstring(zf.read(ws_path))
            texts: list[str] = []
            for cell in ws_root.iter():
                if cell.tag.endswith("}c") or cell.tag == "c":
                    ctype = cell.attrib.get("t", "")
                    if ctype == "inlineStr":
                        parts = [el.text or "" for el in cell.iter() if el.tag.endswith("}t") or el.tag == "t"]
                        if parts:
                            texts.append("".join(parts))
                    else:
                        v_el = next((el for el in cell if el.tag.endswith("}v") or el.tag == "v"), None)
                        if v_el is not None and v_el.text is not None:
                            if ctype == "s":
                                idx = int(v_el.text)
                                if 0 <= idx < len(shared_strings):
                                    texts.append(shared_strings[idx])
                            else:
                                texts.append(v_el.text)
            out[name] = "\n".join(texts)
        return out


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
    origin = f"http://127.0.0.1:{port}"
    url = f"{origin}/index.html"
    page_errors: list[str] = []
    blocked_external_requests: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(accept_downloads=True)
            page = context.new_page()

            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on("dialog", lambda dialog: dialog.accept())

            # Blocca ogni richiesta verso domini esterni per garantire il funzionamento 100% offline
            def enforce_offline(route):
                req_url = route.request.url
                if req_url.startswith(origin) or req_url.startswith("data:") or req_url.startswith("blob:"):
                    route.continue_()
                else:
                    blocked_external_requests.append(req_url)
                    route.abort()

            page.route("**/*", enforce_offline)

            print(f"[1/8] Apertura applicazione offline su {url}...")
            page.goto(url, wait_until="networkidle", timeout=60000)

            assert len(blocked_external_requests) == 0, (
                f"Rilevate richieste verso siti esterni (l'app deve funzionare 100% offline): {blocked_external_requests}"
            )

            # Verifica che tutte le librerie locali essenziali siano caricate
            libs_status = page.evaluate(
                """() => ({
                    ss: typeof window.ss !== 'undefined',
                    jspdf: typeof window.jspdf !== 'undefined' && typeof window.jspdf.jsPDF === 'function',
                    xlsx: typeof window.XLSX !== 'undefined',
                    docx: typeof window.docx !== 'undefined',
                    pdfjs: typeof window.pdfjsLib !== 'undefined' && typeof window.pdfjsLib.getDocument === 'function',
                    pdfjsWorker: typeof globalThis.pdfjsWorker !== 'undefined',
                    tailwindLoaded: getComputedStyle(document.getElementById('file-menu-button')).backgroundColor !== 'rgba(0, 0, 0, 0)'
                })"""
            )
            for lib_name, loaded in libs_status.items():
                assert loaded, f"Libreria/stile locale non caricato correttamente offline: {lib_name}"

            # Verifica avvio pulito (nessuna bozza, nessun modale aperto)
            draft_on_start = page.evaluate(
                "() => localStorage.getItem('unccalib_autosave_draft')"
            )
            assert draft_on_start is None, f"Attesa bozza vuota all'avvio, trovato: {draft_on_start}"
            autosave_hidden = page.locator("#autosave-status-text").evaluate(
                "el => el.classList.contains('hidden')"
            )
            assert autosave_hidden, "L'indicatore di salvataggio automatico deve essere nascosto all'avvio."
            print("  OK - Avvio pulito 100% offline e tutte le librerie locali caricate.")

            # 2. Esecuzione completa della batteria di validazione
            print("[2/8] Esecuzione della batteria completa di validazione (offline)...")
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
                origin_label = "Norma/Guida" if res.get("sourceType") == "normative" else "Sintetico"
                print(f"    [{mark}] {idx:02d}. {res['testName']} ({origin_label})")
                if not ok:
                    print(f"           Dettaglio errore/confronto: {json.dumps(res, ensure_ascii=False)}")

            assert total >= 20, f"Attesi almeno 20 test di validazione, trovati {total}."
            assert suite_results["allPassed"] and failed == 0, (
                f"Validazione fallita: {failed} test su {total} non superati."
            )

            expected_ids = {
                "eurachem_quam_2012_a5",
                "nist_grubbs_outlier",
                "gum_h1_6_welch_satterthwaite",
                "euramet_cg18_g1_sst",
                "internal_matrix_spike_complete",
                "internal_treatment_extraction_concentration",
                "internal_calibration_solution",
                "internal_guaranteed_uncertainty",
                "internal_regression_vs_icv",
                "internal_stats_recovery_repeatability",
                "internal_sst_raw_weights",
            }
            actual_ids = {res.get("testId") for res in suite_results["results"]}
            missing_ids = expected_ids - actual_ids
            assert not missing_ids, f"Mancano i nuovi test attesi: {sorted(missing_ids)}"

            banner_text = page.locator("#validation-suite-results-container").inner_text()
            assert f"CONFORME ({passed}/{total} superati)" in banner_text, (
                "Banner CONFORME non visualizzato correttamente nella scheda Validazione."
            )
            assert "Scheda Excel" in banner_text and "01_Eurachem_A5" in banner_text and "20_SST_PesiGrezzi" in banner_text, (
                "Riferimenti alle schede Excel mancanti nella tabella riepilogativa di Validazione."
            )

            # Verifica presenza del file Excel indipendente e corrispondenza 1-a-1 di tutte le schede
            excel_btn = page.locator("#btn-download-validation-excel")
            assert excel_btn.is_visible(), "Pulsante 'Scarica Excel Doppio Calcolo' non visibile."
            assert excel_btn.get_attribute("href") == "VALIDAZIONE_DOPPIO_CALCOLO.xlsx", (
                "Collegamento del pulsante Excel non punta a VALIDAZIONE_DOPPIO_CALCOLO.xlsx."
            )
            excel_path = REPO_ROOT / "VALIDAZIONE_DOPPIO_CALCOLO.xlsx"
            assert excel_path.exists() and excel_path.stat().st_size > 10000, (
                "File VALIDAZIONE_DOPPIO_CALCOLO.xlsx mancante o troppo piccolo."
            )
            xlsx_sheets = read_xlsx_sheet_names(excel_path)
            assert "00_Riepilogo" in xlsx_sheets, "Scheda indice '00_Riepilogo' mancante in VALIDAZIONE_DOPPIO_CALCOLO.xlsx."
            for res in suite_results["results"]:
                sheet = res.get("excelSheet")
                assert sheet, f"Test '{res.get('testId')}' privo di campo excelSheet."
                assert sheet in xlsx_sheets, (
                    f"Scheda Excel '{sheet}' dichiarata dal test '{res.get('testId')}' non trovata nel file Excel: {xlsx_sheets}"
                )

            # Verifica visualizzazione pulita dei test con input strutturati (nessun [object Object]) e richiamo Excel
            for check_id, expected_sheet in (
                ("gum_h1_6_welch_satterthwaite", "08_GUM_WelchSatt"),
                ("internal_sst_raw_weights", "20_SST_PesiGrezzi"),
            ):
                page.select_option("#validation-test-select", check_id)
                page.click("#run-validation-btn")
                single_text = page.locator("#validation-results-container").inner_text()
                assert "[object Object]" not in single_text, (
                    f"Trovato '[object Object]' nella visualizzazione degli input del test {check_id}."
                )
                assert "SUPERATO" in single_text, f"Il test singolo {check_id} deve risultare SUPERATO."
                desc_text = page.locator("#test-details-container").inner_text()
                assert "VALIDAZIONE_DOPPIO_CALCOLO.xlsx" in desc_text and expected_sheet in desc_text, (
                    f"Richiamo alla scheda Excel '{expected_sheet}' mancante nel riquadro del test {check_id}."
                )

            still_hidden = page.locator("#autosave-status-text").evaluate(
                "el => el.classList.contains('hidden')"
            )
            assert still_hidden, "L'esecuzione dei test non deve attivare il salvataggio automatico del progetto."
            print(f"  OK - Tutti i test di validazione superati offline e {len(xlsx_sheets)} schede Excel verificate.")

            # 3. Verifica esportazione Verbale di Validazione in PDF e Word (offline)
            print("[3/8] Verifica esportazione Verbale di Validazione PDF e Word (offline)...")
            with page.expect_download(timeout=15000) as pdf_dl_info:
                page.click("#btn-export-validation-pdf")
            pdf_download = pdf_dl_info.value
            pdf_path = Path(pdf_download.path())
            assert pdf_download.suggested_filename.endswith(".pdf")
            assert pdf_path.stat().st_size > 1000, "File PDF del verbale vuoto o troppo piccolo."

            with page.expect_download(timeout=15000) as docx_dl_info:
                page.click("#btn-export-validation-docx")
            docx_download = docx_dl_info.value
            docx_path = Path(docx_download.path())
            assert docx_download.suggested_filename.endswith(".docx")
            assert docx_path.stat().st_size > 1000, "File Word del verbale vuoto o troppo piccolo."
            with zipfile.ZipFile(docx_path, "r") as zf:
                docx_xml = zf.read("word/document.xml").decode("utf-8", errors="ignore")
            assert "VALIDAZIONE_DOPPIO_CALCOLO.xlsx" in docx_xml, (
                "Il Verbale Word non contiene il richiamo a VALIDAZIONE_DOPPIO_CALCOLO.xlsx."
            )
            for sample_sheet in ("01_Eurachem_A5", "08_GUM_WelchSatt", "20_SST_PesiGrezzi"):
                assert sample_sheet in docx_xml, (
                    f"Il Verbale Word non contiene il richiamo alla scheda Excel '{sample_sheet}'."
                )
            print(
                f"  OK - Esportati offline: {pdf_download.suggested_filename} ({pdf_path.stat().st_size} B) "
                f"e {docx_download.suggested_filename} ({docx_path.stat().st_size} B) con richiami Excel verificati."
            )

            # 4. Verifica salvataggio automatico della bozza, ripristino ed escaping HTML
            print("[4/8] Verifica salvataggio automatico bozza e ripristino...")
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

            page.reload(wait_until="networkidle", timeout=60000)
            page.locator("#choice-modal-backdrop").wait_for(state="visible", timeout=10000)
            modal_title = page.locator("#choice-modal-title").inner_text()
            assert "Bozza non salvata trovata" in modal_title, f"Titolo modale inatteso: {modal_title}"
            injected_bold = page.locator("#choice-modal-body b").count()
            assert injected_bold == 0, "Rilevato tag <b> non escapato nel modale di ripristino bozza!"

            page.get_by_role("button", name="Ripristina bozza").click()
            page.locator("#choice-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert page.input_value("#project-name") == test_name
            assert page.input_value("#project-objective") == test_obj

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

            # 5. Verifica Retta dei Minimi Quadrati (riattivata)
            print("[5/8] Verifica calcolatore Retta dei Minimi Quadrati...")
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

            page.click("#btn-back-to-calibration-choice-1")
            page.locator("#calibration-choice").wait_for(state="visible", timeout=5000)
            page.click("#btn-select-response-factor")
            page.locator("#choice-modal-backdrop").wait_for(state="visible", timeout=5000)
            assert "Cambio Metodo di Taratura" in page.locator("#choice-modal-title").inner_text()
            page.get_by_role("button", name="Conferma e Resetta").click()
            page.locator("#responseFactor-calculator").wait_for(state="visible", timeout=5000)
            print("  OK - Retta dei Minimi Quadrati e cambio metodo verificati.")

            # 6. Verifica notifiche moderne non bloccanti (Toast) al posto dei vecchi alert()
            print("[6/8] Verifica notifiche moderne non bloccanti (Toast)...")
            native_dialogs: list[str] = []
            page.on("dialog", lambda d: native_dialogs.append(d.type))
            page.click("#tab-report-progetto")
            page.click("#btn-export-pdf")
            toast_locator = page.locator("#toast-container .toast-item.toast-warning").last
            toast_locator.wait_for(state="visible", timeout=5000)
            toast_msg = toast_locator.locator(".toast-message").inner_text()
            assert "Nessun dato da esportare" in toast_msg, f"Messaggio toast inatteso: {toast_msg}"
            assert "alert" not in native_dialogs, "È comparso un vecchio alert() del browser!"
            toast_locator.locator(".toast-close").click()
            toast_locator.wait_for(state="detached", timeout=5000)
            print("  OK - Notifiche toast non bloccanti verificate (nessun vecchio alert).")

            # 7. Verifica Atlante dei Dati di Taratura (Tappa 1: schede, storico, semafori, export Excel, persistenza)
            print("[7/8] Verifica Atlante dei Dati di Taratura (offline)...")
            from datetime import date, timedelta

            page.click("#tab-librerie")
            page.click("#subtab-atlante")
            page.locator("#subcontent-atlante").wait_for(state="visible", timeout=5000)

            # 7a. Importazione rapida da libreria Bilance
            page.click("#btn-atlas-populate-libraries")
            page.locator("#multi-choice-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.check("#modal-choice-balances")
            page.get_by_role("button", name="Importa Selezionate").click()
            page.locator("#multi-choice-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert "Bilancia_Analitica" in page.locator("#atlas-assets-table").inner_text(), (
                "Importazione Bilance nell'Atlante non riuscita."
            )

            # 7b. Creazione scheda CRM + certificato scaduto + rinnovo valido (verifica storico 2 e passaggio rosso->verde)
            page.click("#btn-atlas-add-asset")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.select_option("#atlas-field-category", "crm")
            page.fill("#atlas-field-code", "CRM-CD-1000")
            page.fill("#atlas-field-name", "Standard Cadmio 1000 mg/L")
            page.fill("#atlas-field-serial", "LOT-2026-A")
            page.get_by_role("button", name="Crea Scheda").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            today = date.today()
            expired_issue = (today - timedelta(days=400)).isoformat()
            expired_exp = (today - timedelta(days=15)).isoformat()
            valid_issue = (today - timedelta(days=5)).isoformat()
            valid_exp = (today + timedelta(days=180)).isoformat()
            expiring_issue = (today - timedelta(days=300)).isoformat()
            expiring_exp = (today + timedelta(days=10)).isoformat()

            # Aggiunge certificato scaduto al CRM
            page.locator("#atlas-assets-table tr", has_text="CRM-CD-1000").locator("button[data-atlas-action='add-cert']").first.click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.fill("#atlas-cert-number", "CERT-CRM-2024")
            page.fill("#atlas-cert-issuer", "Produttore CRM Certificato")
            page.fill("#atlas-cert-issue", expired_issue)
            page.fill("#atlas-cert-expiry", expired_exp)
            page.fill("#atlas-m-crm-val", "1000")
            page.fill("#atlas-m-crm-unc", "5")
            page.get_by_role("button", name="Registra Certificato").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert "Scaduto da 15 giorni" in page.locator("#atlas-assets-table").inner_text(), (
                "Semaforo rosso 'Scaduto' non visualizzato per il certificato scaduto."
            )

            # Aggiunge rinnovo valido sullo stesso CRM -> ora deve risultare Valido e Storico (2)
            page.locator("#atlas-assets-table tr", has_text="CRM-CD-1000").locator("button[data-atlas-action='add-cert']").first.click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.fill("#atlas-cert-number", "CERT-CRM-2026")
            page.fill("#atlas-cert-issuer", "Produttore CRM Certificato")
            page.fill("#atlas-cert-issue", valid_issue)
            page.fill("#atlas-cert-expiry", valid_exp)
            page.fill("#atlas-m-crm-val", "1000")
            page.fill("#atlas-m-crm-unc", "4")
            page.get_by_role("button", name="Registra Certificato").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            atlas_text = page.locator("#atlas-assets-table").inner_text()
            assert "Valido (180 gg)" in atlas_text and "CERT-CRM-2026" in atlas_text and "CERT-CRM-2024" in atlas_text, (
                "Storico e stato attivo del CRM non aggiornati correttamente dopo il rinnovo."
            )

            # 7c. Creazione Altro Strumento (Termometro) con scadenza entro 10 gg (semaforo giallo)
            page.click("#btn-atlas-add-asset")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.select_option("#atlas-field-category", "instrument")
            page.fill("#atlas-field-instrument-type", "Termometro")
            page.fill("#atlas-field-code", "TERM-01")
            page.fill("#atlas-field-name", "Termometro Digitale Riferimento")
            page.get_by_role("button", name="Crea Scheda").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            page.locator("#atlas-assets-table tr", has_text="TERM-01").locator("button[data-atlas-action='add-cert']").first.click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.fill("#atlas-cert-number", "LAT-045-2025")
            page.fill("#atlas-cert-issuer", "Centro LAT 045")
            page.fill("#atlas-cert-issue", expiring_issue)
            page.fill("#atlas-cert-expiry", expiring_exp)
            page.fill("#atlas-m-inst-range", "-10 ÷ +100 °C")
            page.fill("#atlas-m-inst-unc", "± 0,2 °C (k=2)")
            page.get_by_role("button", name="Registra Certificato").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert "Scade tra 10 giorni" in page.locator("#atlas-assets-table").inner_text(), (
                "Semaforo giallo 'In scadenza' non visualizzato per il termometro."
            )

            # 7d. Filtro per stato 'expiring' mostra solo TERM-01
            page.select_option("#atlas-filter-status", "expiring")
            filtered_text = page.locator("#atlas-assets-table").inner_text()
            assert "TERM-01" in filtered_text and "CRM-CD-1000" not in filtered_text, (
                "Filtro stato scadenza nell'Atlante non funzionante."
            )
            page.select_option("#atlas-filter-status", "all")

            # 7e. Esportazione Registro Excel dell'Atlante offline
            with page.expect_download(timeout=15000) as atlas_dl_info:
                page.click("#btn-atlas-export-excel")
            atlas_dl = atlas_dl_info.value
            atlas_xlsx_path = Path(atlas_dl.path())
            assert atlas_dl.suggested_filename.startswith("Atlante_Tarature_") and atlas_dl.suggested_filename.endswith(".xlsx")
            atlas_sheets = read_xlsx_sheet_names(atlas_xlsx_path)
            assert "Riepilogo_Attivi" in atlas_sheets and "Storico_Certificati" in atlas_sheets, (
                f"Fogli attesi mancanti nel Registro Excel dell'Atlante: {atlas_sheets}"
            )

            # 7f. Persistenza dopo ricaricamento pagina (localStorage delle librerie)
            page.evaluate("() => { isDirty = false; localStorage.removeItem('unccalib_autosave_draft'); }")
            page.reload(wait_until="networkidle", timeout=60000)
            page.click("#tab-librerie")
            page.click("#subtab-atlante")
            reloaded_text = page.locator("#atlas-assets-table").inner_text()
            assert "CRM-CD-1000" in reloaded_text and "TERM-01" in reloaded_text and "Bilancia_Analitica" in reloaded_text, (
                "Dati dell'Atlante Tarature non persistiti correttamente in localStorage dopo il ricaricamento."
            )

            # 7g. Lettura offline certificati PDF (Tappa 2): generazione PDF reali locali con jsPDF e test completo
            def make_pdf_bytes_via_browser(lines: list[str]) -> bytes:
                b64 = page.evaluate(
                    """(textLines) => {
                        const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
                        doc.setFont('helvetica', 'normal');
                        doc.setFontSize(11);
                        let y = 50;
                        for (const ln of textLines) {
                            doc.text(String(ln), 40, y);
                            y += 18;
                        }
                        const dataUri = doc.output('datauristring');
                        return dataUri.split(',')[1];
                    }""",
                    lines,
                )
                import base64
                return base64.b64decode(b64)

            import tempfile
            with tempfile.TemporaryDirectory() as tmpdir:
                tmp_path = Path(tmpdir)
                bal_pdf_issue = (today - timedelta(days=3)).strftime("%d/%m/%Y")
                bal_pdf_exp = (today + timedelta(days=362)).strftime("%d/%m/%Y")
                bal_pdf = tmp_path / "Certificato_Bilancia_Analitica_2026.pdf"
                bal_pdf.write_bytes(
                    make_pdf_bytes_via_browser([
                        "CENTRO LAT 045 - CERTIFICATO DI TARATURA ACCREDIA",
                        "Certificato n.: LAT-045-2026-991",
                        "Ente emittente: Centro LAT 045 Metrologia",
                        f"Data di taratura: {bal_pdf_issue}",
                        f"Data di scadenza: {bal_pdf_exp}",
                        "Strumento: Bilancia Analitica Mettler Toledo XPR205",
                        "Codice interno: Bilancia_Analitica",
                        "Matricola: SN-BAL-7788",
                        "Metodo: EURAMET cg-18",
                        "Pesata minima: 10 mg",
                        "Portata massima: 220 g",
                        "Incertezza globale: Ugl(W) = 0.27 mg + 7.13e-6 R",
                    ])
                )

                # Caricamento tramite input PDF della barra principale -> deve abbinare automaticamente Bilancia_Analitica
                page.set_input_files("#atlas-pdf-file-input", str(bal_pdf))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                pdf_modal_text = page.locator("#form-modal-body").inner_text()
                assert "Abbinamento automatico" in pdf_modal_text and "Bilancia_Analitica" in pdf_modal_text, (
                    f"Abbinamento automatico alla bilancia esistente non rilevato: {pdf_modal_text[:300]}"
                )
                assert page.input_value("#atlas-cert-number") == "LAT-045-2026-991", (
                    f"Numero certificato bilancia non estratto correttamente: {page.input_value('#atlas-cert-number')}"
                )
                assert abs(float(page.input_value("#atlas-m-bal-alpha")) - 0.00027) < 1e-9, (
                    f"Coefficiente alpha bilancia errato: {page.input_value('#atlas-m-bal-alpha')}"
                )
                assert abs(float(page.input_value("#atlas-m-bal-beta")) - 7.13e-6) < 1e-10, (
                    f"Coefficiente beta bilancia errato: {page.input_value('#atlas-m-bal-beta')}"
                )
                assert abs(float(page.input_value("#atlas-m-bal-min")) - 0.01) < 1e-9, (
                    f"Pesata minima bilancia (10 mg -> 0.01 g) errata: {page.input_value('#atlas-m-bal-min')}"
                )
                assert abs(float(page.input_value("#atlas-m-bal-cap")) - 220.0) < 1e-6
                # Supervisione umana: modifica libera della nota prima di salvare
                page.fill("#atlas-cert-notes", "Verificato da operatore da PDF")
                page.get_by_role("button", name="Salva nell'Atlante").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
                assert "LAT-045-2026-991" in page.locator("#atlas-assets-table").inner_text(), (
                    "Certificato bilancia importato da PDF non salvato nell'Atlante."
                )

                # 7h. Lettura PDF CRM (CoA) -> creazione automatica nuova scheda CRM
                crm_pdf_issue = (today - timedelta(days=2)).isoformat()
                crm_pdf_exp = (today + timedelta(days=300)).isoformat()
                crm_pdf = tmp_path / "CoA_Piombo_1000.pdf"
                crm_pdf.write_bytes(
                    make_pdf_bytes_via_browser([
                        "CERTIFICATE OF ANALYSIS - CERTIFIED REFERENCE MATERIAL (ISO 17034)",
                        "Certificate No.: COA-PB-2026-07",
                        "Manufacturer: CPAchem Ltd",
                        "Product Code: CRM-PB-1000",
                        "Product Name: Lead Standard 1000 mg/L",
                        "Lot No.: LOT-PB-8812",
                        f"Issue Date: {crm_pdf_issue}",
                        f"Expiry Date: {crm_pdf_exp}",
                        "Certified Concentration: 1000 +/- 5 mg/L (k = 2)",
                        "Matrix: HNO3 2% in H2O",
                    ])
                )
                page.set_input_files("#atlas-pdf-file-input", str(crm_pdf))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                assert page.input_value("#atlas-pdf-category") == "crm", (
                    f"Categoria CRM non rilevata automaticamente: {page.input_value('#atlas-pdf-category')}"
                )
                assert page.input_value("#atlas-pdf-code") == "CRM-PB-1000"
                assert page.input_value("#atlas-pdf-serial") == "LOT-PB-8812"
                assert float(page.input_value("#atlas-m-crm-val")) == 1000.0
                assert float(page.input_value("#atlas-m-crm-unc")) == 5.0
                assert page.input_value("#atlas-m-crm-unit") == "mg/L"
                assert "HNO3" in page.input_value("#atlas-m-crm-matrix")
                page.get_by_role("button", name="Salva nell'Atlante").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
                assert "CRM-PB-1000" in page.locator("#atlas-assets-table").inner_text()

                # 7i. Lettura PDF Pipetta ISO 8655 (3 punti in uL -> mL) e creazione nuova scheda
                pip_pdf = tmp_path / "Taratura_Pipetta_P1000.pdf"
                pip_pdf.write_bytes(
                    make_pdf_bytes_via_browser([
                        "RAPPORTO DI TARATURA PIPETTA A PISTONE - ISO 8655",
                        "Rapporto n.: CAL-PIP-2026-11",
                        "Laboratorio di taratura: Centro LAT 112",
                        f"Data emissione: {bal_pdf_issue}",
                        f"Data scadenza: {bal_pdf_exp}",
                        "Codice strumento: PIP-1000-NEW",
                        "Costruttore: Eppendorf",
                        "Modello: Research Plus 100-1000 uL",
                        "Matricola: EP-55412",
                        "100 uL   99.7 uL   U_rel = 0.85 %",
                        "500 uL   499.5 uL  U_rel = 0.45 %",
                        "1000 uL  999.2 uL  U_rel = 0.30 %",
                    ])
                )
                page.set_input_files("#atlas-pdf-file-input", str(pip_pdf))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                assert page.input_value("#atlas-pdf-category") == "pipette", (
                    f"Categoria Pipetta non rilevata: {page.input_value('#atlas-pdf-category')}"
                )
                pip_rows_count = page.locator("#atlas-pdf-metrology-wrapper .atlas-pipette-row").count()
                assert pip_rows_count == 3, f"Attesi 3 punti di taratura pipetta estratti dal PDF, trovati: {pip_rows_count}"
                page.get_by_role("button", name="Salva nell'Atlante").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
                assert "PIP-1000-NEW" in page.locator("#atlas-assets-table").inner_text()

                # 7j. Gestione trasparente di un PDF scansionato/senza testo (avviso giallo, nessun errore JS)
                scan_pdf = tmp_path / "Scansione_Senza_Testo.pdf"
                scan_pdf.write_bytes(make_pdf_bytes_via_browser([]))
                page.set_input_files("#atlas-pdf-file-input", str(scan_pdf))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                scan_modal_text = page.locator("#form-modal-body").inner_text()
                assert "PDF solo-immagine" in scan_modal_text, (
                    "Avviso per PDF solo-immagine senza testo non visualizzato."
                )
                page.get_by_role("button", name="Annulla").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # 7k. Sincronizzazione controllata singola (Tappa 3): Bilancia_Analitica PDF -> Libreria Bilance
            sync_all_label_before = page.locator("#btn-atlas-sync-all").inner_text()
            assert "(2)" in sync_all_label_before, (
                f"Atteso contatore (2) sul pulsante Sincronizza Librerie (Bilancia + Pipetta), trovato: {sync_all_label_before}"
            )
            bal_row = page.locator("#atlas-assets-table tr", has_text="Bilancia_Analitica").first
            assert "Da aggiornare in Libreria" in bal_row.inner_text(), (
                "Badge 'Da aggiornare in Libreria' mancante per Bilancia_Analitica dopo import PDF."
            )
            bal_row.locator("button[data-atlas-action='sync-library']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            diff_modal_text = page.locator("#form-modal-body").inner_text()
            assert "0.000082" in diff_modal_text and "0.00027" in diff_modal_text, (
                f"Tabella Prima/Dopo bilancia non mostra vecchio e nuovo alpha: {diff_modal_text[:400]}"
            )
            page.get_by_role("button", name="Applica alla Libreria").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            synced_bal = page.evaluate("() => appState.libraries.balances['Bilancia_Analitica']")
            assert abs(synced_bal["alpha"] - 0.00027) < 1e-9 and abs(synced_bal["beta"] - 7.13e-6) < 1e-10, (
                f"Libreria Bilance non aggiornata dopo sincronizzazione: {synced_bal}"
            )
            assert "Allineata (Bilancia_Analitica)" in page.locator("#atlas-assets-table").inner_text(), (
                "Badge 'Allineata (Bilancia_Analitica)' non aggiornato dopo sincronizzazione."
            )

            # 7l. Sincronizzazione multipla (Tappa 3): creazione nuova voce PIP-1000-NEW in Libreria Pipette
            sync_all_label_mid = page.locator("#btn-atlas-sync-all").inner_text()
            assert "(1)" in sync_all_label_mid, (
                f"Atteso contatore (1) residuo sul pulsante Sincronizza Librerie, trovato: {sync_all_label_mid}"
            )
            page.click("#btn-atlas-sync-all")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            batch_modal_text = page.locator("#form-modal-body").inner_text()
            assert "PIP-1000-NEW" in batch_modal_text and "Crea nuova voce" in batch_modal_text, (
                f"PIP-1000-NEW non presente nella modale di sincronizzazione multipla: {batch_modal_text[:400]}"
            )
            page.get_by_role("button", name="Applica Selezionati").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            synced_pip = page.evaluate("() => appState.libraries.pipettes['PIP-1000-NEW']")
            assert synced_pip is not None and len(synced_pip.get("calibrationPoints", [])) == 3, (
                f"Pipetta PIP-1000-NEW non creata correttamente in Libreria Pipette: {synced_pip}"
            )
            assert page.locator("#btn-atlas-sync-all").inner_text().strip() == "Sincronizza Librerie", (
                "Contatore pendenti non azzerato dopo sincronizzazione multipla."
            )
            # Verifica visiva nella scheda Libreria Pipette
            page.click("#subtab-pipette")
            assert "PIP-1000-NEW" in page.locator("#pipette-library-table").inner_text(), (
                "PIP-1000-NEW non visibile nella tabella della Libreria Pipette."
            )
            page.click("#subtab-atlante")

            # 7m. Catalogo Profili di Accettabilità (Tappa 4) + 3° foglio Profili_Criteri nell'export Excel
            assert "Profili_Criteri" in atlas_sheets, (
                f"Foglio 'Profili_Criteri' mancante nel Registro Excel dell'Atlante: {atlas_sheets}"
            )
            page.click("#btn-atlas-criteria-manager")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            crit_mgr_text = page.locator("#form-modal-body").inner_text()
            assert "SNPA 34/2021" in crit_mgr_text and "ISO 8655-2:2022" in crit_mgr_text and "EURAMET cg-18" in crit_mgr_text, (
                "Profili ufficiali predefiniti mancanti nel Catalogo Criteri di Accettabilità."
            )
            assert "USP <41>" not in crit_mgr_text, (
                "Il profilo rimosso USP <41> non deve più comparire nel Catalogo Criteri di Accettabilità."
            )
            page.locator("#form-modal-footer").get_by_role("button", name="Chiudi", exact=True).click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # 7n. Verifica Accettabilità VERDE (CONFORME) su CRM-PB-1000 + scaricamento Verbale Conferma Metrologica PDF
            crm_row = page.locator("#atlas-assets-table tr", has_text="CRM-PB-1000").first
            crm_row.locator("button[data-atlas-action='verify-cert']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            crm_eval_text = page.locator("#acc-eval-preview").inner_text()
            assert "CONFORME (IDONEO)" in crm_eval_text.upper(), (
                f"Atteso esito CONFORME per CRM-PB-1000 (U_rel 0.5% <= 2%), trovato: {crm_eval_text[:300]}"
            )
            page.fill("#acc-verified-by", "Dott.ssa Bianchi (Resp. Qualita)")
            page.check("#acc-download-pdf")
            with page.expect_download(timeout=15000) as conf_pdf_dl_info:
                page.get_by_role("button", name="Salva Conferma Metrologica").click()
            conf_pdf_dl = conf_pdf_dl_info.value
            conf_pdf_path = Path(conf_pdf_dl.path())
            assert conf_pdf_dl.suggested_filename.startswith("Verbale_Conferma_Metrologica_CRM-PB-1000_")
            assert conf_pdf_path.stat().st_size > 2500, "Verbale Conferma Metrologica PDF troppo piccolo o vuoto."
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert "Accettabilità: Conforme" in page.locator("#atlas-assets-table tr", has_text="CRM-PB-1000").first.inner_text()

            # 7o. Verifica Accettabilità GIALLA (ZONA DI GUARDIA ILAC-G8) e passaggio a VERDE con correzione su TERM-01
            page.evaluate("""() => {
                const term = appState.libraries.calibrationAtlas.assets.find(a => a.code === 'TERM-01');
                const cert = term.certificates[0];
                cert.metrology.maxError = 0.9;
                cert.metrology.maxUncertainty = 0.2;
                cert.metrology.unit = '°C';
                cert.metrology.usageMode = 'without_correction';
            }""")
            page.locator("#atlas-assets-table tr", has_text="TERM-01").first.locator("button[data-atlas-action='verify-cert']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            guard_text = page.locator("#acc-eval-preview").inner_text()
            assert "CON RISERVA" in guard_text.upper() and "ZONA DI GUARDIA" in guard_text.upper(), (
                f"Attesa Zona di Guardia ILAC-G8 (0.9 + 0.2 = 1.1 > 1.0) per TERM-01, trovato: {guard_text[:300]}"
            )
            # Cambia modalità in "with_correction": U=0.2 <= 1.0 e TUR=5 >= 3 -> diventa CONFORME
            page.select_option("#acc-usage-mode", "with_correction")
            corr_text = page.locator("#acc-eval-preview").inner_text()
            assert "CONFORME (IDONEO)" in corr_text.upper(), (
                f"Atteso passaggio a CONFORME con correzione (TUR=5), trovato: {corr_text[:300]}"
            )
            # Rimette senza correzione per salvare esito GIALLO (Con riserva) con nota tecnica
            page.select_option("#acc-usage-mode", "without_correction")
            page.fill("#acc-verified-by", "Dott.ssa Bianchi")
            page.fill("#acc-decision-note", "Zona di guardia: uso ammesso applicando correzione del certificato.")
            page.get_by_role("button", name="Salva Conferma Metrologica").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)
            assert "Accettabilità: Con riserva" in page.locator("#atlas-assets-table tr", has_text="TERM-01").first.inner_text()

            # 7p. Verifica Accettabilità ROSSA (NON CONFORME) su Bilancia (profilo Gravimetria SST) e verifica ISO 8655-2:2022 Pipetta
            bal_row_t4 = page.locator("#atlas-assets-table tr", has_text="Bilancia_Analitica").first
            bal_row_t4.locator("button[data-atlas-action='verify-cert']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.select_option("#acc-profile-select", "prof-bal-sst")
            fail_text = page.locator("#acc-eval-preview").inner_text()
            assert "NON CONFORME" in fail_text.upper(), (
                f"Atteso esito NON CONFORME su Bilancia_Analitica con profilo Gravimetria SST (U_gl/W_op > 0.50%), trovato: {fail_text[:300]}"
            )
            page.get_by_role("button", name="Annulla").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            iso_pip_check = page.evaluate("""() => {
                const prof = getAtlasCriteriaProfileById('prof-pip-iso8655-single');
                const dummyAsset = { category: 'pipette', code: 'TEST-PIP' };
                const validCert = {
                    issueDate: '2026-01-01', expiryDate: '2028-01-01',
                    metrology: {
                        nominalVolumeMl: 1.0, channelType: 'single',
                        calibrationPoints: [
                            { volume: 0.1, U_rel_percent: 2.0, sysErrorPercent: 4.0, randErrorPercent: 1.5 },
                            { volume: 1.0, U_rel_percent: 0.5, sysErrorPercent: 0.5, randErrorPercent: 0.2 }
                        ]
                    }
                };
                const failCert = {
                    issueDate: '2026-01-01', expiryDate: '2028-01-01',
                    metrology: {
                        nominalVolumeMl: 1.0, channelType: 'single',
                        calibrationPoints: [
                            { volume: 1.0, U_rel_percent: 0.5, sysErrorPercent: 1.5, randErrorPercent: 0.2 }
                        ]
                    }
                };
                return {
                    ok: evaluateCalibrationAcceptability(dummyAsset, validCert, prof).status,
                    fail: evaluateCalibrationAcceptability(dummyAsset, failCert, prof).status
                };
            }""")
            assert iso_pip_check["ok"] == "conforme" and iso_pip_check["fail"] == "non_conforme", (
                f"Verifica ISO 8655-2:2022 pipette non coerente: {iso_pip_check}"
            )

            # 7q. CRM multi-componente da PDF (25 analiti stile Agilent), 4° foglio Excel Componenti_CRM,
            #     verifica accettabilità multi-componente e Verbale Conferma Metrologica PDF con allegato analiti
            assert "Componenti_CRM" in atlas_sheets, (
                f"Foglio 'Componenti_CRM' mancante nel Registro Excel dell'Atlante: {atlas_sheets}"
            )
            with tempfile.TemporaryDirectory() as tmp_multi_dir:
                multi_pdf_path = Path(tmp_multi_dir) / "CRM_Multi_25_IPA.pdf"
                multi_lines = [
                    "Certificate of Analysis | Product Information Sheet",
                    "Reference Material",
                    "Product Name: PAH Multi Standard 25  Lot Number: 0009912345",
                    f"Product Number: PM-025-TEST  Lot Issue Date: {crm_pdf_issue}",
                    f"Storage Conditions: Store Frozen.  Expiration Date: {crm_pdf_exp}",
                    "Component Name  Concentration  Uncertainty  Unit  CAS  Analyte Lot",
                ]
                for idx_c in range(1, 26):
                    multi_lines.append(
                        f"analyte-pah-{idx_c:02d}  200.{idx_c % 9}  +/-  1.0  ug/mL  {100 + idx_c}-20-{(idx_c % 9)}  RM{10000 + idx_c}"
                    )
                multi_lines.extend([
                    "Matrix: methylene chloride",
                    "ANAB registered ISO 17034 Cert# AR-1936",
                    "Contact chem-standards-support@agilent.com - www.agilent.com",
                ])
                multi_pdf_path.write_bytes(make_pdf_bytes_via_browser(multi_lines))

                page.set_input_files("#atlas-pdf-file-input", str(multi_pdf_path))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                assert page.input_value("#atlas-pdf-category") == "crm"
                assert page.input_value("#atlas-cert-issuer") == "Agilent Technologies", (
                    f"Produttore Agilent non riconosciuto: {page.input_value('#atlas-cert-issuer')}"
                )
                assert page.input_value("#atlas-pdf-code") == "PM-025-TEST"
                comp_rows_count = page.locator("#atlas-crm-components-tbody .atlas-crm-comp-row").count()
                assert comp_rows_count == 25, f"Attesi 25 componenti CRM estratti dal PDF, trovati: {comp_rows_count}"
                # Verifica filtro rapido nella tabella componenti
                page.fill("#atlas-crm-comp-search", "pah-17")
                visible_after_filter = page.locator("#atlas-crm-components-tbody .atlas-crm-comp-row:not(.hidden)").count()
                assert visible_after_filter == 1, f"Filtro tabella CRM non funzionante: atteso 1 visibile, trovati {visible_after_filter}"
                page.fill("#atlas-crm-comp-search", "")
                page.get_by_role("button", name="Salva nell'Atlante").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            assert "PM-025-TEST" in page.locator("#atlas-assets-table").inner_text()
            assert "25 componenti" in page.locator("#atlas-assets-table tr", has_text="PM-025-TEST").first.inner_text()

            # Verifica Accettabilità su CRM multi-componente (25/25 conformi) + Verbale PDF con Allegato Componenti
            multi_row = page.locator("#atlas-assets-table tr", has_text="PM-025-TEST").first
            multi_row.locator("button[data-atlas-action='verify-cert']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            multi_eval_txt = page.locator("#acc-eval-preview").inner_text()
            assert "CONFORME (IDONEO)" in multi_eval_txt.upper() and "25" in multi_eval_txt, (
                f"Verifica multi-componente 25 analiti non coerente: {multi_eval_txt[:300]}"
            )
            page.fill("#acc-verified-by", "Dott.ssa Bianchi")
            page.check("#acc-download-pdf")
            with page.expect_download(timeout=15000) as multi_pdf_dl_info:
                page.get_by_role("button", name="Salva Conferma Metrologica").click()
            multi_pdf_dl = multi_pdf_dl_info.value
            assert Path(multi_pdf_dl.path()).stat().st_size > 3500, "Verbale PDF multi-componente troppo piccolo."
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # Verifica che se anche 1 solo componente su 25 sfora U_rel%, l'esito diventa NON CONFORME
            multi_fail_check = page.evaluate("""() => {
                const prof = getAtlasCriteriaProfileById('prof-crm-iso17034');
                const asset = appState.libraries.calibrationAtlas.assets.find(a => a.code === 'PM-025-TEST');
                const certClone = deepCopy(asset.certificates[0]);
                certClone.metrology.components[12].uncertainty = 12.0; // 6% > 2%
                const res = evaluateCalibrationAcceptability(asset, certClone, prof);
                return { status: res.status, hasAnalyteMention: res.checks.some(c => c.name.includes('analyte-pah-13')) };
            }""")
            assert multi_fail_check["status"] == "non_conforme" and multi_fail_check["hasAnalyteMention"], (
                f"Verifica anomalia singolo componente CRM non coerente: {multi_fail_check}"
            )

            # Verifica Opzione A: profilo CRM collegato a più metodi, normalizzazione k=2 e rispetto spunta requireIso17034
            crm_linked_check = page.evaluate("""() => {
                const asset = appState.libraries.calibrationAtlas.assets.find(a => a.code === 'PM-025-TEST');
                const mkCert = (val, unc, kVal = 2) => ({
                    ...deepCopy(asset.certificates[0]),
                    metrology: {
                        k: kVal,
                        unit: 'mg/L',
                        components: [{ name: 'Pb', cas: '7439-92-1', nominalValue: val, uncertainty: unc, unit: 'mg/L' }]
                    }
                });
                const profMulti = {
                    id: 'prof-test-multi',
                    category: 'crm',
                    name: 'CRM Test Multi-Metodo',
                    sourceRef: 'Libreria Metodi',
                    params: { limitMode: 'methods', linkedMethodIds: ['metodo_metalli', 'metodo_anioni'], requireIso17034: true }
                };
                // metodo_metalli=3.0%, metodo_anioni=2.0% -> limite effettivo = 2.0%
                const rFail = evaluateCalibrationAcceptability(asset, mkCert(1000, 25, 2), profMulti); // 2.5% > 2.0%
                const rPass = evaluateCalibrationAcceptability(asset, mkCert(1000, 15, 2), profMulti); // 1.5% <= 2.0%
                // Normalizzazione k=1 -> k=2: 15/1000 = 1.5% a k=1 => 3.0% a k=2 > 2.0%
                const rK1 = evaluateCalibrationAcceptability(asset, mkCert(1000, 15, 1), profMulti);
                // Rispetto spunta requireIso17034
                const profNoIso = { ...profMulti, params: { ...profMulti.params, requireIso17034: false } };
                const formalNoAcc = { accreditedIssuer: false, siTraceability: true, rangeCovered: true, validDate: true };
                const rNoIso = evaluateCalibrationAcceptability(asset, mkCert(1000, 15, 2), profNoIso, formalNoAcc);
                const rWithIso = evaluateCalibrationAcceptability(asset, mkCert(1000, 15, 2), profMulti, formalNoAcc);
                // Metodo rimosso/mancante -> zona di guardia
                const profMissing = {
                    id: 'prof-test-missing',
                    category: 'crm',
                    name: 'CRM Test Missing',
                    sourceRef: 'Test',
                    params: { limitMode: 'methods', linkedMethodIds: ['metodo_inesistente'], requireIso17034: true }
                };
                const rMissing = evaluateCalibrationAcceptability(asset, mkCert(1000, 15, 2), profMissing);

                return {
                    effLimit: rPass.effectiveCrmLimit,
                    rFailStatus: rFail.status,
                    rPassStatus: rPass.status,
                    rK1Status: rK1.status,
                    rK1MentionsK2: rK1.checks.some(c => c.measuredText.includes('k=2')),
                    rNoIsoStatus: rNoIso.status,
                    rWithIsoStatus: rWithIso.status,
                    rMissingStatus: rMissing.status
                };
            }""")
            assert crm_linked_check["effLimit"] == 2.0, f"Atteso limite più severo 2.0%, ottenuto: {crm_linked_check}"
            assert crm_linked_check["rFailStatus"] == "non_conforme", f"Atteso non_conforme su 2.5% > 2.0%: {crm_linked_check}"
            assert crm_linked_check["rPassStatus"] == "conforme", f"Atteso conforme su 1.5% <= 2.0%: {crm_linked_check}"
            assert crm_linked_check["rK1Status"] == "non_conforme" and crm_linked_check["rK1MentionsK2"], (
                f"Normalizzazione automatica k=1 -> k=2 non riuscita: {crm_linked_check}"
            )
            assert crm_linked_check["rNoIsoStatus"] == "conforme", f"requireIso17034=false non rispettato: {crm_linked_check}"
            assert crm_linked_check["rWithIsoStatus"] == "con_riserva", f"requireIso17034=true non rispettato: {crm_linked_check}"
            assert crm_linked_check["rMissingStatus"] == "con_riserva", f"Metodo mancante deve dare con_riserva: {crm_linked_check}"


            # Controlla anche l'export Excel aggiornato con tutti i 25 analiti nel foglio Componenti_CRM
            with page.expect_download(timeout=15000) as atlas_multi_xl_info:
                page.click("#btn-atlas-export-excel")
            atlas_multi_xl_path = Path(atlas_multi_xl_info.value.path())
            atlas_multi_sheets = read_xlsx_sheet_names(atlas_multi_xl_path)
            assert "Componenti_CRM" in atlas_multi_sheets, f"Foglio Componenti_CRM mancante: {atlas_multi_sheets}"
            with zipfile.ZipFile(atlas_multi_xl_path, "r") as zf:
                comp_idx = atlas_multi_sheets.index("Componenti_CRM") + 1
                comp_xml = zf.read(f"xl/worksheets/sheet{comp_idx}.xml").decode("utf-8", errors="ignore")
                comp_row_count = comp_xml.count("<row ")
                assert comp_row_count >= 26, f"Foglio Componenti_CRM atteso >= 26 righe (intestazione + 25 analiti), trovate {comp_row_count}"

            # 7r. Controllo anti-duplicati (SHA-256 anche se rinominato) + Importazione Massiva PDF (Passo 2)
            with tempfile.TemporaryDirectory() as tmp_batch_dir:
                b_dir = Path(tmp_batch_dir)
                # File 1: Nuovo CRM (verrà importato nel batch)
                batch_new_1 = b_dir / "CRM_Batch_Nuovo_1.pdf"
                batch_new_1_bytes = make_pdf_bytes_via_browser([
                    "CERTIFICATE OF ANALYSIS - CERTIFIED REFERENCE MATERIAL (ISO 17034)",
                    "Certificate No.: COA-BATCH-001",
                    "Manufacturer: CPAchem Ltd",
                    "Product Code: CRM-BATCH-CD",
                    "Product Name: Cadmium Standard 100 mg/L",
                    "Lot No.: LOT-CD-901",
                    f"Issue Date: {crm_pdf_issue}",
                    f"Expiry Date: {crm_pdf_exp}",
                    "Cadmium  100.0  +/-  0.5  mg/L  7440-43-9  RM-CD1",
                    "Matrix: HNO3 2%",
                ])
                batch_new_1.write_bytes(batch_new_1_bytes)

                # File 2: Copia IDENTICA del File 1 ma con nome diverso (deve essere bloccato come doppione nello stesso blocco!)
                batch_dup_same_block = b_dir / "Copia_Rinominata_Cadmio.pdf"
                batch_dup_same_block.write_bytes(batch_new_1_bytes)

                # File 3: Nuova vetreria da importare in blocco
                batch_new_2 = b_dir / "Matraccio_Batch_250.pdf"
                batch_new_2.write_bytes(make_pdf_bytes_via_browser([
                    "CERTIFICATO DI TARATURA VETRERIA VOLUMETRICA",
                    "Certificato n.: CERT-GLASS-250-B",
                    "Laboratorio di taratura: Centro LAT 099",
                    f"Data emissione: {crm_pdf_issue}",
                    f"Data scadenza: {crm_pdf_exp}",
                    "Codice strumento: MAT-250-BATCH",
                    "Descrizione: Matraccio tarato 250 mL Classe A (ISO 1042)",
                    "Volume nominale: 250 mL",
                    "Tolleranza: +/- 0.15 mL",
                ]))

                # File 4: Doppione logico di CRM-PB-1000 già salvato in Atlante al passo 7h
                batch_dup_atlas = b_dir / "Copia_Piombo_Gia_Importato.pdf"
                batch_dup_atlas.write_bytes(make_pdf_bytes_via_browser([
                    "CERTIFICATE OF ANALYSIS - CERTIFIED REFERENCE MATERIAL (ISO 17034)",
                    "Certificate No.: COA-PB-2026-07",
                    "Manufacturer: CPAchem Ltd",
                    "Product Code: CRM-PB-1000",
                    "Product Name: Lead Standard 1000 mg/L",
                    "Lot No.: LOT-PB-8812",
                    f"Issue Date: {crm_pdf_issue}",
                    f"Expiry Date: {crm_pdf_exp}",
                    "Certified Concentration: 1000 +/- 5 mg/L (k = 2)",
                ]))

                # A) Verifica avviso anti-duplicati anche nell'importazione singola
                page.set_input_files("#atlas-pdf-file-input", str(batch_dup_atlas))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                assert page.locator("#atlas-pdf-duplicate-banner").is_visible(), (
                    "Banner anti-duplicati non visibile nell'importazione singola di un certificato già presente."
                )
                assert "Importa comunque (forza)" in page.locator("#form-modal-footer").inner_text(), (
                    "Pulsante di avviso 'Importa comunque (forza)' mancante sul doppione singolo."
                )
                page.get_by_role("button", name="Annulla").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

                # B) Importazione Massiva con tutti e 4 i file insieme (2 nuovi pronti + 2 doppioni saltati!)
                page.set_input_files(
                    "#atlas-pdf-batch-input",
                    [str(batch_new_1), str(batch_dup_same_block), str(batch_new_2), str(batch_dup_atlas)],
                )
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                page.wait_for_function(
                    "() => document.getElementById('atlas-batch-kpi-total')?.textContent === '4' && document.getElementById('atlas-batch-progress')?.classList.contains('hidden')",
                    timeout=20000,
                )
                assert page.locator("#atlas-batch-kpi-ready").inner_text().strip() == "2", (
                    f"Attesi 2 file pronti nel batch, trovati: {page.locator('#atlas-batch-kpi-ready').inner_text()}"
                )
                assert page.locator("#atlas-batch-kpi-dup").inner_text().strip() == "2", (
                    f"Attesi 2 doppioni rilevati nel batch (1 in Atlante + 1 copia rinominata nel blocco), trovati: {page.locator('#atlas-batch-kpi-dup').inner_text()}"
                )
                confirm_btn_txt = page.locator("#form-modal-footer button[data-confirm='true']").inner_text()
                assert "Importa Selezionati (2)" in confirm_btn_txt, (
                    f"Contatore pulsante Importa Selezionati non corretto: {confirm_btn_txt}"
                )

                # Prova modifica inline di una riga nella sala d'attesa prima del salvataggio in blocco
                page.locator(".btn-batch-edit-item").first.click()
                page.locator("#atlas-batch-edit-view").wait_for(state="visible", timeout=5000)
                page.fill("#atlas-cert-notes", "Verificato in sala d'attesa massiva")
                page.click("#btn-atlas-batch-edit-apply")
                page.locator("#atlas-batch-list-view").wait_for(state="visible", timeout=5000)

                # Salva in blocco i 2 certificati pronti
                page.locator("#form-modal-footer button[data-confirm='true']").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

                atlas_txt_after_batch = page.locator("#atlas-assets-table").inner_text()
                assert "CRM-BATCH-CD" in atlas_txt_after_batch and "MAT-250-BATCH" in atlas_txt_after_batch, (
                    "Le nuove schede importate dal batch non compaiono nell'Atlante."
                )

                # C) Verifica parsing stile Giorgio Bormac (spazi spezzati, data emissione su riga sotto, dominio vs NIST, unità pH)
                bormac_check = page.evaluate("""() => {
                    const rawLines = [
                        "Certificate of Analysis",
                        "Buffer Solution pH 7.00 (25°C)",
                        "Product Number / Codice / Artikel Nr. / Cat n°:  51100043 / 51100143 / 51100243",
                        "Lot Number / Lotto / Chargen Nr. / Lote n. :  2 0205519",
                        "Expiry date / Scadenza / Verfallsdatum / Fecha de caducidad :  3 1 / 0 5 /202 8",
                        "Actual value / Valore riscontrato / Wert / Valor actual :  7 . 00 ( 25°C , 1 3 /0 5 / 202 5 )",
                        "Accuracy / Accuratezza / Genauigkeit / Precisión:  ± 0.0 2",
                        "pH 6.9 8 – 7.0 2 (25°C)",
                        "Measurement taken by comparison with standard referable to National Institute of Standards and Technology",
                        "D ate of issue of the certificate / Data del certificato",
                        "11 /0 6 / 202 5",
                        "info@giorgiobormac.com"
                    ];
                    const repaired = rawLines.map(repairSplitTokensInPdfLine);
                    const p = parseCalibrationCertificateText({
                        plainText: repaired.join('\\n'),
                        lines: repaired,
                        fileName: 'CRM_51100043_TEST.pdf',
                        pageCount: 1,
                        isLikelyScanned: false
                    });
                    return {
                        cat: p.category,
                        issuer: p.issuer,
                        code: p.code,
                        lot: p.serialOrLot,
                        name: p.name,
                        issueDate: p.issueDate,
                        expiryDate: p.expiryDate,
                        val: p.metrology.nominalValue,
                        unc: p.metrology.uncertainty,
                        unit: p.metrology.unit
                    };
                }""")
                assert bormac_check["cat"] == "crm" and bormac_check["issuer"] == "Giorgio Bormac", f"Bormac issuer/cat errati: {bormac_check}"
                assert bormac_check["code"] == "51100043" and bormac_check["lot"] == "20205519", f"Bormac codice/lotto errati: {bormac_check}"
                assert bormac_check["issueDate"] == "2025-06-11" and bormac_check["expiryDate"] == "2028-05-31", f"Bormac date errate: {bormac_check}"
                assert bormac_check["val"] == 7 and bormac_check["unc"] == 0.02 and bormac_check["unit"] == "pH", f"Bormac metrologia pH errata: {bormac_check}"

                # D) Verifica PDF solo-immagine in importazione massiva: categoria crm da nome file, niente falso positivo 'testo', anteprima canvas attiva
                scan_pdf = b_dir / "CRM_SCAN_TEST_2026.pdf"
                scan_pdf.write_bytes(make_pdf_bytes_via_browser([]))
                page.set_input_files("#atlas-pdf-batch-input", [str(scan_pdf)])
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                page.wait_for_function(
                    "() => document.getElementById('atlas-batch-kpi-total')?.textContent === '1' && document.getElementById('atlas-batch-progress')?.classList.contains('hidden')",
                    timeout=15000,
                )
                assert "Vedi / Modifica" in page.locator("#atlas-batch-table-body").inner_text(), (
                    "Pulsante 'Vedi / Modifica' mancante per PDF solo-immagine in sala d'attesa."
                )
                page.locator(".btn-batch-edit-item").first.click()
                page.locator("#atlas-pdf-preview-canvas:not(.hidden)").wait_for(state="visible", timeout=10000)
                assert page.input_value("#atlas-pdf-category") == "crm", "PDF solo-immagine CRM_SCAN_TEST deve essere riconosciuto come categoria crm."
                assert page.input_value("#atlas-pdf-manufacturer") == "", "PDF solo-immagine non deve produrre falsi positivi di marca (es. 'testo')."
                page.locator("#btn-atlas-batch-edit-cancel").click()
                page.locator("#atlas-batch-list-view").wait_for(state="visible", timeout=5000)
                page.locator("#form-modal-footer button").first.click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)


                # C) Ricaricamento della copia rinominata del file appena salvato -> deve essere rilevata via SHA-256!
                page.set_input_files("#atlas-pdf-file-input", str(batch_dup_same_block))
                page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=10000)
                dup_banner_txt = page.locator("#atlas-pdf-duplicate-banner").inner_text()
                assert "Identico file PDF già importato" in dup_banner_txt, (
                    f"Rilevazione impronta SHA-256 su file rinominato non scattata: {dup_banner_txt}"
                )
                page.get_by_role("button", name="Annulla").click()
                page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            print(
                f"  OK - Atlante Tarature (Tappe 1–4 + CRM multi-componente + Importazione Massiva e Anti-duplicati) verificato offline "
                f"(importazione, storico, semafori, filtri, export {atlas_dl.suggested_filename} [4 fogli incl. Componenti_CRM], "
                f"lettura PDF 25 analiti, batch multi-PDF con SHA-256 anti-duplicati, sync Librerie, Conferma Metrologica ILAC-G8 3 colori e {conf_pdf_dl.suggested_filename})."
            )

            # 7b. Verifica Criteri Generali Metodi (PMC / SNPA 34/2021) & Correlazione Budget Incertezza
            print("[7b/8] Verifica Criteri Generali Metodi e Correlazione Budget Incertezza...")
            page.click("#tab-librerie")
            page.locator("button[data-subtab-name='metodi']").click()
            methods_tbl_text = page.locator("#methods-library-table").inner_text()
            assert "5130" not in methods_tbl_text, "Trovato riferimento residuo al vecchio metodo 5130 nella tabella Metodi."
            assert "ISPRA MLG 117/2014 — Metodo 5135" in methods_tbl_text and "LCK1814 / LCK314" in methods_tbl_text, (
                "Riferimento MLG 117/2014 — Metodo 5135 o kit LCK1814/LCK314 su metodo_COD mancante."
            )
            cod_cfg = page.evaluate("""() => ({
                m: appState.libraries.methods['metodo_COD'],
                p: getMethodPerformance('metodo_COD', appState.libraries.methods['metodo_COD']),
                all: appState.libraries.methods,
                ipaNote: getMethodPerformance('metodo_IPA', appState.libraries.methods['metodo_IPA']).snpaNote
            })""")
            assert cod_cfg["m"]["u_rif_perc"] == 2.0 and cod_cfg["p"]["rangeMin"] == 7 and cod_cfg["p"]["rangeMax"] == 150, (
                f"Configurazione metodo_COD attesa U_rif=2% e range 7-150 mg/L, ottenuta: {cod_cfg}"
            )
            for mid, exp_urif in [("metodo_anioni", 2.0), ("metodo_CrVI", 2.0), ("metodo_metalli", 3.0), ("metodo_HOI", 5.0), ("metodo_NH4", 2.0), ("metodo_PO4", 2.0), ("metodo_NO3", 2.0)]:
                assert cod_cfg["all"][mid]["u_rif_perc"] == exp_urif, f"Atteso {mid}.u_rif_perc={exp_urif}, ottenuto: {cod_cfg['all'][mid]}"
            assert "[DA VERIFICARE]" in cod_cfg["ipaNote"], f"Nota [DA VERIFICARE] su metodo_IPA mancante: {cod_cfg['ipaNote']}"
            assert "30%" in methods_tbl_text and "Coerente" in methods_tbl_text, (
                "Soglie U_target SNPA o badge budget mancanti nella tabella Metodi."
            )

            # Verifica modale Budget & Criteri su metodo_CrVI (u_SNPA = 15% -> U k=2 = 30%, 1/5 = 6%, 1/3 = 10%)
            page.locator("button.btn-method-budget[data-name='metodo_CrVI']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            budget_modal_txt = page.locator("#form-modal-body").inner_text()
            assert "30.00%" in budget_modal_txt and "6.00%" in budget_modal_txt and "10.00%" in budget_modal_txt, (
                f"Soglie budget 1/5 (6.00%) e 1/3 (10.00%) non corrette per CrVI: {budget_modal_txt}"
            )
            page.locator("#form-modal-footer button").first.click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # Verifica modifica metodo (LOQ 30% VL + u_SNPA su metodo_PO4)
            page.locator("button.btn-edit-library-item[data-library='methods'][data-name='metodo_PO4']").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.fill("#form-field-perf-usnpa", "20")
            page.click("#btn-method-calc-loq30")
            assert page.input_value("#form-field-perf-loq-max") == "3", (
                f"Calcolo LOQ 30% VL su PO4 atteso '3', ottenuto: {page.input_value('#form-field-perf-loq-max')}"
            )
            live_prev_txt = page.locator("#method-budget-live-preview").inner_text()
            assert "40.00%" in live_prev_txt and "8.00%" in live_prev_txt, (
                f"Anteprima live budget metodo non aggiornata: {live_prev_txt}"
            )
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # Verifica Frontespizio + Analisi Statistica + Scheda Congruenza SNPA in Incertezza Estesa
            page.click("#tab-frontespizio")
            page.select_option("#project-method-select", "metodo_CrVI")
            summary_txt = page.locator("#project-method-criteria-summary").inner_text()
            assert "APAT CNR IRSA 3150" in summary_txt and "u_SNPA = 15%" in summary_txt, (
                f"Riepilogo metodo su Frontespizio non visualizzato correttamente: {summary_txt}"
            )

            page.click("#tab-statistica")
            # Assicura almeno un campione pronto e compila dati CrVI conformi (VL 5 ug/L, LOQ 1.0 <= 1.5 ug/L)
            if page.locator("#samples-container textarea[data-field='rawData']").count() == 0:
                page.click("#btn-add-sample")
            page.locator("#samples-container textarea[data-field='rawData']").first.fill("4.9\n5.0\n5.1\n5.0")
            page.locator("#samples-container input[data-field='expectedValue']").first.fill("5.0")
            page.locator("#samples-container input[data-field='loqValue']").first.fill("1.0")
            page.click("#calculate-btn")
            page.locator("#multi-choice-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.locator("#multi-choice-modal-body input[type='checkbox']").first.check()
            page.locator("#multi-choice-modal-footer button", has_text="Esegui Test").click()
            page.locator("#multi-choice-modal-backdrop").wait_for(state="hidden", timeout=5000)
            page.click("#tab-estesa")
            ext_txt = page.locator("#extended-uncertainty-container").inner_text()
            assert "Verifica Criteri Generali del Metodo" in ext_txt and "Sensibilità (LOQ vs 30% VL)" in ext_txt, (
                f"Scheda idoneità metodo / congruenza SNPA mancante: {ext_txt}"
            )
            snpa_cases = page.evaluate("""() => {
                const m = appState.libraries.methods['metodo_CrVI'];
                const baseSample = { id: 99, name: 'Test', unit: 'µg/L', expectedValue: 5.0, loqValue: 1.0 };
                const baseResult = { statistics: { mean: 5.0, cv_percent: 2.0, recovery: 100.0 }, error: null };
                const okEval = evaluateMethodSampleAcceptability({
                    sample: baseSample,
                    result: baseResult,
                    standardUncResult: { U_rel_perc: 20.0, k: 2, error: null },
                    guaranteedUncResult: null,
                    methodId: 'metodo_CrVI',
                    method: m
                });
                const failEval = evaluateMethodSampleAcceptability({
                    sample: { ...baseSample, loqValue: 2.5 },
                    result: baseResult,
                    standardUncResult: { U_rel_perc: 36.0, k: 2, error: null },
                    guaranteedUncResult: null,
                    methodId: 'metodo_CrVI',
                    method: m
                });
                return { ok: okEval.overallStatus, fail: failEval.overallStatus };
            }""")
            assert snpa_cases["ok"] == "ok" and snpa_cases["fail"] == "fail", (
                f"Valutazione congruenza SNPA / LOQ errata: {snpa_cases}"
            )
            print("  OK - Criteri Generali Metodi (PMC/SNPA 34/2021), LOQ 30% VL, Congruenza e Correlazione Budget verificati.")

            # 8. Verifica Tappa 1: Fosforo totale (metodo_PO4), riallineamento sicuro metodi e protezione anti-file-vecchio/merge
            print("[8/9] Verifica Tappa 1: metodo_PO4, riallineamento metodi predefiniti e Archivio Unico...")
            po4_info = page.evaluate("""() => {
                const m = appState.libraries.methods['metodo_PO4'];
                const p = getDefaultMethodPerformance('metodo_PO4');
                const bannerHidden = document.getElementById('preset-methods-update-banner').classList.contains('hidden');
                return {
                    name: m?.name,
                    cv_perc: m?.cv_perc,
                    rangeMin: p?.rangeMin,
                    rangeMax: p?.rangeMax,
                    cvMax: p?.cvMax,
                    uTargetSnpaPerc: p?.uTargetSnpaPerc,
                    sourceTier: p?.sourceTier,
                    snpaNote: p?.snpaNote || '',
                    bannerHidden
                };
            }""")
            assert po4_info["name"] == "Fosforo totale / Fosfati (Sonda Spettrofotometrica)", f"Nome PO4 errato: {po4_info}"
            assert po4_info["rangeMin"] == 0.005 and po4_info["rangeMax"] == 0.8, f"Range ISO 6878 PO4 errato: {po4_info}"
            assert po4_info["cv_perc"] == 5.0 and po4_info["cvMax"] == 5.0, f"CV PO4 errato: {po4_info}"
            assert po4_info["uTargetSnpaPerc"] == 10.0 and po4_info["sourceTier"] == "tier_2_extension", f"uSNPA PO4 errato: {po4_info}"
            assert "Solfato" in po4_info["snpaNote"] and "Nessun valore di riferimento" in po4_info["snpaNote"], f"Nota esplicativa PO4 mancante: {po4_info}"
            assert po4_info["bannerHidden"] is True, "Su avvio pulito il banner aggiornamento metodi deve restare nascosto."

            # Simula archivio vecchio in localStorage con vetreria custom + scheda Atlante custom
            page.evaluate("""() => {
                const oldLib = deepCopy(appState.libraries);
                oldLib.presetMethodsVersion = 1;
                oldLib.revisionNumber = 4;
                oldLib.revision = '2026-12-20T10:00:00.000Z';
                oldLib.methods['metodo_PO4'].name = 'Fosfati (Vecchio)';
                oldLib.methods['metodo_PO4'].cv_perc = 10.0;
                oldLib.methods['metodo_PO4'].performance.cvMax = 10.0;
                oldLib.glassware['Matraccio Custom 75 mL'] = { volume: 75, uncertainty: 0.08 };
                oldLib.calibrationAtlas.assets.push({
                    id: 'asset-sync-test',
                    category: 'crm',
                    code: 'CRM-SYNC-01',
                    name: 'CRM Test Sync',
                    certificates: [{ id: 'cert-sync-1', certificateNumber: 'CERT-100', issueDate: '2026-01-10', expiryDate: '2027-01-10' }],
                    updatedAt: '2026-12-20T10:00:00.000Z'
                });
                localStorage.setItem('unccalib_libraries', JSON.stringify(oldLib));
                actionLoadLibraries();
                render();
            }""")

            page.click("#tab-librerie")
            page.locator("#preset-methods-update-banner").wait_for(state="visible", timeout=5000)
            page.click("#btn-sync-preset-methods-banner")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            after_preset_sync = page.evaluate("""() => {
                const lib = appState.libraries;
                const po4 = lib.methods['metodo_PO4'];
                const perf = getMethodPerformance('metodo_PO4', po4);
                return {
                    presetVer: lib.presetMethodsVersion,
                    revNum: lib.revisionNumber,
                    po4Name: po4.name,
                    po4Cv: perf.cvMax,
                    po4Snpa: perf.uTargetSnpaPerc,
                    customGlasswareKept: Boolean(lib.glassware['Matraccio Custom 75 mL']),
                    atlasKept: lib.calibrationAtlas.assets.some(a => a.code === 'CRM-SYNC-01')
                };
            }""")
            assert after_preset_sync["presetVer"] == 2 and after_preset_sync["revNum"] >= 5, f"Revisione non aggiornata: {after_preset_sync}"
            assert after_preset_sync["po4Name"] == "Fosforo totale / Fosfati (Sonda Spettrofotometrica)" and after_preset_sync["po4Cv"] == 5.0 and after_preset_sync["po4Snpa"] == 10.0
            assert after_preset_sync["customGlasswareKept"] and after_preset_sync["atlasKept"], f"Dati utente persi nel riallineamento: {after_preset_sync}"

            # Test blocco anti-file-vecchio + Unione Intelligente senza duplicati Atlante
            page.evaluate("""() => {
                const olderIncoming = deepCopy(appState.libraries);
                olderIncoming.revisionNumber = 2;
                olderIncoming.revision = '2026-12-01T09:00:00.000Z';
                olderIncoming.modifiedBy = 'Collega B';
                olderIncoming.glassware['Matraccio Vecchio File 30 mL'] = { volume: 30, uncertainty: 0.05 };
                const crm = olderIncoming.calibrationAtlas.assets.find(a => a.code === 'CRM-SYNC-01');
                crm.certificates.push({ id: 'cert-sync-dup', certificateNumber: 'CERT-100', issueDate: '2026-01-10', expiryDate: '2027-01-10' });
                crm.certificates.push({ id: 'cert-sync-2', certificateNumber: 'CERT-200', issueDate: '2026-06-15', expiryDate: '2027-06-15' });
                window.__tappa1MergePromise = openArchiveComparisonModal(olderIncoming, 'vecchio_archivio.json');
            }""")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            cmp_txt = page.locator("#form-modal-body").inner_text()
            assert "File più vecchio di quello aperto" in cmp_txt, f"Avviso anti-file-vecchio mancante: {cmp_txt}"
            page.locator("input[name='archive-import-mode'][value='merge']").check()
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            after_merge = page.evaluate("""async () => {
                const res = await window.__tappa1MergePromise;
                const lib = appState.libraries;
                const crm = lib.calibrationAtlas.assets.find(a => a.code === 'CRM-SYNC-01');
                const pillText = document.getElementById('library-sync-pill').innerText;
                return {
                    mode: res.mode,
                    hasLocalGlass: Boolean(lib.glassware['Matraccio Custom 75 mL']),
                    hasIncomingGlass: Boolean(lib.glassware['Matraccio Vecchio File 30 mL']),
                    certCount: crm ? crm.certificates.length : 0,
                    pillText
                };
            }""")
            assert after_merge["mode"] == "merge", f"Mode merge errato: {after_merge}"
            assert after_merge["hasLocalGlass"] and after_merge["hasIncomingGlass"], f"Vetreria persa nel merge: {after_merge}"
            assert after_merge["certCount"] == 2, f"Certificati non deduplicati nel merge (attesi 2, trovati {after_merge['certCount']})"
            assert "Modifiche non salvate" in after_merge["pillText"], f"Pillola modifiche non salvate assente: {after_merge}"
            print("  OK - metodo_PO4, riallineamento metodi predefiniti, avviso file vecchio e merge Atlante verificati.")

            # 9. Verifica Report di Progetto con Criteri Metodo, Budget e Congruenza SNPA (Estesa + Compatta + Retrocompatibilità)
            print("[9/10] Verifica Report di Progetto (PDF, Excel, Word Esteso e Compatto con Criteri/SNPA)...")
            page.evaluate("""() => {
                appState.project.projectName = 'Progetto_Test_Report_SNPA';
                appState.project.method = 'metodo_CrVI';
                appState.project.component = 'Cromo VI';
                appState.samples = [{
                    id: 'sample_snpa_1',
                    name: 'Campione_SNPA_Test',
                    unit: 'µg/L',
                    expectedValue: 5.0,
                    loqValue: 1.0,
                    data: '4.95\\n5.05\\n5.00',
                    prep: { matrixSpike: { enabled: false, steps: [] }, treatments: { enabled: false, steps: [] } },
                    calibration: { type: 'none', regression: {}, fr: {} }
                }];
                appState.results = {
                    sample_snpa_1: {
                        originalData: [4.95, 5.05, 5.00],
                        log: [{ type: 'info', message: 'Calcolo completato' }],
                        statistics: {
                            nominalValue: 5.0,
                            n: 3,
                            mean: 5.00,
                            min: 4.95,
                            max: 5.05,
                            stdDev: 0.05,
                            cv_percent: 1.00,
                            repeatability_limit_r: 0.14,
                            repeatability_limit_r_percent: 2.80,
                            recovery: 100.0
                        }
                    }
                };
                // Simula un vecchio file progetto privo di selections.idoneita
                appState.reportSettings = {
                    grouping: 'sample',
                    representation: 'extended',
                    selections: {
                        statistica: { dati_grezzi: false, log_analisi: false, statistiche_descrittive: true },
                        preparazione: { matrix_spike: false, treatments: false },
                        'taratura-retta': { dati: false, risultati: false, incertezza_livello: false },
                        'taratura-fr': { criterio: false, risultati: false, incertezza_livello: false },
                        estesa: { riepilogo: false, risultati: true }
                    }
                };
            }""")
            page.click("#tab-report-progetto")
            page.locator("#report-select-all-idoneita").wait_for(state="visible", timeout=5000)

            # Verifica che Report Completo attivi anche la nuova sezione su vecchio stato compatibilizzato
            page.click("#report-select-all-complete")
            sel_state = page.evaluate("""() => ({
                idoneita: appState.reportSettings.selections.idoneita,
                cbBudget: document.getElementById('report-item-idoneita-criteri-budget').checked,
                cbSnpa: document.getElementById('report-item-idoneita-congruenza-snpa').checked
            })""")
            assert sel_state["cbBudget"] and sel_state["cbSnpa"], f"Checkbox idoneità non selezionate: {sel_state}"
            assert sel_state["idoneita"]["criteri_budget"] and sel_state["idoneita"]["congruenza_snpa"], f"Stato idoneita non aggiornato: {sel_state}"

            # Verifica assenza simboli non supportati da jsPDF Helvetica nei blocchi generati
            report_check = page.evaluate("""() => {
                const d = gatherReportData();
                const serialized = JSON.stringify(d);
                return {
                    groups: d.groups.map(g => g.groupTitle),
                    hasForbiddenPdfGlyphs: /[≤≥→∞🟢🟡🔴]/.test(serialized)
                };
            }""")
            assert "Criteri e Budget Metodo" in report_check["groups"], f"Gruppo Criteri e Budget Metodo mancante: {report_check}"
            assert not report_check["hasForbiddenPdfGlyphs"], "Trovati caratteri non sicuri per jsPDF nel report"

            # Export Esteso: PDF, Excel e Word
            with page.expect_download(timeout=15000) as rep_pdf_dl:
                page.click("#btn-export-pdf")
            pdf_bytes = Path(rep_pdf_dl.value.path()).read_bytes()
            assert pdf_bytes.startswith(b"%PDF-") and len(pdf_bytes) > 2500, "PDF esteso non valido o vuoto"

            with page.expect_download(timeout=15000) as rep_xlsx_dl:
                page.click("#btn-export-excel")
            xlsx_path = Path(rep_xlsx_dl.value.path())
            ext_sheets = read_xlsx_sheets_text(xlsx_path)
            assert "Criteri e Budget Metodo" in ext_sheets, f"Sheet Criteri mancante in Excel Esteso: {list(ext_sheets)}"
            assert "Campione_SNPA_Test" in ext_sheets, f"Sheet campione mancante in Excel Esteso: {list(ext_sheets)}"
            budget_sheet_text = ext_sheets["Criteri e Budget Metodo"]
            sample_sheet_text = ext_sheets["Campione_SNPA_Test"]
            assert "Norma / Riferimento Ufficiale" in budget_sheet_text and "Margine Residuo Preparazione" in budget_sheet_text, (
                f"Contenuto Criteri/Budget mancante in Excel Esteso: {budget_sheet_text}"
            )
            assert "Idoneità Metodo e SNPA" in sample_sheet_text and "Congruenza incertezza (SNPA 34/2021 All. 3)" in sample_sheet_text, (
                f"Contenuto Idoneità/SNPA mancante in Excel Esteso: {sample_sheet_text}"
            )

            with page.expect_download(timeout=15000) as rep_docx_dl:
                page.click("#btn-export-word")
            docx_path = Path(rep_docx_dl.value.path())
            with zipfile.ZipFile(docx_path, "r") as zf:
                doc_xml = zf.read("word/document.xml").decode("utf-8", errors="ignore")
            assert "Norma / Riferimento Ufficiale" in doc_xml and "Idoneità Metodo e SNPA" in doc_xml, (
                "Sezioni Criteri/SNPA mancanti nel file Word (.docx)"
            )

            # Export Esteso raggruppato per Caratteristica -> verifica fogli Excel distinti senza collisione nomi
            page.click("#report-group-by-feature")
            with page.expect_download(timeout=15000) as rep_feat_xlsx_dl:
                page.click("#btn-export-excel")
            feat_sheets = read_xlsx_sheet_names(Path(rep_feat_xlsx_dl.value.path()))
            assert "Criteri e Budget Metodo" in feat_sheets and "Idoneità Metodo e SNPA" in feat_sheets, (
                f"Fogli per caratteristica mancanti: {feat_sheets}"
            )

            # Export Compatto (PDF + Excel): verifica nuove colonne e blocco budget
            page.click("#report-group-by-sample")
            page.click("#report-representation-compact")
            with page.expect_download(timeout=15000) as rep_cmp_pdf_dl:
                page.click("#btn-export-pdf")
            assert Path(rep_cmp_pdf_dl.value.path()).read_bytes().startswith(b"%PDF-"), "PDF compatto non valido"

            with page.expect_download(timeout=15000) as rep_cmp_xlsx_dl:
                page.click("#btn-export-excel")
            cmp_sheets = read_xlsx_sheets_text(Path(rep_cmp_xlsx_dl.value.path()))
            assert "Criteri e Budget Metodo" in cmp_sheets and "Report Compatto per Campione" in cmp_sheets, (
                f"Fogli Report Compatto mancanti: {list(cmp_sheets)}"
            )
            cmp_text = cmp_sheets["Report Compatto per Campione"]
            for col in ("Giudizio Metodo", "Congruenza SNPA", "u_SNPA Target (%)", "Sensibilità LOQ", "IDONEO"):
                assert col in cmp_text, f"Dato '{col}' mancante in Excel Compatto: {cmp_text}"
            print("  OK - Report Esteso e Compatto (PDF, Excel, Word) con Criteri Metodo, Budget e SNPA verificati.")

            # 10. Verifica Tappa 3: Soglie Budget 1/5 e 1/3 u_target su Bilance, Pipette, Vetreria e Avvisi non bloccanti Atlante
            print("[10/11] Verifica Tappa 3 (Soglie Budget su Bilance/Pipette/Vetreria e Avvisi non bloccanti Atlante)...")
            # 10a. Crea profilo Bilancia collegato a metodo_PO4 via UI modale profilo criteri (1/5 u_target -> U <= 4.00%)
            page.click("#tab-librerie")
            page.click("#subtab-atlante")
            page.evaluate("""() => {
                window.__t3ProfilePromise = openEditCriteriaProfileModal(null);
            }""")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.select_option("#crit-field-cat", "balance")
            page.fill("#crit-field-name", "Bilancia Test Budget 1/5 PO4")
            page.fill("#crit-field-source", "Budget SNPA 34/2021 (1/5 u_target)")
            page.fill("#crit-p-bal-wop", "0.05")
            page.select_option("#crit-p-budget-mode", "methods")
            page.select_option("#crit-p-budget-fraction", "fifth")
            page.locator(".crit-p-budget-method-chk[value='metodo_PO4']").check()
            preview_txt = page.locator("#crit-p-budget-preview").inner_text()
            assert "4.00%" in preview_txt and "1/5 u_target" in preview_txt, (
                f"Anteprima budget bilancia non corretta: {preview_txt}"
            )
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            t3_evals = page.evaluate("""async () => {
                await window.__t3ProfilePromise;
                const profiles = ensureAtlasCriteriaProfiles();
                const balProf = profiles.find(p => p.name === 'Bilancia Test Budget 1/5 PO4');
                const pipProf = {
                    id: 'prof-test-pip-t3',
                    category: 'pipette',
                    name: 'Pipetta Test Budget 1/3 CrVI',
                    params: { channelType: 'single', checkIso8655: false, limitMode: 'methods', budgetFraction: 'third', linkedMethodIds: ['metodo_CrVI'] }
                };
                const glassProf = {
                    id: 'prof-test-glass-t3',
                    category: 'glassware',
                    name: 'Matraccio Test Budget 1/5 CrVI',
                    params: { standardRef: 'ISO_1042_A', maxToleranceMl: null, limitMode: 'methods', budgetFraction: 'fifth', linkedMethodIds: ['metodo_CrVI'] }
                };

                const balOk = evaluateCalibrationAcceptability(
                    { category: 'balance', code: 'BAL-T3', name: 'Bilancia T3' },
                    { expiryDate: '2099-01-01', metrology: { minWeight: 0.01, alpha: 0.0001, beta: 0.00001 } },
                    balProf
                );
                const balFail = evaluateCalibrationAcceptability(
                    { category: 'balance', code: 'BAL-T3', name: 'Bilancia T3' },
                    { expiryDate: '2099-01-01', metrology: { minWeight: 0.01, alpha: 0.003, beta: 0.00001 } },
                    balProf
                );
                const pipOk = evaluateCalibrationAcceptability(
                    { category: 'pipette', code: 'PIP-T3', name: 'Pipetta T3' },
                    { expiryDate: '2099-01-01', metrology: { calibrationPoints: [{ volume: 1, U_rel_percent: 1.5 }] } },
                    pipProf
                );
                const pipFail = evaluateCalibrationAcceptability(
                    { category: 'pipette', code: 'PIP-T3', name: 'Pipetta T3' },
                    { expiryDate: '2099-01-01', metrology: { calibrationPoints: [{ volume: 1, U_rel_percent: 11.5 }] } },
                    pipProf
                );
                const glassOk = evaluateCalibrationAcceptability(
                    { category: 'glassware', code: 'GLS-T3', name: 'Matraccio 100 mL' },
                    { expiryDate: '2099-01-01', metrology: { volume: 100, tolerance: 0.10 } },
                    glassProf
                );
                const glassBudgetCheck = glassOk.checks.find(c => c.name.includes('Coerenza Budget Metodo'));
                const linkedSummary = getLinkedAtlasProfilesSummaryForMethod('metodo_PO4').map(p => p.name);

                return {
                    balProfOk: Boolean(balProf),
                    balSummary: summarizeCriteriaProfileLimits(balProf),
                    balOkStatus: balOk.status,
                    balFailStatus: balFail.status,
                    pipOkStatus: pipOk.status,
                    pipFailStatus: pipFail.status,
                    glassOkStatus: glassOk.status,
                    glassBudgetOutcome: glassBudgetCheck ? glassBudgetCheck.outcome : null,
                    linkedSummary
                };
            }""")
            assert t3_evals["balProfOk"] and "1/5 u_target" in t3_evals["balSummary"], f"Profilo Bilancia T3 non valido: {t3_evals}"
            assert t3_evals["balOkStatus"] == "conforme" and t3_evals["balFailStatus"] == "non_conforme", f"Valutazione bilancia errata: {t3_evals}"
            assert t3_evals["pipOkStatus"] == "conforme" and t3_evals["pipFailStatus"] == "non_conforme", f"Valutazione pipetta errata: {t3_evals}"
            assert t3_evals["glassOkStatus"] == "conforme" and t3_evals["glassBudgetOutcome"] == "pass", f"Valutazione vetreria errata: {t3_evals}"
            assert "Bilancia Test Budget 1/5 PO4" in t3_evals["linkedSummary"], f"Profilo bilancia mancante nel riepilogo metodo PO4: {t3_evals}"

            # 10b. Avvisi non bloccanti su certificato scaduto e fuori servizio in Atlante durante i calcoli SST
            page.evaluate("""() => {
                const atlas = ensureCalibrationAtlas();
                atlas.assets = atlas.assets.filter(a => a.code !== 'BAL-SST-EXPIRED');
                appState.libraries.balances['BAL-SST-EXPIRED'] = { minWeight: 0.01, alpha: 0.0001, beta: 0.00001 };
                atlas.assets.push({
                    id: 'asset_bal_sst_expired',
                    category: 'balance',
                    code: 'BAL-SST-EXPIRED',
                    name: 'Bilancia Analitica Scaduta Test',
                    linkedLibraryKey: 'BAL-SST-EXPIRED',
                    certificates: [{
                        id: 'cert_bal_sst_exp',
                        certificateNumber: 'LAT-EXP-2024',
                        issuer: 'Centro LAT Test',
                        issueDate: '2023-01-01',
                        expiryDate: '2024-01-01',
                        metrology: { minWeight: 0.01, alpha: 0.0001, beta: 0.00001 },
                        acceptabilityCheck: { status: 'non_conforme', outOfService: true, checkedAt: '2024-02-01' }
                    }]
                });
                const glassKey = Object.keys(appState.libraries.glassware)[0];
                appState.project.method = 'metodo_SST';
                appState.samples = [{
                    id: 99,
                    name: 'Campione_SST_Warning',
                    mode: 'sst',
                    unit: 'mg/L',
                    balanceId: 'BAL-SST-EXPIRED',
                    glasswareId: glassKey,
                    sstData: [
                        { id: 1, m1: 0.1200, m0: 0.1000 },
                        { id: 2, m1: 0.1205, m0: 0.1000 },
                        { id: 3, m1: 0.1195, m0: 0.1000 }
                    ],
                    expectedValue: null,
                    loqValue: null
                }];
                appState.treatments = [];
                appState.spikeUncertainty = { useCommonReferenceMaterial: false, commonReferenceMaterial: {} };
            }""")
            page.evaluate("() => document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove())")
            page.click("#tab-statistica")
            page.click("#calculate-btn")
            page.locator("#multi-choice-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.locator("#multi-choice-modal-backdrop input[type='checkbox'][value='grubbs']").check()
            page.locator("#multi-choice-modal-backdrop").get_by_role("button", name="Esegui Test").click()
            page.locator("#multi-choice-modal-backdrop").wait_for(state="hidden", timeout=5000)
            page.wait_for_timeout(300)
            toast_txt = page.locator("#toast-container").inner_text()
            assert "Avviso non bloccante Atlante Tarature" in toast_txt, (
                f"Toast non bloccante Atlante mancante dopo Calcola Tutti: {toast_txt}"
            )
            page.evaluate("() => document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove())")
            page.click("#tab-estesa")
            estesa_res = page.evaluate("""() => {
                const unc = calculateExpandedUncertainty(99, appState);
                const warns = collectAtlasEquipmentWarningsForProject();
                return {
                    hasError: Boolean(unc && unc.error),
                    uRelPerc: unc ? unc.U_rel_perc : null,
                    warnCount: warns.length,
                    warnHtml: document.getElementById('extended-uncertainty-container')?.innerText || ''
                };
            }""")
            assert not estesa_res["hasError"] and estesa_res["uRelPerc"] is not None and estesa_res["uRelPerc"] > 0, (
                f"Il calcolo dell'incertezza è stato bloccato erroneamente: {estesa_res}"
            )
            assert estesa_res["warnCount"] >= 1, f"Nessun avviso Atlante raccolto: {estesa_res}"
            assert "Avviso non bloccante" in estesa_res["warnHtml"] and "Bilancia Analitica Scaduta Test" in estesa_res["warnHtml"] and "FUORI SERVIZIO" in estesa_res["warnHtml"], (
                f"Banner avviso non bloccante mancante nella scheda Incertezza Estesa: {estesa_res['warnHtml']}"
            )
            print("  OK - Soglie budget 1/5 e 1/3 u_target (bilance, pipette, vetreria) e avvisi non bloccanti Atlante verificati.")

            # 11. Verifica Tappa 4: Carte di Controllo IQC offline + integrazione Archivio Unico
            print("[11/12] Verifica Tappa 4 (Carte di Controllo IQC SVG, regole Westgard, export e Archivio Unico)...")
            page.evaluate("() => document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove())")
            page.click("#tab-librerie")
            page.click("#subtab-carte-iqc")
            page.locator("#subcontent-carte-iqc [data-iqc-action='new-chart']").first.click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.fill("#iqc-f-code", "IQC-CR6-REC")
            page.select_option("#iqc-f-type", "recovery")
            page.select_option("#iqc-f-method", "metodo_CrVI")
            page.click("#iqc-btn-prefill-method")
            assert page.input_value("#iqc-f-cl-cust") == "100" and page.input_value("#iqc-f-lcl") == "80" and page.input_value("#iqc-f-ucl") == "120", (
                "Precompilazione limiti Recupero % dal metodo Cromo VI non riuscita"
            )
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # Aggiunge un punto tramite modale UI e poi verifica regole Westgard / Nelson e grafico SVG
            page.evaluate("() => document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove())")
            page.locator("#subcontent-carte-iqc [data-iqc-action='add-point']").first.click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            page.fill("#iqc-pt-date", "2026-12-01")
            page.fill("#iqc-pt-value", "99.5")
            page.fill("#iqc-pt-batch", "BATCH-01")
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # Verifica regole Shewhart/Westgard (avviso 2s, regola 2-2s, regola 1 > 3s, regola 3 7-x) e SVG
            iqc_rules = page.evaluate("""() => {
                const ch = ensureIqcCharts().find(c => c.code === 'IQC-CR6-REC');
                ch.points.push(
                    { id: 'pt2', date: '2026-12-02', value: 116.5, batchRef: 'BATCH-02', createdAt: '2026-12-02T10:00:00Z' },
                    { id: 'pt3', date: '2026-12-03', value: 117.2, batchRef: 'BATCH-03', createdAt: '2026-12-03T10:00:00Z' },
                    { id: 'pt4', date: '2026-12-04', value: 123.0, batchRef: 'BATCH-04', createdAt: '2026-12-04T10:00:00Z' }
                );
                const ev = evaluateIqcChart(ch);
                renderIqcChartsSection();

                // Test carta statistica con 7 punti consecutivi sopra CL (Regola 3)
                const statChart = {
                    id: 'iqc_stat_test',
                    code: 'IQC-STAT',
                    chartType: 'shewhart_mean',
                    limitMode: 'statistical',
                    targetCenter: 10.0,
                    sigmaRef: 0.5,
                    points: [1, 2, 3, 4, 5, 6, 7].map(i => ({ id: `sp${i}`, date: `2026-12-0${i}`, value: 10.2 }))
                };
                const evStat = evaluateIqcChart(statChart);
                const svgEl = document.querySelector('#iqc-svg-wrapper svg');
                return {
                    ptStatuses: ev.points.map(p => p.status),
                    pt2Rules: ev.points[2].violatedRules,
                    pt3Rules: ev.points[3].violatedRules,
                    statLastStatus: evStat.points[6].status,
                    statLastRules: evStat.points[6].violatedRules,
                    hasSvg: Boolean(svgEl),
                    circleCount: svgEl ? svgEl.querySelectorAll('circle').length : 0
                };
            }""")
            assert iqc_rules["ptStatuses"] == ["in_control", "warning", "out_of_control", "out_of_control"], f"Esiti regole errati: {iqc_rules}"
            assert any("2-2s" in r for r in iqc_rules["pt2Rules"]), f"Regola 2-2s non attivata: {iqc_rules['pt2Rules']}"
            assert any("Regola 1" in r for r in iqc_rules["pt3Rules"]), f"Regola 1 non attivata: {iqc_rules['pt3Rules']}"
            assert iqc_rules["statLastStatus"] == "warning" and any("7 punti" in r for r in iqc_rules["statLastRules"]), f"Regola 3 (7-x) non attivata: {iqc_rules}"
            assert iqc_rules["hasSvg"] and iqc_rules["circleCount"] == 4, f"SVG IQC non renderizzato correttamente: {iqc_rules}"

            # Verifica export SVG, Excel e PDF offline della carta IQC
            page.evaluate("() => document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove())")
            with page.expect_download(timeout=15000) as iqc_svg_dl:
                page.locator("#subcontent-carte-iqc [data-iqc-action='export-svg']").first.click()
            svg_text = Path(iqc_svg_dl.value.path()).read_text(encoding="utf-8")
            assert "<svg" in svg_text and "UCL: 120" in svg_text, "Export SVG Carta IQC non valido"

            with page.expect_download(timeout=15000) as iqc_xlsx_dl:
                page.locator("#subcontent-carte-iqc [data-iqc-action='export-excel']").first.click()
            iqc_sheets = read_xlsx_sheets_text(Path(iqc_xlsx_dl.value.path()))
            assert "Riepilogo_Carta_IQC" in iqc_sheets and "Punti_QC" in iqc_sheets, f"Fogli Excel IQC mancanti: {list(iqc_sheets)}"
            assert "BATCH-04" in iqc_sheets["Punti_QC"] and "FUORI CONTROLLO" in iqc_sheets["Punti_QC"]

            with page.expect_download(timeout=15000) as iqc_pdf_dl:
                page.locator("#subcontent-carte-iqc [data-iqc-action='export-pdf']").first.click()
            assert Path(iqc_pdf_dl.value.path()).read_bytes().startswith(b"%PDF-"), "PDF Carta IQC non valido"

            # Registrazione rapida da campione elaborato -> Carta IQC
            page.evaluate("""() => {
                appState.project.method = 'metodo_CrVI';
                appState.samples = [{
                    id: 101,
                    name: 'QC_CrVI_Sample',
                    mode: 'standard',
                    unit: 'µg/L',
                    expectedValue: 5.0,
                    rawData: '5.05\\n5.10\\n5.00',
                    balanceId: Object.keys(appState.libraries.balances)[0],
                    glasswareId: Object.keys(appState.libraries.glassware)[0]
                }];
                appState.results = {
                    101: {
                        originalData: [5.05, 5.10, 5.00],
                        statistics: { mean: 5.05, stdDev: 0.05, cv_percent: 0.99, recovery: 101.0 }
                    }
                };
                appState.treatments = [];
                appState.spikeUncertainty = { useCommonReferenceMaterial: false, commonReferenceMaterial: {} };
                document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove());
            }""")
            page.click("#tab-estesa")
            page.locator("#extended-uncertainty-container button:has-text('QC_CrVI_Sample')").click()
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            assert page.input_value("#iqc-quick-val") == "101", f"Valore suggerito errato: {page.input_value('#iqc-quick-val')}"
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            # Verifica persistenza in localStorage + Smart Merge Archivio Unico anti-duplicati per IQC
            page.evaluate("""() => {
                actionSaveLibraries();
                isDirty = false;
                localStorage.removeItem('unccalib_autosave_draft');
            }""")
            page.reload(wait_until="networkidle", timeout=60000)
            page.evaluate("""() => {
                const incomingArchive = deepCopy(appState.libraries);
                incomingArchive.revisionNumber = (Number(incomingArchive.revisionNumber) || 1) + 1;
                incomingArchive.modifiedBy = 'Collega C';
                const ch = incomingArchive.iqcCharts.find(c => c.code === 'IQC-CR6-REC');
                // 1 punto duplicato (BATCH-01) + 1 punto nuovo (BATCH-COL-05)
                ch.points.push({ id: 'pt_col_dup', date: '2026-12-01', value: 99.5, batchRef: 'BATCH-01' });
                ch.points.push({ id: 'pt_col_new', date: '2026-12-10', value: 100.8, batchRef: 'BATCH-COL-05' });
                window.__t4MergePromise = openArchiveComparisonModal(incomingArchive, 'archivio_collega_iqc.json');
            }""")
            page.locator("#form-modal-backdrop").wait_for(state="visible", timeout=5000)
            cmp_html = page.locator("#form-modal-body").inner_text()
            assert "Carte di Controllo IQC" in cmp_html, f"Riga IQC mancante nel confronto Archivio Unico: {cmp_html}"
            page.locator("input[name='archive-import-mode'][value='merge']").check()
            page.locator("#form-modal-footer button[data-confirm='true']").click()
            page.locator("#form-modal-backdrop").wait_for(state="hidden", timeout=5000)

            after_t4_merge = page.evaluate("""async () => {
                await window.__t4MergePromise;
                const ch = ensureIqcCharts().find(c => c.code === 'IQC-CR6-REC');
                return {
                    count: ch ? ch.points.length : 0,
                    batches: ch ? ch.points.map(p => p.batchRef) : []
                };
            }""")
            assert after_t4_merge["count"] == 6 and "BATCH-COL-05" in after_t4_merge["batches"], (
                f"Merge deduplicato IQC errato (attesi 6 punti senza duplicare BATCH-01): {after_t4_merge}"
            )
            print("  OK - Carte IQC (SVG, Westgard/Nelson, Excel/PDF, registrazione rapida e merge Archivio Unico) verificate.")

            # 12. Verifica Collegamento CRM dell'Atlante nelle Preparazioni (Matrix Spike Comune/Campione + Soluzioni di Taratura)
            print("[12/13] Verifica CRM dell'Atlante nelle Preparazioni (filtro metodo, multi-componente, blocco campi, sblocco)...")
            page.evaluate("""() => {
                const atlas = ensureCalibrationAtlas();
                const profiles = ensureAtlasCriteriaProfiles();
                if (!profiles.some(p => p.id === 'prof_crm_cr6_test')) {
                    profiles.push({
                        id: 'prof_crm_cr6_test',
                        category: 'crm',
                        name: 'Profilo CRM Cromo VI Test',
                        sourceRef: 'Budget metodo CrVI',
                        params: { limitMode: 'methods', linkedMethodIds: ['metodo_CrVI'], requireIso17034: true }
                    });
                }
                atlas.assets = atlas.assets.filter(a => a.id !== 'asset_crm_cr6_prep' && a.id !== 'asset_crm_multi_prep');
                atlas.assets.push(
                    {
                        id: 'asset_crm_cr6_prep',
                        category: 'crm',
                        code: 'CRM-CR6-100',
                        name: 'Standard Cromo VI 100 ug/mL',
                        serialOrLot: 'LOT-CR6-2026',
                        criteriaProfileId: 'prof_crm_cr6_test',
                        certificates: [{
                            id: 'cert_cr6_prep',
                            certificateNumber: 'CERT-CR6-001',
                            issuer: 'Produttore ISO 17034',
                            issueDate: '2026-01-10',
                            expiryDate: '2099-01-10',
                            metrology: {
                                nominalValue: 100,
                                uncertainty: 0.5,
                                unit: 'µg/mL',
                                k: 1.96,
                                primaryAnalyteName: 'Cromo VI'
                            }
                        }]
                    },
                    {
                        id: 'asset_crm_multi_prep',
                        category: 'crm',
                        code: 'CRM-MIX-EXP',
                        name: 'Mix Multi-elemento Scaduto',
                        serialOrLot: 'LOT-MIX-2023',
                        criteriaProfileId: '',
                        certificates: [{
                            id: 'cert_multi_prep',
                            certificateNumber: 'CERT-MIX-OLD',
                            issuer: 'Test',
                            issueDate: '2022-01-10',
                            expiryDate: '2023-01-10',
                            metrology: {
                                k: 2,
                                components: [
                                    { name: 'Piombo', nominalValue: 1000, uncertainty: 10, unit: 'mg/L', k: 2 },
                                    { name: 'Cromo', nominalValue: 500, uncertainty: 2.5, unit: 'mg/L', k: 2 }
                                ]
                            }
                        }]
                    }
                );
                appState.project.method = 'metodo_CrVI';
                appState.project.component = 'Cromo';
                appState.samples = [{
                    id: 201,
                    name: 'Campione_Prep_CRM',
                    mode: 'standard',
                    unit: 'µg/L',
                    expectedValue: 5.0,
                    rawData: '5.00\\n5.02\\n4.98',
                    balanceId: Object.keys(appState.libraries.balances)[0],
                    glasswareId: Object.keys(appState.libraries.glassware)[0]
                }];
                appState.results = {
                    201: { originalData: [5.0, 5.02, 4.98], statistics: { mean: 5.0, stdDev: 0.02, cv_percent: 0.4, recovery: 100.0 } }
                };
                appState.spikeUncertainty = {
                    useCommonReferenceMaterial: true,
                    commonReferenceMaterial: {
                        initialConcentration: null, initialUncertainty: null, unit: 'µg/L',
                        productCode: '', lot: '', atlasCrmAssetId: '', atlasCrmShowAll: false
                    },
                    201: {
                        initialConcentration: null, initialUncertainty: null, unit: 'µg/L',
                        productCode: '', lot: '', atlasCrmAssetId: '', atlasCrmShowAll: false, steps: []
                    }
                };
                appState.calibration.points = [{ id: 'cal-pt-t5', x: 5.0, y: 1.0, unit: 'µg/L' }];
                appState.calibrationSolutionUncertainty = {};
                document.querySelectorAll('#toast-container .toast-item').forEach(el => el.remove());
            }""")

            page.click("#tab-preparazione")
            # Apri gli accordion Soluzioni di Taratura e Matrix Spike se chiusi
            page.evaluate("""() => {
                document.querySelectorAll('#content-preparazione .accordion-btn').forEach(btn => {
                    const panel = btn.nextElementSibling;
                    if (panel && !panel.style.maxHeight) btn.click();
                });
            }""")

            # 12a. Matrix Spike Comune: filtro iniziale per metodo + selezione + blocco + sblocco
            common_opts = page.evaluate("""() => Array.from(document.querySelectorAll("#spike-calculators-container .prep-crm-select[data-crm-scope='common'] option")).map(o => o.value)""")
            assert "asset_crm_cr6_prep" in common_opts and "asset_crm_multi_prep" not in common_opts, (
                f"Filtro metodo su CRM Comune errato: {common_opts}"
            )
            page.select_option("#spike-calculators-container .prep-crm-select[data-crm-scope='common']", "asset_crm_cr6_prep")

            common_state = page.evaluate("""() => {
                // Prova modifica forzata mentre bloccato -> deve essere ignorata
                actionUpdateCommonSpikeState('initialConcentration', 999);
                const conc = document.getElementById('common-initial-conc');
                const unc = document.getElementById('common-initial-unc');
                const code = document.getElementById('common-product-code');
                const lot = document.getElementById('common-lot');
                const unit = document.querySelector(".common-spike-input[data-field='unit']");
                return {
                    concVal: conc.value,
                    concReadOnly: conc.readOnly,
                    uncVal: unc.value,
                    uncReadOnly: unc.readOnly,
                    codeVal: code.value,
                    lotVal: lot.value,
                    unitVal: unit.value,
                    unitDisabled: unit.disabled
                };
            }""")
            assert common_state["concVal"] == "100" and common_state["unitVal"] == "mg/L", f"Conversione µg/mL -> mg/L errata: {common_state}"
            assert abs(float(common_state["uncVal"]) - 0.5102) < 0.001, f"Normalizzazione k=1.96 -> k=2 errata: {common_state}"
            assert common_state["codeVal"] == "CRM-CR6-100" and common_state["lotVal"] == "LOT-CR6-2026", f"Codice/Lotto errati: {common_state}"
            assert common_state["concReadOnly"] and common_state["uncReadOnly"] and common_state["unitDisabled"], (
                f"Campi non bloccati in sola lettura: {common_state}"
            )

            # Sblocca manualmente e verifica persistenza numeri + modifica libera
            page.click("#spike-calculators-container .prep-crm-unlock-btn[data-crm-scope='common']")
            assert not page.evaluate("() => document.getElementById('common-initial-conc').readOnly"), "Campo non sbloccato dopo click Sblocca"
            assert page.input_value("#common-initial-conc") == "100", "Valore perso dopo lo sblocco manuale"

            # 12b. Matrix Spike per singolo campione: "Mostra tutti" + CRM multi-componente scaduto + avviso non bloccante
            page.uncheck("#use-common-ref-material-checkbox")
            page.check("#spike-calculators-container .prep-crm-showall-chk[data-crm-scope='sample']")
            page.select_option("#spike-calculators-container .prep-crm-select[data-crm-scope='sample']", "asset_crm_multi_prep")
            # Deve pre-selezionare componente "Cromo" (indice 1 -> 500 ± 2.5 mg/L -> U% = 0.5) o permetterne la scelta
            page.select_option("#spike-calculators-container .prep-crm-component-select[data-crm-scope='sample']", "1")
            sample_prep = page.evaluate("""() => ({
                conc: document.getElementById('initial-conc-201').value,
                unc: document.getElementById('initial-unc-201').value,
                readOnly: document.getElementById('initial-conc-201').readOnly,
                barText: document.getElementById('spike-calculators-container').innerText
            })""")
            assert sample_prep["conc"] == "500" and abs(float(sample_prep["unc"]) - 0.5) < 0.001, f"CRM multi-componente errato: {sample_prep}"
            assert sample_prep["readOnly"] and "Avviso non bloccante" in sample_prep["barText"] and "Certificato scaduto" in sample_prep["barText"], (
                f"Blocco o avviso non bloccante assenti su CRM scaduto: {sample_prep}"
            )

            # 12c. Soluzioni di Taratura: scelta CRM + blocco campi + verifica ricalcolo
            page.select_option("#calibration-solution-calculators-container .prep-crm-select[data-crm-scope='calsol']", "asset_crm_cr6_prep")
            calsol_res = page.evaluate("""() => {
                const conc = document.getElementById('calsol-initial-conc-cal-pt-t5');
                const unc = document.getElementById('calsol-initial-unc-cal-pt-t5');
                return {
                    concVal: conc.value,
                    concReadOnly: conc.readOnly,
                    uncVal: unc.value,
                    uncReadOnly: unc.readOnly
                };
            }""")
            assert calsol_res["concVal"] == "100" and abs(float(calsol_res["uncVal"]) - 0.5102) < 0.001, f"CalSol CRM errato: {calsol_res}"
            assert calsol_res["concReadOnly"] and calsol_res["uncReadOnly"], f"Campi CalSol non bloccati: {calsol_res}"
            print("  OK - Collegamento CRM Atlante nelle Preparazioni (Comune, Campione, Soluzioni Taratura) verificato.")

            # 13. Verifica assenza errori JavaScript e richieste esterne
            print("[13/13] Verifica assenza errori JavaScript e isolamento offline...")
            assert len(blocked_external_requests) == 0, (
                f"Richieste esterne rilevate durante i test: {blocked_external_requests}"
            )
            assert len(page_errors) == 0, f"Rilevati errori JavaScript in pagina: {page_errors}"
            print("  OK - Zero richieste esterne e zero errori JavaScript rilevati.")

            browser.close()
    finally:
        server.shutdown()

    print("\nTUTTI I CONTROLLI AUTOMATICI OFFLINE SONO STATI SUPERATI CON SUCCESSO!")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(run_checks())
    except Exception as exc:
        import traceback
        traceback.print_exc()
        print(f"\nERRORE NELLA VERIFICA AUTOMATICA: {exc}", file=sys.stderr)
        sys.exit(1)
