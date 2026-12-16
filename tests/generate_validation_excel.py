#!/usr/bin/env python3
"""
Genera il quaderno Excel indipendente di verifica a doppio calcolo:
    VALIDAZIONE_DOPPIO_CALCOLO.xlsx

Contiene:
- 00_Riepilogo: tabella riepilogativa collegata con formule vive a tutte le 20 schede
- 01..09: verifica passo-passo in Excel dei 9 casi tratti da norme/guide ufficiali
- 10..20: verifica passo-passo in Excel degli 11 casi di verifica interna a doppio calcolo

Tutte le formule usano funzioni Excel standard (inglesi in OpenXML, tradotte automaticamente
da Excel in italiano all'apertura) compatibili con Excel 2007-365, LibreOffice Calc e Google Sheets.
"""

from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_XLSX = ROOT_DIR / "VALIDAZIONE_DOPPIO_CALCOLO.xlsx"

# --- STILI COERENTI (AUDIT-READY) ---
FONT_TITLE = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
FONT_SUBTITLE = Font(name="Calibri", size=10, italic=True, color="E2E8F0")
FONT_SECTION = Font(name="Calibri", size=11, bold=True, color="1E293B")
FONT_HEADER = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
FONT_LABEL = Font(name="Calibri", size=10, bold=True, color="1E293B")
FONT_TEXT = Font(name="Calibri", size=10, color="1E293B")
FONT_NOTE = Font(name="Calibri", size=9, italic=True, color="475569")
FONT_INPUT = Font(name="Calibri", size=10, bold=True, color="0F172A")
FONT_FORMULA = Font(name="Calibri", size=10, bold=True, color="0B3B60")
FONT_OK = Font(name="Calibri", size=10, bold=True, color="166534")

FILL_TITLE = PatternFill("solid", fgColor="1E3A5F")
FILL_SECTION = PatternFill("solid", fgColor="E2E8F0")
FILL_HEADER = PatternFill("solid", fgColor="334155")
FILL_INPUT = PatternFill("solid", fgColor="DBEAFE")
FILL_FORMULA = PatternFill("solid", fgColor="F8FAFC")
FILL_OK = PatternFill("solid", fgColor="DCFCE7")
FILL_ZEBRA = PatternFill("solid", fgColor="F1F5F9")

THIN_SIDE = Side(border_style="thin", color="CBD5E1")
MED_BOTTOM = Side(border_style="medium", color="334155")
BORDER_CELL = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)
BORDER_HEADER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=MED_BOTTOM)

ALIGN_LEFT = Alignment(horizontal="left", vertical="center", wrap_text=True)
ALIGN_RIGHT = Alignment(horizontal="right", vertical="center", wrap_text=True)
ALIGN_CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)


def setup_sheet(ws, title, test_id, category, origin, reference, description, max_col=6):
    """Imposta intestazione formale e layout di stampa su una scheda di verifica."""
    ws.views.sheetView[0].showGridLines = True
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0

    end_col_letter = get_column_letter(max_col)
    ws.merge_cells(f"A1:{end_col_letter}1")
    ws["A1"] = title
    ws["A1"].font = FONT_TITLE
    ws["A1"].fill = FILL_TITLE
    ws["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[1].height = 28

    ws.merge_cells(f"A2:{end_col_letter}2")
    ws["A2"] = f"ID Test: {test_id}  |  Categoria: {category}  |  Origine: {origin}"
    ws["A2"].font = FONT_SUBTITLE
    ws["A2"].fill = FILL_TITLE
    ws["A2"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[2].height = 20

    ws.merge_cells(f"A3:{end_col_letter}3")
    ws["A3"] = f"Riferimento: {reference}"
    ws["A3"].font = FONT_NOTE
    ws["A3"].alignment = ALIGN_LEFT
    ws.row_dimensions[3].height = 20

    ws.merge_cells(f"A4:{end_col_letter}4")
    ws["A4"] = description
    ws["A4"].font = FONT_TEXT
    ws["A4"].alignment = ALIGN_LEFT
    ws.row_dimensions[4].height = 34

    return 6  # Prima riga libera


def add_section(ws, row, text, max_col=6):
    end_col_letter = get_column_letter(max_col)
    ws.merge_cells(f"A{row}:{end_col_letter}{row}")
    cell = ws[f"A{row}"]
    cell.value = text
    cell.font = FONT_SECTION
    cell.fill = FILL_SECTION
    cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    for col in range(1, max_col + 1):
        ws.cell(row=row, column=col).border = BORDER_CELL
        ws.cell(row=row, column=col).fill = FILL_SECTION
    ws.row_dimensions[row].height = 22
    return row + 1


def add_table_header(ws, row, headers):
    for idx, text in enumerate(headers, start=1):
        c = ws.cell(row=row, column=idx, value=text)
        c.font = FONT_HEADER
        c.fill = FILL_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HEADER
    ws.row_dimensions[row].height = 22
    return row + 1


def add_kv_row(ws, row, label, value, unit="", note="", is_input=True, num_fmt=None):
    c1 = ws.cell(row=row, column=1, value=label)
    c1.font = FONT_LABEL if is_input else FONT_TEXT
    c1.alignment = ALIGN_LEFT
    c1.border = BORDER_CELL

    c2 = ws.cell(row=row, column=2, value=value)
    c2.font = FONT_INPUT if is_input else FONT_FORMULA
    c2.fill = FILL_INPUT if is_input else FILL_FORMULA
    c2.alignment = ALIGN_RIGHT if not isinstance(value, str) or value.startswith("=") else ALIGN_CENTER
    if num_fmt:
        c2.number_format = num_fmt
    c2.border = BORDER_CELL

    c3 = ws.cell(row=row, column=3, value=unit)
    c3.font = FONT_TEXT
    c3.alignment = ALIGN_CENTER
    c3.border = BORDER_CELL

    c4 = ws.cell(row=row, column=4, value=note)
    c4.font = FONT_NOTE
    c4.alignment = ALIGN_LEFT
    c4.border = BORDER_CELL
    ws.merge_cells(start_row=row, start_column=4, end_row=row, end_column=6)
    for col in (5, 6):
        ws.cell(row=row, column=col).border = BORDER_CELL

    ws.row_dimensions[row].height = 20
    return row + 1


def add_check_table(ws, start_row, checks):
    """
    Aggiunge tabella di confronto finale:
    Col A: Parametro
    Col B: Calcolato da Excel (formula)
    Col C: Valore Atteso (Norma / App)
    Col D: Scarto / Confronto (formula coerente con l'intestazione!)
    Col E: Criterio di Accettabilità
    Col F: Esito (formula -> CONFORME / NON CONFORME)
    Restituisce (next_row, verdict_cell_ref, key_calc_ref, key_exp_ref).
    """
    tol_types = {item[3] for item in checks}
    has_rel = "rel" in tol_types
    has_abs = ("abs" in tol_types) or ("exact" in tol_types)
    has_text = "exact_text" in tol_types

    if has_rel and not has_abs and not has_text:
        col_d_header = "Scarto Relativo (%)"
    elif has_rel and not has_abs and has_text:
        col_d_header = "Scarto Rel. (%) / Esito"
    elif has_abs and not has_rel and not has_text:
        col_d_header = "Scarto Assoluto"
    elif has_abs and not has_rel and has_text:
        col_d_header = "Scarto Assoluto / Esito"
    else:
        col_d_header = "Scarto / Confronto"

    r = add_section(ws, start_row, "Verifica Finale (Confronto Excel Indipendente vs Valore Atteso nel Programma)")
    r = add_table_header(ws, r, [
        "Parametro Verificato",
        "Valore Excel",
        "Valore Atteso",
        col_d_header,
        "Criterio",
        "Esito"
    ])
    first_check_row = r
    for item in checks:
        param, calc_formula, expected, tol_type, tol_val, fmt = item
        c1 = ws.cell(row=r, column=1, value=param)
        c1.font = FONT_LABEL
        c1.alignment = ALIGN_LEFT
        c1.border = BORDER_CELL

        c2 = ws.cell(row=r, column=2, value=calc_formula)
        c2.font = FONT_FORMULA
        c2.fill = FILL_FORMULA
        c2.alignment = ALIGN_RIGHT if fmt != "@" else ALIGN_CENTER
        if fmt and fmt != "@":
            c2.number_format = fmt
        c2.border = BORDER_CELL

        c3 = ws.cell(row=r, column=3, value=expected)
        c3.font = FONT_TEXT
        c3.alignment = ALIGN_RIGHT if fmt != "@" else ALIGN_CENTER
        if fmt and fmt != "@":
            c3.number_format = fmt
        c3.border = BORDER_CELL

        c4 = ws.cell(row=r, column=4)
        c5 = ws.cell(row=r, column=5)
        c6 = ws.cell(row=r, column=6)

        if tol_type == "exact":
            c4.value = f"=ABS(B{r}-C{r})"
            c4.number_format = "0" if isinstance(expected, int) else "0.00E+00"
            c5.value = "Scarto = 0 (esatto)"
            c6.value = f'=IF(D{r}=0,"CONFORME","NON CONFORME")'
        elif tol_type == "exact_text":
            c4.value = f'=IF(B{r}=C{r},"OK","DIFF")'
            c5.value = "Esito logico identico"
            c6.value = f'=IF(B{r}=C{r},"CONFORME","NON CONFORME")'
        elif tol_type == "abs":
            c4.value = f"=ABS(B{r}-C{r})"
            c4.number_format = "0.00E+00"
            c5.value = f"Scarto <= {tol_val}"
            c6.value = f'=IF(D{r}<={tol_val},"CONFORME","NON CONFORME")'
        elif tol_type == "rel":
            c4.value = f"=ABS(B{r}-C{r})/ABS(C{r})"
            c4.number_format = "0.00%"
            c5.value = f"Diff. rel. <= {tol_val*100:.1f}%"
            c6.value = f'=IF(D{r}<={tol_val},"CONFORME","NON CONFORME")'
        else:
            raise ValueError(f"Tipo tolleranza sconosciuto: {tol_type}")

        c4.font = FONT_TEXT
        c4.alignment = ALIGN_RIGHT if tol_type != "exact_text" else ALIGN_CENTER
        c4.border = BORDER_CELL

        c5.font = FONT_NOTE
        c5.alignment = ALIGN_CENTER
        c5.border = BORDER_CELL

        c6.font = FONT_OK
        c6.fill = FILL_OK
        c6.alignment = ALIGN_CENTER
        c6.border = BORDER_CELL
        ws.row_dimensions[r].height = 20
        r += 1

    last_check_row = r - 1
    n_checks = last_check_row - first_check_row + 1

    # Riga riepilogo scheda
    ws.merge_cells(f"A{r}:E{r}")
    c_lbl = ws.cell(row=r, column=1, value="ESITO COMPLESSIVO SCHEDA EXCEL")
    c_lbl.font = FONT_LABEL
    c_lbl.fill = FILL_SECTION
    c_lbl.alignment = Alignment(horizontal="right", vertical="center")
    for col in range(1, 6):
        ws.cell(row=r, column=col).border = BORDER_CELL
        ws.cell(row=r, column=col).fill = FILL_SECTION

    c_verdict = ws.cell(
        row=r,
        column=6,
        value=f'=IF(COUNTIF(F{first_check_row}:F{last_check_row},"CONFORME")={n_checks},"CONFORME","NON CONFORME")'
    )
    c_verdict.font = FONT_OK
    c_verdict.fill = FILL_OK
    c_verdict.alignment = ALIGN_CENTER
    c_verdict.border = BORDER_CELL
    ws.row_dimensions[r].height = 24

    # Larghezze colonne standard leggibili
    widths = [40, 18, 18, 22, 22, 18]
    for idx, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(idx)].width = w

    return r + 2, f"F{r}", f"B{last_check_row}", f"C{last_check_row}"


def build_workbook():
    wb = Workbook()
    ws_summary = wb.active
    ws_summary.title = "00_Riepilogo"

    summary_records = []

    def register(num, test_id, name, origin, sheet_name, verdict_ref, key_label, key_calc_ref, key_exp_ref, key_fmt="0.0000"):
        summary_records.append({
            "num": num,
            "test_id": test_id,
            "name": name,
            "origin": origin,
            "sheet": sheet_name,
            "verdict_ref": verdict_ref,
            "key_label": key_label,
            "key_calc_ref": key_calc_ref,
            "key_exp_ref": key_exp_ref,
            "key_fmt": key_fmt,
        })

    # =========================================================================
    # 01. Eurachem/CITAC CG 4 (QUAM 2012) - Esempio A5
    # =========================================================================
    ws = wb.create_sheet("01_Eurachem_A5")
    r = setup_sheet(
        ws,
        "01. Eurachem/CITAC CG 4 (QUAM 2012) - Esempio A5: Retta di Taratura (Cadmio AAS)",
        "eurachem_quam_2012_a5", "Taratura", "Norma / Guida pubblicata",
        "Eurachem/CITAC Guide CG 4 (3rd ed. 2012), Esempio A5 (Tab. A5.3) e App. E.4 (App. E.3 nella 2a ed. 2000 / ISTISAN 03/30)",
        "15 punti di calibrazione (5 livelli da 0,1 a 0,9 mg/L in triplicato) e campione in duplicato (p=2, A0=0,07136 -> c0=0,26 mg/L)."
    )
    r = add_section(ws, r, "Dati di Input: Punti di Taratura (15 coppie x, y)")
    r = add_table_header(ws, r, ["Punto #", "Concentrazione x (mg/L)", "Assorbanza y", "y stimato (a+bx)", "Residuo (y - y_hat)", "Residuo^2"])
    cal_x = [0.1, 0.1, 0.1, 0.3, 0.3, 0.3, 0.5, 0.5, 0.5, 0.7, 0.7, 0.7, 0.9, 0.9, 0.9]
    cal_y = [0.028, 0.029, 0.029, 0.084, 0.083, 0.081, 0.135, 0.131, 0.133, 0.180, 0.181, 0.183, 0.215, 0.230, 0.216]
    data_start = r
    data_end = r + len(cal_x) - 1
    # Indici delle righe dei parametri calcolati sotto la tabella
    param_start = data_end + 3
    row_b = param_start + 3
    row_a = param_start + 4
    for i, (xv, yv) in enumerate(zip(cal_x, cal_y), start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER
        ws.cell(row=r, column=1).border = BORDER_CELL
        cx = ws.cell(row=r, column=2, value=xv)
        cx.fill = FILL_INPUT; cx.font = FONT_INPUT; cx.number_format = "0.0"; cx.border = BORDER_CELL
        cy = ws.cell(row=r, column=3, value=yv)
        cy.fill = FILL_INPUT; cy.font = FONT_INPUT; cy.number_format = "0.000"; cy.border = BORDER_CELL
        cyh = ws.cell(row=r, column=4, value=f"=$B${row_a}+$B${row_b}*B{r}")
        cyh.fill = FILL_FORMULA; cyh.number_format = "0.00000"; cyh.border = BORDER_CELL
        cres = ws.cell(row=r, column=5, value=f"=C{r}-D{r}")
        cres.fill = FILL_FORMULA; cres.number_format = "0.00000"; cres.border = BORDER_CELL
        cres2 = ws.cell(row=r, column=6, value=f"=E{r}^2")
        cres2.fill = FILL_FORMULA; cres2.number_format = "0.0000000"; cres2.border = BORDER_CELL
        r += 1

    r += 1
    r = add_section(ws, r, "Input Campione e Calcolo Passo-Passo della Regressione Lineare")
    r_yk = r; r = add_kv_row(ws, r, "Assorbanza media campione (y_k)", 0.07136, "Abs", "Media di p=2 letture (c0 = 0,26 mg/L)", True, "0.00000")
    r_p = r; r = add_kv_row(ws, r, "Repliche campione (p)", 2, "-", "Numero letture del campione", True, "0")
    r_n = r; r = add_kv_row(ws, r, "Numero punti taratura (n)", f"=COUNT(B{data_start}:B{data_end})", "-", "CONTA.NUMERI sui punti x", False, "0")
    assert r == row_b
    r = add_kv_row(ws, r, "Pendenza (b)", f"=SLOPE(C{data_start}:C{data_end},B{data_start}:B{data_end})", "Abs/(mg/L)", "Funzione Excel SLOPE / PENDENZA", False, "0.000000")
    assert r == row_a
    r = add_kv_row(ws, r, "Intercetta (a)", f"=INTERCEPT(C{data_start}:C{data_end},B{data_start}:B{data_end})", "Abs", "Funzione Excel INTERCEPT / INTERCETTA", False, "0.000000")
    r_syx = r; r = add_kv_row(ws, r, "Deviazione standard residua (s_yx)", f"=STEYX(C{data_start}:C{data_end},B{data_start}:B{data_end})", "Abs", "Funzione Excel STEYX / ERR.STD.YX", False, "0.000000")
    r_xbar = r; r = add_kv_row(ws, r, "Media delle x di taratura (x_medio)", f"=AVERAGE(B{data_start}:B{data_end})", "mg/L", "MEDIA delle concentrazioni (per forma Eurachem)", False, "0.0000")
    r_ybar = r; r = add_kv_row(ws, r, "Media delle y di taratura (y_medio)", f"=AVERAGE(C{data_start}:C{data_end})", "Abs", "MEDIA delle assorbanze (per forma equivalente App)", False, "0.000000")
    r_sxx = r; r = add_kv_row(ws, r, "Somma quadrati scarti x (S_xx)", f"=DEVSQ(B{data_start}:B{data_end})", "(mg/L)^2", "Funzione Excel DEVSQ / DEV.Q", False, "0.0000")
    r_xk = r; r = add_kv_row(ws, r, "Concentrazione campione (c0 = x_k)", f"=(B{r_yk}-B{row_a})/B{row_b}", "mg/L", "(y_k - a) / b", False, "0.0000")
    r_ux_eur = r; r = add_kv_row(
        ws, r,
        "Incertezza u(c0) — forma Eurachem QUAM",
        f"=(B{r_syx}/ABS(B{row_b}))*SQRT(1/B{r_p}+1/B{r_n}+((B{r_xk}-B{r_xbar})^2)/B{r_sxx})",
        "mg/L",
        "Eurachem QUAM 2012 (3a ed.) Es. A5 e App. E.4 (App. E.3 in 2a ed. 2000 / ISTISAN 03/30)",
        False, "0.00000"
    )
    r_ux_app = r; r = add_kv_row(
        ws, r,
        "Incertezza u(c0) — forma equivalente App",
        f"=(B{r_syx}/ABS(B{row_b}))*SQRT(1/B{r_p}+1/B{r_n}+((B{r_yk}-B{r_ybar})^2)/((B{row_b}^2)*B{r_sxx}))",
        "mg/L",
        "Forma in Manuale Tecnico §3.1 e js/statistics.js (identica: y_k - y_medio = b*(c0 - x_medio))",
        False, "0.00000"
    )
    r_ux_diff = r; r = add_kv_row(
        ws, r,
        "Verifica equivalenza |u_Eurachem - u_App|",
        f"=ABS(B{r_ux_eur}-B{r_ux_app})",
        "mg/L",
        "Dimostra l'identità algebrica esatta tra le due forme (scarto = 0)",
        False, "0.00E+00"
    )

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Pendenza b (Tab. A5.3)", f"=B{row_b}", 0.241, "abs", 0.001, "0.000000"),
        ("Intercetta a (Tab. A5.3)", f"=B{row_a}", 0.0087, "abs", 0.0001, "0.000000"),
        ("s_yx (Tab. A5.3)", f"=B{r_syx}", 0.005486, "abs", 0.000001, "0.000000"),
        ("Concentrazione c0 (mg/L)", f"=B{r_xk}", 0.26, "abs", 0.001, "0.0000"),
        ("Incertezza u(c0) (mg/L, Tab. A5.3)", f"=B{r_ux_eur}", 0.018, "abs", 0.0005, "0.00000"),
        ("Equivalenza forme |u_Eurachem - u_App|", f"=B{r_ux_diff}", 0.0, "abs", 1e-12, "0.00E+00"),
    ])
    # La riga 5 della tabella di verifica (r+2 = prima riga check, +4 = riga u(c0))
    register(1, "eurachem_quam_2012_a5", "Eurachem QUAM 2012 - Esempio A5 (Cadmio AAS)", "Norma / Guida", "01_Eurachem_A5", vref, "u(c0) mg/L", f"B{r_ux_eur}", f"C{r+6}", "0.0000")

    # =========================================================================
    # 02. Unichim 179/1 - Shapiro-Wilk
    # =========================================================================
    ws = wb.create_sheet("02_Unichim_ShapiroWilk")
    r = setup_sheet(
        ws,
        "02. Unichim 179/1 - Esempio 1: Test di Normalità Shapiro-Wilk",
        "unichim_179_1_esempio_1", "Normalità e Outlier", "Norma / Guida pubblicata",
        "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        "Verifica dei parametri S^2, b, W e kp su n=12 dati con i coefficienti pubblicati in Unichim 179/1."
    )
    sw_data = [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64]
    a_12 = [0.5475, 0.3325, 0.2347, 0.1586, 0.0922, 0.0303]
    r = add_section(ws, r, "Dati Originali, Ordinati (SMALL) e Coppie di Shapiro-Wilk")
    r = add_table_header(ws, r, ["Indice i", "Dato grezzo x_i", "Dato ordinato x_(i)", "Coeff. a_i (n=12)", "Differenza x_(n-i+1)-x_(i)", "Prodotto a_i * Diff"])
    sw_start = r
    sw_end = r + len(sw_data) - 1
    for i, val in enumerate(sw_data, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=f"=SMALL($B${sw_start}:$B${sw_end},A{r})"); c3.fill = FILL_FORMULA; c3.number_format = "0.00"; c3.border = BORDER_CELL
        if i <= 6:
            c4 = ws.cell(row=r, column=4, value=a_12[i - 1]); c4.fill = FILL_INPUT; c4.number_format = "0.0000"; c4.border = BORDER_CELL
            pair_row = sw_end - (i - 1)
            c5 = ws.cell(row=r, column=5, value=f"=C{pair_row}-C{r}"); c5.fill = FILL_FORMULA; c5.number_format = "0.00"; c5.border = BORDER_CELL
            c6 = ws.cell(row=r, column=6, value=f"=D{r}*E{r}"); c6.fill = FILL_FORMULA; c6.number_format = "0.00000"; c6.border = BORDER_CELL
        else:
            for col in (4, 5, 6):
                ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1

    r += 1
    r = add_section(ws, r, "Coefficienti Unichim (n=12) e Calcolo W, kp")
    r_g = r; r = add_kv_row(ws, r, "Coefficiente g (n=12)", -3.731, "-", "Tabella Unichim 179/1", True, "0.000")
    r_e = r; r = add_kv_row(ws, r, "Coefficiente e (n=12)", 1.571, "-", "Tabella Unichim 179/1", True, "0.000")
    r_f = r; r = add_kv_row(ws, r, "Coefficiente f (n=12)", 0.327, "-", "Tabella Unichim 179/1", True, "0.000")
    r_s2 = r; r = add_kv_row(ws, r, "Devianza S^2", f"=DEVSQ(B{sw_start}:B{sw_end})", "-", "DEVSQ(dati)", False, "0.00000")
    r_b = r; r = add_kv_row(ws, r, "Parametro b", f"=SUM(F{sw_start}:F{sw_start+5})", "-", "Somma dei 6 prodotti a_i*(x_(n-i+1)-x_(i))", False, "0.00000")
    r_w = r; r = add_kv_row(ws, r, "Statistica W", f"=(B{r_b}^2)/B{r_s2}", "-", "b^2 / S^2", False, "0.00000")
    r_kp = r; r = add_kv_row(ws, r, "Parametro normalizzato kp", f"=B{r_g}+B{r_e}*LN((B{r_w}-B{r_f})/(1-B{r_w}))", "-", "g + e * LN((W - f)/(1 - W))", False, "0.0000")

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Devianza S^2", f"=B{r_s2}", 0.0317, "rel", 0.01, "0.0000"),
        ("Parametro b", f"=B{r_b}", 0.1670, "rel", 0.01, "0.0000"),
        ("Statistica W", f"=B{r_w}", 0.880, "rel", 0.01, "0.000"),
        ("Parametro kp", f"=B{r_kp}", -1.331, "rel", 0.01, "0.000"),
    ])
    register(2, "unichim_179_1_esempio_1", "Unichim 179/1 - Test di Normalità Shapiro-Wilk", "Norma / Guida", "02_Unichim_ShapiroWilk", vref, "Statistica W", f"B{r_w}", f"C{r+4}", "0.000")

    # =========================================================================
    # 03. Unichim 179/1 - Huber (Mediana e MAD)
    # =========================================================================
    ws = wb.create_sheet("03_Unichim_Huber")
    r = setup_sheet(
        ws,
        "03. Unichim 179/1 - Esempio 1: Test di Huber (Mediana, MAD e anomalie)",
        "unichim_179_1_huber_test", "Normalità e Outlier", "Norma / Guida pubblicata",
        "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        "Calcolo di Mediana, MAD = Mediana(|x_i - Mediana|) e verifica anomalie con soglia > 4,5."
    )
    r = add_section(ws, r, "Tabella Dati e Scarti Assoluti dalla Mediana")
    r = add_table_header(ws, r, ["#", "Dato x_i", "|x_i - Mediana|", "Indice |x_i-Med|/MAD", "Soglia Huber", "Esito Dato"])
    h_start = r
    h_end = r + len(sw_data) - 1
    r_med_target = h_end + 3
    r_mad_target = h_end + 4
    r_thr_target = h_end + 5
    for i, val in enumerate(sw_data, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=f"=ABS(B{r}-$B${r_med_target})"); c3.fill = FILL_FORMULA; c3.number_format = "0.0000"; c3.border = BORDER_CELL
        c4 = ws.cell(row=r, column=4, value=f"=C{r}/$B${r_mad_target}"); c4.fill = FILL_FORMULA; c4.number_format = "0.000"; c4.border = BORDER_CELL
        c5 = ws.cell(row=r, column=5, value=f"=$B${r_thr_target}"); c5.number_format = "0.0"; c5.alignment = ALIGN_CENTER; c5.border = BORDER_CELL
        c6 = ws.cell(row=r, column=6, value=f'=IF(D{r}>$B${r_thr_target},"ANOMALO","OK")'); c6.alignment = ALIGN_CENTER; c6.border = BORDER_CELL
        r += 1

    r += 1
    r = add_section(ws, r, "Calcolo Mediana e MAD")
    assert r == r_med_target
    r = add_kv_row(ws, r, "Mediana", f"=MEDIAN(B{h_start}:B{h_end})", "-", "Funzione Excel MEDIAN / MEDIANA", False, "0.0000")
    assert r == r_mad_target
    r = add_kv_row(ws, r, "MAD", f"=MEDIAN(C{h_start}:C{h_end})", "-", "Mediana degli scarti assoluti", False, "0.0000")
    assert r == r_thr_target
    r = add_kv_row(ws, r, "Soglia Huber", 4.5, "-", "Valore critico Unichim 179/1", True, "0.0")

    r += 1
    # 0.63 è alla riga h_start+10, 0.64 alla riga h_start+11
    _, vref, _, _ = add_check_table(ws, r, [
        ("Mediana", f"=B{r_med_target}", 0.74, "rel", 0.01, "0.0000"),
        ("MAD", f"=B{r_mad_target}", 0.02, "rel", 0.01, "0.0000"),
        ("Statistica Huber per 0,63", f"=D{h_start+10}", 5.5, "rel", 0.01, "0.000"),
        ("Statistica Huber per 0,64", f"=D{h_start+11}", 5.0, "rel", 0.01, "0.000"),
        ("Esito anomalia 0,63 (soglia > 4,5)", f"=F{h_start+10}", "ANOMALO", "exact_text", 0, "@"),
        ("Esito anomalia 0,64 (soglia > 4,5)", f"=F{h_start+11}", "ANOMALO", "exact_text", 0, "@"),
    ])
    register(3, "unichim_179_1_huber_test", "Unichim 179/1 - Test di Huber (Mediana e MAD)", "Norma / Guida", "03_Unichim_Huber", vref, "MAD", f"B{r_mad_target}", f"C{r+3}", "0.0000")

    # =========================================================================
    # 04. Unichim 179/1 - Grubbs (No outlier)
    # =========================================================================
    ws = wb.create_sheet("04_Unichim_Grubbs")
    r = setup_sheet(
        ws,
        "04. Unichim 179/1 - Esempio 1: Test di Grubbs (Caso senza Outlier)",
        "unichim_179_1_grubbs_test", "Normalità e Outlier", "Norma / Guida pubblicata",
        "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        "Verifica della statistica G di Grubbs su n=12 dati per il valore minimo sospetto 0,63 (non anomalo)."
    )
    r = add_section(ws, r, "Dati di Input (n = 12)")
    r = add_table_header(ws, r, ["#", "Dato x_i", "", "", "", ""])
    g1_start = r
    g1_end = r + len(sw_data) - 1
    for i, val in enumerate(sw_data, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        for col in range(3, 7): ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo Test di Grubbs")
    r_susp = r; r = add_kv_row(ws, r, "Valore sospetto (minimo)", f"=MIN(B{g1_start}:B{g1_end})", "-", "Dato minimo della serie (0,63)", False, "0.00")
    r_gc = r; r = add_kv_row(ws, r, "G critico (n=12, alpha=5% due code)", 2.412, "-", "Tabella Unichim 179/1 / ISO 5725-2", True, "0.000")
    r_m = r; r = add_kv_row(ws, r, "Media campionaria", f"=AVERAGE(B{g1_start}:B{g1_end})", "-", "MEDIA dei 12 dati", False, "0.00000")
    r_sd = r; r = add_kv_row(ws, r, "Deviazione standard campionaria (s)", f"=STDEV(B{g1_start}:B{g1_end})", "-", "DEV.ST (denominatore n-1)", False, "0.00000")
    r_gstat = r; r = add_kv_row(ws, r, "Statistica G calcolata", f"=ABS(B{r_susp}-B{r_m})/B{r_sd}", "-", "|x_sosp - Media| / s", False, "0.0000")
    r_out = r; r = add_kv_row(ws, r, "Esito Outlier (G > G_crit)", f'=IF(B{r_gstat}>B{r_gc},"OUTLIER","NON OUTLIER")', "-", "Confronto con G critico", False)

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Media", f"=B{r_m}", 0.735, "rel", 0.01, "0.0000"),
        ("Deviazione Standard", f"=B{r_sd}", 0.0537, "rel", 0.01, "0.0000"),
        ("G Calcolato", f"=B{r_gstat}", 1.955, "rel", 0.01, "0.0000"),
        ("Esito Outlier", f"=B{r_out}", "NON OUTLIER", "exact_text", 0, "@"),
    ])
    register(4, "unichim_179_1_grubbs_test", "Unichim 179/1 - Test di Grubbs (No Outlier)", "Norma / Guida", "04_Unichim_Grubbs", vref, "G calcolato", f"B{r_gstat}", f"C{r+4}", "0.000")

    # =========================================================================
    # 05. NIST/SEMATECH - Grubbs (Outlier Confermato)
    # =========================================================================
    ws = wb.create_sheet("05_NIST_Grubbs")
    r = setup_sheet(
        ws,
        "05. NIST/SEMATECH Handbook - Sez. 1.3.5.17.1: Test di Grubbs (Outlier Confermato)",
        "nist_grubbs_outlier", "Normalità e Outlier", "Norma / Guida pubblicata",
        "NIST/SEMATECH e-Handbook of Statistical Methods, Sez. 1.3.5.17.1 (dati Tietjen & Moore, n=8)",
        "Verifica su un vero dato anomalo (245,57): G = 2,4687 supera sia G_crit a una coda NIST (2,032) sia a due code (2,126)."
    )
    nist_data = [199.31, 199.53, 200.19, 200.82, 201.92, 201.95, 202.18, 245.57]
    r = add_section(ws, r, "Dati di Input NIST (Isotopi di Uranio, n = 8)")
    r = add_table_header(ws, r, ["#", "Dato x_i", "", "", "", ""])
    g2_start = r
    g2_end = r + len(nist_data) - 1
    for i, val in enumerate(nist_data, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        for col in range(3, 7): ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo Test di Grubbs (NIST)")
    r_susp = r; r = add_kv_row(ws, r, "Valore sospetto (massimo)", f"=MAX(B{g2_start}:B{g2_end})", "-", "Dato massimo della serie (245,57)", False, "0.00")
    r_gc = r; r = add_kv_row(ws, r, "G critico (n=8, alpha=5% due code)", 2.126, "-", "Tabella app (NIST usa 2,032 a una coda)", True, "0.000")
    r_m = r; r = add_kv_row(ws, r, "Media campionaria", f"=AVERAGE(B{g2_start}:B{g2_end})", "-", "MEDIA degli 8 dati", False, "0.0000")
    r_sd = r; r = add_kv_row(ws, r, "Deviazione standard campionaria (s)", f"=STDEV(B{g2_start}:B{g2_end})", "-", "DEV.ST (n-1)", False, "0.0000")
    r_gstat = r; r = add_kv_row(ws, r, "Statistica G calcolata", f"=ABS(B{r_susp}-B{r_m})/B{r_sd}", "-", "Valore pubblicato NIST: 2,4687", False, "0.0000")
    r_out = r; r = add_kv_row(ws, r, "Esito Outlier (G > G_crit)", f'=IF(B{r_gstat}>B{r_gc},"OUTLIER","NON OUTLIER")', "-", "Outlier confermato", False)

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Media", f"=B{r_m}", 206.434, "rel", 0.01, "0.000"),
        ("Deviazione Standard", f"=B{r_sd}", 15.8526, "rel", 0.01, "0.0000"),
        ("G Calcolato (NIST)", f"=B{r_gstat}", 2.4687, "rel", 0.01, "0.0000"),
        ("Esito Outlier", f"=B{r_out}", "OUTLIER", "exact_text", 0, "@"),
    ])
    register(5, "nist_grubbs_outlier", "NIST/SEMATECH - Test di Grubbs (Outlier Confermato)", "Norma / Guida", "05_NIST_Grubbs", vref, "G calcolato", f"B{r_gstat}", f"C{r+4}", "0.0000")

    # =========================================================================
    # 06. Unichim 179/1 - Dixon
    # =========================================================================
    ws = wb.create_sheet("06_Unichim_Dixon")
    r = setup_sheet(
        ws,
        "06. Unichim 179/1 - Esempio 1: Test di Dixon per dati anomali",
        "unichim_179_1_dixon_test", "Normalità e Outlier", "Norma / Guida pubblicata",
        "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        "Calcolo della statistica Q di Dixon per n=12 (formula per 11 <= n <= 13: (x_2 - x_1)/(x_{n-1} - x_1))."
    )
    r = add_section(ws, r, "Dati Originali e Ordinati (n = 12)")
    r = add_table_header(ws, r, ["Indice i", "Dato grezzo", "Dato ordinato x_(i)", "", "", ""])
    d_start = r
    d_end = r + len(sw_data) - 1
    for i, val in enumerate(sw_data, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=f"=SMALL($B${d_start}:$B${d_end},A{r})"); c3.fill = FILL_FORMULA; c3.number_format = "0.00"; c3.border = BORDER_CELL
        for col in range(4, 7): ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo Statistica Q di Dixon (Minimo)")
    r_qc = r; r = add_kv_row(ws, r, "Q critico (n=12, alpha=5%)", 0.479, "-", "Tabella Dixon Unichim 179/1", True, "0.000")
    r_num = r; r = add_kv_row(ws, r, "Numeratore (x_(2) - x_(1))", f"=C{d_start+1}-C{d_start}", "-", "0,64 - 0,63", False, "0.0000")
    r_den = r; r = add_kv_row(ws, r, "Denominatore (x_(n-1) - x_(1))", f"=C{d_end-1}-C{d_start}", "-", "x_(11) - x_(1) per 11 <= n <= 13", False, "0.0000")
    r_q = r; r = add_kv_row(ws, r, "Q Calcolato", f"=B{r_num}/B{r_den}", "-", "Numeratore / Denominatore", False, "0.0000")
    r_out = r; r = add_kv_row(ws, r, "Esito Outlier (Q > Q_crit)", f'=IF(B{r_q}>B{r_qc},"OUTLIER","NON OUTLIER")', "-", "0,0588 < 0,479 -> non anomalo", False)

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Q Calcolato", f"=B{r_q}", 0.0588, "rel", 0.01, "0.0000"),
        ("Esito Outlier", f"=B{r_out}", "NON OUTLIER", "exact_text", 0, "@"),
    ])
    register(6, "unichim_179_1_dixon_test", "Unichim 179/1 - Test di Dixon (Q-test)", "Norma / Guida", "06_Unichim_Dixon", vref, "Q calcolato", f"B{r_q}", f"C{r+2}", "0.0000")

    # =========================================================================
    # 07. Unichim 179/1 - Statistiche Descrittive
    # =========================================================================
    ws = wb.create_sheet("07_Unichim_Statistiche")
    r = setup_sheet(
        ws,
        "07. Unichim 179/1 - Esempio 1: Statistiche Descrittive",
        "unichim_179_1_descriptive_stats", "Statistica di Base", "Norma / Guida pubblicata",
        "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        "Calcolo di Media, Deviazione Standard e Limite di Ripetibilità r = t(n-1)*sqrt(2)*s sui 10 dati validi."
    )
    u_stats_data = [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74]
    r = add_section(ws, r, "Dati di Input (n = 10 dopo rimozione anomalie Huber)")
    r = add_table_header(ws, r, ["#", "Dato x_i", "", "", "", ""])
    s1_start = r; s1_end = r + len(u_stats_data) - 1
    for i, val in enumerate(u_stats_data, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        for col in range(3, 7): ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_t = r; r = add_kv_row(ws, r, "t di Student (v=9, 95% due code)", 2.262, "-", "Tabella Student t(9)", True, "0.000")
    r_m = r; r = add_kv_row(ws, r, "Media", f"=AVERAGE(B{s1_start}:B{s1_end})", "-", "MEDIA", False, "0.0000")
    r_sd = r; r = add_kv_row(ws, r, "Deviazione Standard (s)", f"=STDEV(B{s1_start}:B{s1_end})", "-", "DEV.ST", False, "0.0000")
    r_rep = r; r = add_kv_row(ws, r, "Limite di Ripetibilità (r)", f"=B{r_t}*SQRT(2)*B{r_sd}", "-", "t * RADQ(2) * s", False, "0.0000")

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Media", f"=B{r_m}", 0.755, "rel", 0.01, "0.000"),
        ("Deviazione Standard", f"=B{r_sd}", 0.029, "rel", 0.01, "0.000"),
        ("Limite di Ripetibilità (r)", f"=B{r_rep}", 0.093, "rel", 0.01, "0.000"),
    ])
    register(7, "unichim_179_1_descriptive_stats", "Unichim 179/1 - Statistiche Descrittive", "Norma / Guida", "07_Unichim_Statistiche", vref, "Limite r", f"B{r_rep}", f"C{r+4}", "0.000")

    # =========================================================================
    # 08. JCGM 100:2008 (GUM) - H.1.6 Welch-Satterthwaite
    # =========================================================================
    ws = wb.create_sheet("08_GUM_WelchSatt")
    r = setup_sheet(
        ws,
        "08. JCGM 100:2008 (GUM) - Allegato H.1.6: Welch-Satterthwaite (Blocchetto Pianparallelo)",
        "gum_h1_6_welch_satterthwaite", "Incertezza Estesa", "Norma / Guida pubblicata",
        "JCGM 100:2008 (GUM), Allegato H.1 (Tabella H.1 e par. H.1.6), Allegato G (G.4.1 Nota 1 e Tabella G.2, p=95%)",
        "Calcolo di u_c, v_eff (troncato per difetto a 16 secondo GUM G.4.1 Nota 1 / H.1.6) e k al 95% (2,120 da Tabella G.2)."
    )
    r = add_section(ws, r, "Contributi di Incertezza Pubblicati (GUM Tabella H.1)")
    r = add_table_header(ws, r, ["Contributo", "u_i (nm)", "Gradi libertà v_i", "u_i^2 (nm^2)", "u_i^4 / v_i (nm^4)", "Note"])
    gum_rows = [
        ("u(l_s) - Taratura blocchetto campione", 25.0, 18, "Certificato campione"),
        ("u(d) - Differenza di lunghezza", 9.7, 25.6, "Ripetibilità + comparatore"),
        ("c_da*u(da) - Diff. coeff. dilatazione", 2.9, 50, "Tipo B, affidabilità 10%"),
        ("c_dt*u(dt) - Differenza di temperatura", 16.6, 2, "Tipo B, affidabilità 50%"),
    ]
    g_start = r; g_end = r + len(gum_rows) - 1
    for name, ui, dfi, note in gum_rows:
        c1 = ws.cell(row=r, column=1, value=name); c1.font = FONT_LABEL; c1.border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=ui); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.0"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=dfi); c3.fill = FILL_INPUT; c3.font = FONT_INPUT; c3.number_format = "0.0"; c3.border = BORDER_CELL
        c4 = ws.cell(row=r, column=4, value=f"=B{r}^2"); c4.fill = FILL_FORMULA; c4.number_format = "0.00"; c4.border = BORDER_CELL
        c5 = ws.cell(row=r, column=5, value=f"=(B{r}^4)/C{r}"); c5.fill = FILL_FORMULA; c5.number_format = "0.00"; c5.border = BORDER_CELL
        c6 = ws.cell(row=r, column=6, value=note); c6.font = FONT_NOTE; c6.border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Aggregazione Welch-Satterthwaite e Fattore k (95%)")
    r_uc = r; r = add_kv_row(ws, r, "Incertezza composta u_c", f"=SQRT(SUM(D{g_start}:D{g_end}))", "nm", "RADQ(somma u_i^2) -> GUM arrotonda a 32 nm", False, "0.00")
    r_vraw = r; r = add_kv_row(ws, r, "Gradi libertà effettivi v_eff (esatto)", f"=(B{r_uc}^4)/SUM(E{g_start}:E{g_end})", "-", "u_c^4 / somma(u_i^4 / v_i)", False, "0.00")
    r_vint = r; r = add_kv_row(ws, r, "v_eff troncato per difetto (GUM G.4.1 Nota 1)", f"=INT(B{r_vraw})", "-", "Coincide esattamente con 16 (JCGM 100:2008, par. H.1.6)", False, "0")
    r_k = r; r = add_kv_row(ws, r, "Fattore di copertura k (t_95, v=16)", 2.120, "-", "GUM Tabella G.2 (p=95%, v=16)", True, "0.000")
    r_U = r; r = add_kv_row(ws, r, "Incertezza Estesa U_95", f"=B{r_k}*B{r_uc}", "nm", "k * u_c", False, "0.00")

    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Incertezza composta u_c (nm)", f"=B{r_uc}", 31.67, "abs", 0.05, "0.00"),
        ("v_eff troncato (GUM H.1.6)", f"=B{r_vint}", 16, "exact", 0, "0"),
        ("Fattore k al 95% (GUM Tab. G.2)", f"=B{r_k}", 2.120, "abs", 0.001, "0.000"),
        ("Incertezza Estesa U_95 (nm)", f"=B{r_U}", 67.14, "abs", 0.05, "0.00"),
    ])
    register(8, "gum_h1_6_welch_satterthwaite", "JCGM 100:2008 (GUM) - Welch-Satterthwaite (H.1.6)", "Norma / Guida", "08_GUM_WelchSatt", vref, "v_eff troncato", f"B{r_vint}", f"C{r+3}", "0")

    # =========================================================================
    # 09. EURAMET cg-18 - Esempio G1 (Bilancia in SST 20 mg/L)
    # =========================================================================
    def build_sst_sheet(sheet_name, title, test_id, origin, reference, desc, inputs, expected, num):
        ws_s = wb.create_sheet(sheet_name)
        rr = setup_sheet(ws_s, title, test_id, "Incertezza Estesa", origin, reference, desc)
        rr = add_section(ws_s, rr, "Dati di Input (Bilancia, Vetreria e Ripetibilità SST)")
        r_mean = rr; rr = add_kv_row(ws_s, rr, "Concentrazione media SST", inputs["mean"], "mg/L", "Media delle repliche SST", True, "0.00")
        r_cv = rr; rr = add_kv_row(ws_s, rr, "CV% sperimentale (u_r%)", inputs["cv"], "%", "Contributo ripetibilità", True, "0.00")
        r_vol = rr; rr = add_kv_row(ws_s, rr, "Volume vetreria (V)", inputs["vol"], "mL", "Volume filtrato", True, "0")
        r_tol = rr; rr = add_kv_row(ws_s, rr, "Tolleranza vetreria (±a)", inputs["tol"], "mL", "Distribuzione rettangolare (/RADQ(3))", True, "0.00")
        r_a = rr; rr = add_kv_row(ws_s, rr, "Bilancia alpha", inputs["alpha"], "g", "Termine costante U_gl = alpha + beta*R", True, "0.00000")
        r_b = rr; rr = add_kv_row(ws_s, rr, "Bilancia beta", inputs["beta"], "-", "Termine proporzionale al carico R", True, "0.00E+00")
        rr += 1
        rr = add_section(ws_s, rr, "Calcolo Passo-Passo Modello Gravimetrico SST")
        r_R = rr; rr = add_kv_row(ws_s, rr, "Peso netto medio R", f"=(B{r_mean}*(B{r_vol}/1000))/1000", "g", "Retro-calcolo: (C * V_L) / 1000", False, "0.00000")
        r_Ugl = rr; rr = add_kv_row(ws_s, rr, "Incertezza globale bilancia U_gl(R)", f"=B{r_a}+B{r_b}*B{r_R}", "g", "EURAMET cg-18: alpha + beta * R", False, "0.0000E+00")
        r_uL = rr; rr = add_kv_row(ws_s, rr, "Incertezza tipo singola pesata u_L", f"=B{r_Ugl}/2", "g", "U_gl / 2 (k = 2)", False, "0.0000E+00")
        r_uW = rr; rr = add_kv_row(ws_s, rr, "Incertezza peso netto u_Wnet", f"=SQRT(2)*B{r_uL}", "g", "RADQ(2) * u_L (tara + lordo)", False, "0.0000E+00")
        r_uWrel = rr; rr = add_kv_row(ws_s, rr, "u_PesoNetto relativa (u_Wnet / R)", f"=B{r_uW}/B{r_R}", "-", "Contributo relativo bilancia", False, "0.0000E+00")
        r_uVrel = rr; rr = add_kv_row(ws_s, rr, "u_Volume relativa", f"=(B{r_tol}/SQRT(3))/B{r_vol}", "-", "(Tolleranza / RADQ(3)) / V", False, "0.0000E+00")
        r_ur = rr; rr = add_kv_row(ws_s, rr, "u_Ripetibilità relativa", f"=B{r_cv}/100", "-", "CV% / 100", False, "0.00000")
        r_uc = rr; rr = add_kv_row(ws_s, rr, "Incertezza composta relativa (u_c)", f"=SQRT(B{r_uVrel}^2+B{r_uWrel}^2+B{r_ur}^2)", "-", "RADQ(u_V^2 + u_Wnet^2 + u_r^2)", False, "0.00000")
        r_Urel = rr; rr = add_kv_row(ws_s, rr, "Incertezza Estesa U% (k = 2)", f"=2*B{r_uc}*100", "%", "2 * u_c * 100", False, "0.0000")
        r_Uabs = rr; rr = add_kv_row(ws_s, rr, "Incertezza Estesa Assoluta (U_abs)", f"=(B{r_Urel}/100)*B{r_mean}", "mg/L", "(U% / 100) * Media", False, "0.0000")
        rr += 1
        _, vref, _, _ = add_check_table(ws_s, rr, [
            ("u_Volume (rel)", f"=B{r_uVrel}", expected["u_V_rel"], "abs", 1e-7, "0.0000E+00"),
            ("u_PesoNetto (rel)", f"=B{r_uWrel}", expected["u_Wnet_rel"], "abs", 1e-7, "0.0000E+00"),
            ("U Estesa (%)", f"=B{r_Urel}", expected["U_rel_perc"], "abs", 0.01, "0.0000"),
            ("U Estesa Assoluta (mg/L)", f"=B{r_Uabs}", expected["U_abs"], "abs", 0.01, "0.0000"),
        ])
        register(num, test_id, title.split(". ", 1)[1], "Norma / Guida" if origin.startswith("Norma") else "Verifica interna", sheet_name, vref, "U Estesa (%)", f"B{r_Urel}", f"C{rr+4}", "0.0000")

    build_sst_sheet(
        "09_EURAMET_SST",
        "09. EURAMET cg-18 - Esempio G1: Bilancia Analitica in Analisi SST",
        "euramet_cg18_g1_sst", "Norma / Guida pubblicata",
        "EURAMET cg-18 (v.01), Appendice G, Esempio G1 (pagg. 57-58) — Bilancia 200 g / 0,1 mg applicata a SST",
        "Parametri ufficiali EURAMET cg-18 G1 (U_gl = 0,27 mg + 7,13e-6*R) su campione SST a bassa concentrazione (20 mg/L).",
        {"mean": 20, "cv": 1.0, "vol": 1000, "tol": 0.6, "alpha": 0.00027, "beta": 7.13e-6},
        {"u_V_rel": 0.00034641, "u_Wnet_rel": 0.00955098, "U_rel_perc": 2.7665, "U_abs": 0.5533},
        9
    )

    # =========================================================================
    # 10. Test Sintetico: Fattore di Risposta + ICV
    # =========================================================================
    ws = wb.create_sheet("10_Sint_FattRisp")
    r = setup_sheet(
        ws,
        "10. Test Sintetico: Incertezza da Fattore di Risposta + ICV",
        "synthetic_response_factor", "Taratura", "Verifica interna a doppio calcolo",
        "Caso sintetico di verifica interna (Fattore di Risposta + confronto ICV)",
        "Verifica la selezione conservativa del massimo tra u_taratura = Criterio/sqrt(3) e u_ICV = RSD_ICV/sqrt(3)."
    )
    r = add_section(ws, r, "Dati di Input")
    r_crit = r; r = add_kv_row(ws, r, "Criterio accettabilità RF", 5.0, "%", "Distribuzione rettangolare", True, "0.0")
    r_icv = r; r = add_kv_row(ws, r, "RSD max Controllo Taratura (ICV)", 15.0, "%", "Distribuzione rettangolare (prevale)", True, "0.0")
    r_xk = r; r = add_kv_row(ws, r, "Concentrazione campione (x_k)", 50.0, "conc", "Concentrazione nominale", True, "0.0")
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_ut = r; r = add_kv_row(ws, r, "u_taratura (%)", f"=B{r_crit}/SQRT(3)", "%", "5 / RADQ(3)", False, "0.0000")
    r_ui = r; r = add_kv_row(ws, r, "u_ICV (%)", f"=B{r_icv}/SQRT(3)", "%", "15 / RADQ(3)", False, "0.0000")
    r_uf = r; r = add_kv_row(ws, r, "u_finale (%) = MAX(u_tar, u_ICV)", f"=MAX(B{r_ut},B{r_ui})", "%", "Selezione prudenziale del massimo", False, "0.0000")
    r_ua = r; r = add_kv_row(ws, r, "u_finale assoluta", f"=(B{r_uf}/100)*ABS(B{r_xk})", "conc", "(u_finale% / 100) * |x_k|", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("u_taratura (%)", f"=B{r_ut}", 2.887, "abs", 0.001, "0.0000"),
        ("u_finale (%)", f"=B{r_uf}", 8.660, "abs", 0.001, "0.0000"),
        ("u_finale assoluta", f"=B{r_ua}", 4.33, "abs", 0.01, "0.0000"),
    ])
    register(10, "synthetic_response_factor", "Verifica Interna: Fattore di Risposta + ICV", "Verifica interna", "10_Sint_FattRisp", vref, "u_finale (%)", f"B{r_uf}", f"C{r+3}", "0.000")

    # =========================================================================
    # 11. Test Sintetico: SST alta concentrazione (500 mg/L)
    # =========================================================================
    build_sst_sheet(
        "11_Sint_SST_500",
        "11. Test Sintetico: Incertezza SST (500 mg/L - Alta Concentrazione)",
        "synthetic_sst", "Verifica interna a doppio calcolo",
        "Caso sintetico di verifica interna (Gravimetria SST ad alta concentrazione)",
        "Verifica del modello SST ad alta concentrazione (500 mg/L, CV 2,5%) dove domina la ripetibilità.",
        {"mean": 500, "cv": 2.5, "vol": 1000, "tol": 0.6, "alpha": 0.0001, "beta": 2e-6},
        {"u_V_rel": 0.0003464, "u_Wnet_rel": 0.0001428, "U_rel_perc": 5.00, "U_abs": 25.00},
        11
    )

    # =========================================================================
    # 12. Test Sintetico: Catena di Trattamento (Diluizione)
    # =========================================================================
    ws = wb.create_sheet("12_Sint_Diluizione")
    r = setup_sheet(
        ws,
        "12. Test Sintetico: Catena di Trattamento (Diluizione Pipetta + Matraccio)",
        "synthetic_treatment_dilution", "Preparazione Campioni", "Verifica interna a doppio calcolo",
        "Caso sintetico di verifica interna (Diluizione 10 mL -> 100 mL)",
        "Propagazione dell'incertezza attraverso una diluizione: pipetta (U%=0,25% k=2) e matraccio (100 mL ± 0,1 mL)."
    )
    r = add_section(ws, r, "Dati di Input")
    r_c0 = r; r = add_kv_row(ws, r, "Concentrazione iniziale (C0)", 1000, "conc", "Incertezza iniziale = 0", True, "0.0")
    r_vp = r; r = add_kv_row(ws, r, "Volume prelievo pipetta (V_pip)", 10, "mL", "Volume tarato", True, "0.0")
    r_up = r; r = add_kv_row(ws, r, "Incertezza pipetta U% (k=2)", 0.25, "%", "Certificato pipetta (k=2 -> /2)", True, "0.00")
    r_vf = r; r = add_kv_row(ws, r, "Volume matraccio (V_matr)", 100, "mL", "Volume finale", True, "0.0")
    r_tf = r; r = add_kv_row(ws, r, "Tolleranza matraccio (±a)", 0.1, "mL", "Distribuzione rettangolare (/RADQ(3))", True, "0.00")
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_cf = r; r = add_kv_row(ws, r, "Concentrazione Finale", f"=B{r_c0}*(B{r_vp}/B{r_vf})", "conc", "C0 * (V_pip / V_matr)", False, "0.0000")
    r_upr = r; r = add_kv_row(ws, r, "u_pipetta relativa", f"=(B{r_up}/100)/2", "-", "(U% / 100) / 2", False, "0.000000")
    r_ufr = r; r = add_kv_row(ws, r, "u_matraccio relativa", f"=(B{r_tf}/SQRT(3))/B{r_vf}", "-", "(Tol / RADQ(3)) / V_matr", False, "0.000000")
    r_uc = r; r = add_kv_row(ws, r, "u_combinata relativa (%)", f"=SQRT(B{r_upr}^2+B{r_ufr}^2)*100", "%", "RADQ(u_pip^2 + u_matr^2) * 100", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Concentrazione Finale", f"=B{r_cf}", 100.0, "abs", 0.001, "0.0000"),
        ("u_combinata relativa (%)", f"=B{r_uc}", 0.1376, "abs", 0.001, "0.0000"),
    ])
    register(12, "synthetic_treatment_dilution", "Verifica Interna: Diluizione (Pipetta + Matraccio)", "Verifica interna", "12_Sint_Diluizione", vref, "u_comb (%)", f"B{r_uc}", f"C{r+3}", "0.0000")

    # =========================================================================
    # 13. Test Sintetico: Incertezza Estesa (Aggregazione)
    # =========================================================================
    ws = wb.create_sheet("13_Sint_IncEstesa")
    r = setup_sheet(
        ws,
        "13. Test Sintetico: Incertezza Estesa (Aggregazione Completa)",
        "synthetic_expanded_uncertainty", "Incertezza Estesa", "Verifica interna a doppio calcolo",
        "Caso sintetico di verifica interna (Ripetibilità + Bias + Taratura con Welch-Satterthwaite)",
        "Aggregazione Root Sum Square di 3 contributi (di cui Bias con v = Infinito) e determinazione di v_eff, k e U%."
    )
    r = add_section(ws, r, "Contributi di Incertezza Relativi")
    r = add_table_header(ws, r, ["Contributo", "u_rel (%)", "u_rel (decimale)", "Gradi libertà v_i", "u_rel^2", "u_rel^4 / v_i"])
    e_start = r
    rows_13 = [
        ("Ripetibilità (CV%)", 5.0, 9),
        ("Bias / Preparazione Spike", 2.0, "Infinito"),
        ("Taratura (Retta)", 1.5, 4),
    ]
    for name, uperc, dfi in rows_13:
        ws.cell(row=r, column=1, value=name).font = FONT_LABEL; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=uperc); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.00"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=f"=B{r}/100"); c3.fill = FILL_FORMULA; c3.number_format = "0.00000"; c3.border = BORDER_CELL
        c4 = ws.cell(row=r, column=4, value=dfi); c4.fill = FILL_INPUT; c4.alignment = ALIGN_CENTER; c4.border = BORDER_CELL
        c5 = ws.cell(row=r, column=5, value=f"=C{r}^2"); c5.fill = FILL_FORMULA; c5.number_format = "0.0000000"; c5.border = BORDER_CELL
        if dfi == "Infinito":
            c6 = ws.cell(row=r, column=6, value=0)
        else:
            c6 = ws.cell(row=r, column=6, value=f"=(C{r}^4)/D{r}")
        c6.fill = FILL_FORMULA; c6.number_format = "0.0000E+00"; c6.border = BORDER_CELL
        r += 1
    e_end = r - 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_uc = r; r = add_kv_row(ws, r, "Incertezza composta u_c (rel)", f"=SQRT(SUM(E{e_start}:E{e_end}))", "-", "RADQ(somma u_i^2)", False, "0.00000")
    r_vr = r; r = add_kv_row(ws, r, "v_eff (esatto)", f"=(B{r_uc}^4)/SUM(F{e_start}:F{e_end})", "-", "Formula di Welch-Satterthwaite", False, "0.00")
    r_vi = r; r = add_kv_row(ws, r, "v_eff troncato per difetto", f"=INT(B{r_vr})", "-", "Parte intera conservativa", False, "0")
    r_k = r; r = add_kv_row(ws, r, "Fattore k (t_95 per v=13)", 2.160, "-", "Tabella t di Student (95%, v=13)", True, "0.000")
    r_U = r; r = add_kv_row(ws, r, "Incertezza Estesa U (%)", f"=B{r_k}*B{r_uc}*100", "%", "k * u_c * 100", False, "0.00")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("v_eff (parte intera)", f"=B{r_vi}", 13, "exact", 0, "0"),
        ("Fattore k", f"=B{r_k}", 2.160, "abs", 0.001, "0.000"),
        ("Incertezza Estesa U (%)", f"=B{r_U}", 12.07, "abs", 0.01, "0.00"),
    ])
    register(13, "synthetic_expanded_uncertainty", "Verifica Interna: Incertezza Estesa (Aggregazione)", "Verifica interna", "13_Sint_IncEstesa", vref, "U Estesa (%)", f"B{r_U}", f"C{r+4}", "0.00")

    # =========================================================================
    # 14. Verifica Interna: Matrix Spike Completo
    # =========================================================================
    ws = wb.create_sheet("14_Matrix_Spike")
    r = setup_sheet(
        ws,
        "14. Verifica Interna: Matrix Spike Completo (Matraccio + Aggiunta Solvente + Accuratezza)",
        "internal_matrix_spike_complete", "Preparazione Campioni", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per actionCalculateSpikeUncertainty (mg/L->µg/L, volume intermedio, addSolvent, controlli)",
        "CRM 10 mg/L (U=1% k=2) -> Pass.1: 3 mL (intervallo [1,5]->max 1,0%) + 1 mL in 100 mL -> Pass.2: 5 mL + 5 mL solvente -> 200 µg/L."
    )
    r = add_section(ws, r, "Dati di Input (CRM, Passaggio 1 Matraccio, Passaggio 2 Aggiunta Solvente, Misure)")
    r_crm_c = r; r = add_kv_row(ws, r, "Concentrazione CRM iniziale", 10.0, "mg/L", "Da convertire in µg/L (*1000)", True, "0.0")
    r_crm_U = r; r = add_kv_row(ws, r, "Incertezza certificata CRM U% (k=2)", 1.0, "%", "u_rel = U% / 200 (senza /RADQ(3))", True, "0.00")
    r_w1v = r; r = add_kv_row(ws, r, "Pass.1 - Prelievo 1 (volume intermedio)", 3.0, "mL", "Tra 1 mL (1,0%) e 5 mL (0,4%)", True, "0.0")
    r_p1U = r; r = add_kv_row(ws, r, "Pipetta U% al punto 1 mL (k=2)", 1.0, "%", "Estremo inferiore intervallo [1, 5] mL", True, "0.00")
    r_p5U = r; r = add_kv_row(ws, r, "Pipetta U% al punto 5 mL (k=2)", 0.4, "%", "Estremo superiore intervallo [1, 5] mL", True, "0.00")
    r_w2v = r; r = add_kv_row(ws, r, "Pass.1 - Prelievo 2 (volume esatto)", 1.0, "mL", "Punto esatto 1 mL (U%=1,0%)", True, "0.0")
    r_f1v = r; r = add_kv_row(ws, r, "Pass.1 - Volume matraccio", 100.0, "mL", "Diluizione bringToVolume", True, "0.0")
    r_f1t = r; r = add_kv_row(ws, r, "Pass.1 - Tolleranza matraccio (±a)", 0.1, "mL", "Distribuzione rettangolare", True, "0.00")
    r_vi = r; r = add_kv_row(ws, r, "Pass.2 - Prelievo V_i", 5.0, "mL", "Pipetta a 5 mL (U%=0,4%)", True, "0.0")
    r_va = r; r = add_kv_row(ws, r, "Pass.2 - Solvente aggiunto V_a", 5.0, "mL", "Pipetta a 5 mL (U%=0,4%)", True, "0.0")
    r_nom = r; r = add_kv_row(ws, r, "Valore nominale dichiarato", 200.0, "µg/L", "Per controllo preparazione (< 0,5%)", True, "0.0")
    r_meas = r; r = add_kv_row(ws, r, "Media misurata sul campione", 201.5, "µg/L", "Per controllo accuratezza (<= 2)", True, "0.0")
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo Indipendente (Formule Excel)")
    r_c0ug = r; r = add_kv_row(ws, r, "C0 convertita in µg/L", f"=B{r_crm_c}*1000", "µg/L", "mg/L -> µg/L", False, "0.00")
    r_ucrm = r; r = add_kv_row(ws, r, "u_rel (CRM)", f"=(B{r_crm_U}/100)/2", "-", "U% / 200", False, "0.000000")
    r_u3_U = r; r = add_kv_row(ws, r, "U% conservativa per 3 mL", f"=MAX(B{r_p1U},B{r_p5U})", "%", "Massimo tra i due punti vicini [1, 5] mL", False, "0.00")
    r_uw1 = r; r = add_kv_row(ws, r, "u_abs prelievo 1 (3 mL)", f"=((B{r_u3_U}/100)/2)*B{r_w1v}", "mL", "(U%/200) * 3", False, "0.00000")
    r_uw2 = r; r = add_kv_row(ws, r, "u_abs prelievo 2 (1 mL)", f"=((B{r_p1U}/100)/2)*B{r_w2v}", "mL", "(U%/200) * 1", False, "0.00000")
    r_uw1r = r; r = add_kv_row(ws, r, "u_rel prelievo totale Pass.1 (4 mL)", f"=SQRT(B{r_uw1}^2+B{r_uw2}^2)/(B{r_w1v}+B{r_w2v})", "-", "RADQ(u1^2+u2^2) / (3+1)", False, "0.000000")
    r_uf1r = r; r = add_kv_row(ws, r, "u_rel matraccio Pass.1", f"=(B{r_f1t}/SQRT(3))/B{r_f1v}", "-", "(0,1 / RADQ(3)) / 100", False, "0.000000")
    r_c1 = r; r = add_kv_row(ws, r, "Concentrazione dopo Pass.1", f"=B{r_c0ug}*((B{r_w1v}+B{r_w2v})/B{r_f1v})", "µg/L", "10000 * 4 / 100", False, "0.0000")
    r_uvi = r; r = add_kv_row(ws, r, "u_abs V_i (5 mL)", f"=((B{r_p5U}/100)/2)*B{r_vi}", "mL", "(0,4%/200) * 5", False, "0.00000")
    r_uva = r; r = add_kv_row(ws, r, "u_abs V_a (5 mL)", f"=((B{r_p5U}/100)/2)*B{r_va}", "mL", "(0,4%/200) * 5", False, "0.00000")
    r_uvir = r; r = add_kv_row(ws, r, "u_rel V_i (Pass.2)", f"=B{r_uvi}/B{r_vi}", "-", "u_abs(Vi) / Vi", False, "0.000000")
    r_uvfr = r; r = add_kv_row(ws, r, "u_rel V_f = V_i + V_a (Pass.2)", f"=SQRT(B{r_uvi}^2+B{r_uva}^2)/(B{r_vi}+B{r_va})", "-", "RADQ(u_Vi^2+u_Va^2) / (Vi+Va)", False, "0.000000")
    r_c2 = r; r = add_kv_row(ws, r, "Concentrazione Finale Spike", f"=B{r_c1}*(B{r_vi}/(B{r_vi}+B{r_va}))", "µg/L", "C1 * Vi / (Vi + Va)", False, "0.0000")
    r_utot = r; r = add_kv_row(ws, r, "u_composta relativa (%)", f"=SQRT(B{r_ucrm}^2+B{r_uw1r}^2+B{r_uf1r}^2+B{r_uvir}^2+B{r_uvfr}^2)*100", "%", "Somma in quadratura di tutti i 5 contributi", False, "0.0000")
    r_prep = r; r = add_kv_row(ws, r, "Controllo Preparazione (< 0,5%)", f'=IF(ABS(B{r_nom}-B{r_c2})<0.005*B{r_nom},"SUPERATO","FALLITO")', "-", "|C_nom - C_calc| < 0,005 * C_nom", False)
    r_rat = r; r = add_kv_row(ws, r, "Rapporto Accuratezza", f"=ABS(B{r_meas}-B{r_nom})/((B{r_utot}/100)*B{r_nom})", "-", "|Media - C_nom| / u_abs", False, "0.000")
    r_acc = r; r = add_kv_row(ws, r, "Controllo Accuratezza (<= 2)", f'=IF(B{r_rat}<=2,"SUPERATO","FALLITO")', "-", "Esattezza confermata se rapporto <= 2", False)
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Concentrazione Finale (µg/L)", f"=B{r_c2}", 200.0, "abs", 0.001, "0.0000"),
        ("u_composta relativa (%)", f"=B{r_utot}", 0.6853, "abs", 0.001, "0.0000"),
        ("Controllo Preparazione (< 0,5%)", f"=B{r_prep}", "SUPERATO", "exact_text", 0, "@"),
        ("Controllo Accuratezza (<= 2)", f"=B{r_acc}", "SUPERATO", "exact_text", 0, "@"),
    ])
    register(14, "internal_matrix_spike_complete", "Verifica Interna: Matrix Spike Completo", "Verifica interna", "14_Matrix_Spike", vref, "u_comp (%)", f"B{r_utot}", f"C{r+3}", "0.0000")

    # =========================================================================
    # 15. Verifica Interna: Estrazione + Concentrazione
    # =========================================================================
    ws = wb.create_sheet("15_Estr_Conc")
    r = setup_sheet(
        ws,
        "15. Verifica Interna: Catena di Trattamento (Estrazione + Concentrazione)",
        "internal_treatment_extraction_concentration", "Preparazione Campioni", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per actionCalculateTreatmentChain (Estrazione a pipette + Concentrazione)",
        "Estrazione da 500 mL (±0,25 mL) a 2 aliquote da 5 mL (U=0,4% k=2), poi Concentrazione da 100 mL (±0,1) a 10 mL (±0,04)."
    )
    r = add_section(ws, r, "Dati di Input")
    r_c0 = r; r = add_kv_row(ws, r, "Concentrazione iniziale", 50.0, "conc", "Sorgente manuale", True, "0.0")
    r_u0 = r; r = add_kv_row(ws, r, "Incertezza iniziale U% (k=2)", 1.0, "%", "u_rel = 0,5%", True, "0.00")
    r_evi = r; r = add_kv_row(ws, r, "Estrazione - Matraccio iniziale", 500.0, "mL", "Tolleranza sotto", True, "0.0")
    r_eti = r; r = add_kv_row(ws, r, "Estrazione - Tolleranza iniziale (±a)", 0.25, "mL", "Rettangolare", True, "0.00")
    r_ea1 = r; r = add_kv_row(ws, r, "Estrazione - Aliquota pipetta 1", 5.0, "mL", "U%=0,4% k=2", True, "0.0")
    r_ea2 = r; r = add_kv_row(ws, r, "Estrazione - Aliquota pipetta 2", 5.0, "mL", "U%=0,4% k=2", True, "0.0")
    r_epu = r; r = add_kv_row(ws, r, "Pipetta U% a 5 mL (k=2)", 0.4, "%", "Certificato pipetta", True, "0.00")
    r_cvi = r; r = add_kv_row(ws, r, "Concentrazione - Matraccio iniziale", 100.0, "mL", "Tolleranza ±0,1 mL", True, "0.0")
    r_cti = r; r = add_kv_row(ws, r, "Concentrazione - Tolleranza iniziale", 0.1, "mL", "Rettangolare", True, "0.00")
    r_cvf = r; r = add_kv_row(ws, r, "Concentrazione - Matraccio finale", 10.0, "mL", "Tolleranza ±0,04 mL", True, "0.0")
    r_ctf = r; r = add_kv_row(ws, r, "Concentrazione - Tolleranza finale", 0.04, "mL", "Rettangolare", True, "0.00")
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_ur0 = r; r = add_kv_row(ws, r, "u_rel iniziale", f"=(B{r_u0}/100)/2", "-", "U% / 200", False, "0.000000")
    r_ue1 = r; r = add_kv_row(ws, r, "u_rel matraccio iniziale Estrazione", f"=(B{r_eti}/SQRT(3))/B{r_evi}", "-", "(0,25/RADQ(3))/500", False, "0.000000")
    r_ua1 = r; r = add_kv_row(ws, r, "u_abs singola aliquota da 5 mL", f"=((B{r_epu}/100)/2)*B{r_ea1}", "mL", "(0,4%/200)*5", False, "0.00000")
    r_ue2 = r; r = add_kv_row(ws, r, "u_rel volume finale Estrazione (10 mL)", f"=SQRT(B{r_ua1}^2+B{r_ua1}^2)/(B{r_ea1}+B{r_ea2})", "-", "RADQ(u1^2+u2^2) / 10", False, "0.000000")
    r_c1 = r; r = add_kv_row(ws, r, "Concentrazione dopo Estrazione", f"=B{r_c0}*(B{r_evi}/(B{r_ea1}+B{r_ea2}))", "conc", "50 * (500 / 10) = 2500", False, "0.00")
    r_uc1 = r; r = add_kv_row(ws, r, "u_rel matraccio iniziale Concentrazione", f"=(B{r_cti}/SQRT(3))/B{r_cvi}", "-", "(0,1/RADQ(3))/100", False, "0.000000")
    r_uc2 = r; r = add_kv_row(ws, r, "u_rel matraccio finale Concentrazione", f"=(B{r_ctf}/SQRT(3))/B{r_cvf}", "-", "(0,04/RADQ(3))/10", False, "0.000000")
    r_cf = r; r = add_kv_row(ws, r, "Concentrazione Finale", f"=B{r_c1}*(B{r_cvi}/B{r_cvf})", "conc", "2500 * (100 / 10) = 25000", False, "0.00")
    r_ut = r; r = add_kv_row(ws, r, "u_combinata relativa (%)", f"=SQRT(B{r_ur0}^2+B{r_ue1}^2+B{r_ue2}^2+B{r_uc1}^2+B{r_uc2}^2)*100", "%", "Somma in quadratura dei 5 contributi", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Concentrazione Finale", f"=B{r_cf}", 25000.0, "abs", 0.01, "0.00"),
        ("u_combinata relativa (%)", f"=B{r_ut}", 0.5723, "abs", 0.001, "0.0000"),
    ])
    register(15, "internal_treatment_extraction_concentration", "Verifica Interna: Estrazione + Concentrazione", "Verifica interna", "15_Estr_Conc", vref, "u_comb (%)", f"B{r_ut}", f"C{r+3}", "0.0000")

    # =========================================================================
    # 16. Verifica Interna: Preparazione Soluzione di Taratura
    # =========================================================================
    ws = wb.create_sheet("16_Sol_Taratura")
    r = setup_sheet(
        ws,
        "16. Verifica Interna: Preparazione Soluzione di Taratura (2 Diluizioni)",
        "internal_calibration_solution", "Taratura", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per actionCalculateCalibrationSolutionUncertainty",
        "Standard madre 100 mg/L (U=0,8% k=2) convertito in µg/L e diluito in 2 passaggi (10->100 mL e 1->100 mL) a 100 µg/L."
    )
    r = add_section(ws, r, "Dati di Input")
    r_c0 = r; r = add_kv_row(ws, r, "Concentrazione standard madre", 100.0, "mg/L", "Da convertire in µg/L", True, "0.0")
    r_u0 = r; r = add_kv_row(ws, r, "Incertezza madre U% (k=2)", 0.8, "%", "u_rel = 0,4%", True, "0.00")
    r_v1 = r; r = add_kv_row(ws, r, "Pass.1 - Volume pipetta", 10.0, "mL", "U%=0,2% (k=2)", True, "0.0")
    r_up1 = r; r = add_kv_row(ws, r, "Pass.1 - Pipetta U% (k=2)", 0.2, "%", "u_rel = 0,1%", True, "0.00")
    r_v2 = r; r = add_kv_row(ws, r, "Pass.2 - Volume pipetta", 1.0, "mL", "U%=1,0% (k=2)", True, "0.0")
    r_up2 = r; r = add_kv_row(ws, r, "Pass.2 - Pipetta U% (k=2)", 1.0, "%", "u_rel = 0,5%", True, "0.00")
    r_vf = r; r = add_kv_row(ws, r, "Volume matraccio (Pass.1 e Pass.2)", 100.0, "mL", "Tolleranza ±0,1 mL", True, "0.0")
    r_tf = r; r = add_kv_row(ws, r, "Tolleranza matraccio (±a)", 0.1, "mL", "Rettangolare", True, "0.00")
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_cf = r; r = add_kv_row(ws, r, "Concentrazione Finale (µg/L)", f"=(B{r_c0}*1000)*(B{r_v1}/B{r_vf})*(B{r_v2}/B{r_vf})", "µg/L", "100000 * (10/100) * (1/100)", False, "0.0000")
    r_ur0 = r; r = add_kv_row(ws, r, "u_rel standard madre", f"=(B{r_u0}/100)/2", "-", "0,8% / 200", False, "0.000000")
    r_urp1 = r; r = add_kv_row(ws, r, "u_rel pipetta Pass.1", f"=(B{r_up1}/100)/2", "-", "0,2% / 200", False, "0.000000")
    r_urp2 = r; r = add_kv_row(ws, r, "u_rel pipetta Pass.2", f"=(B{r_up2}/100)/2", "-", "1,0% / 200", False, "0.000000")
    r_urf = r; r = add_kv_row(ws, r, "u_rel singolo matraccio 100 mL", f"=(B{r_tf}/SQRT(3))/B{r_vf}", "-", "(0,1/RADQ(3))/100 (contato 2 volte)", False, "0.000000")
    r_urel = r; r = add_kv_row(ws, r, "u_composta relativa (%)", f"=SQRT(B{r_ur0}^2+B{r_urp1}^2+B{r_urf}^2+B{r_urp2}^2+B{r_urf}^2)*100", "%", "Somma in quadratura dei 5 contributi", False, "0.0000")
    r_uabs = r; r = add_kv_row(ws, r, "u_composta assoluta (µg/L)", f"=(B{r_urel}/100)*B{r_cf}", "µg/L", "(u_rel% / 100) * C_fin", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Concentrazione Finale (µg/L)", f"=B{r_cf}", 100.0, "abs", 0.001, "0.0000"),
        ("u_composta relativa (%)", f"=B{r_urel}", 0.6532, "abs", 0.001, "0.0000"),
        ("u_composta assoluta (µg/L)", f"=B{r_uabs}", 0.6532, "abs", 0.001, "0.0000"),
    ])
    register(16, "internal_calibration_solution", "Verifica Interna: Soluzione di Taratura (2 Diluizioni)", "Verifica interna", "16_Sol_Taratura", vref, "u_comp (%)", f"B{r_urel}", f"C{r+3}", "0.0000")

    # =========================================================================
    # 17. Verifica Interna: Incertezza Massima Garantita e Pipette Equivalenti
    # =========================================================================
    ws = wb.create_sheet("17_Inc_Garantita")
    r = setup_sheet(
        ws,
        "17. Verifica Interna: Incertezza Massima Garantita e Pipette Equivalenti",
        "internal_guaranteed_uncertainty", "Incertezza Estesa", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per findGuaranteedPipetteUncertainty + calculateGuaranteedExpandedUncertainty",
        "Due pipette equivalenti [1,5,10] mL (una terza [0,5;2] mL da 5% viene esclusa), volume intermedio 3 mL -> max 1,6%."
    )
    r = add_section(ws, r, "Dati di Input (Criteri Metodo e Libreria Pipette/Matraccio)")
    r_cv = r; r = add_kv_row(ws, r, "CV% max metodo", 3.0, "%", "Contributo ripetibilità max", True, "0.00")
    r_icv = r; r = add_kv_row(ws, r, "ICV% max metodo", 5.0, "%", "Rettangolare (/RADQ(3))", True, "0.00")
    r_rif = r; r = add_kv_row(ws, r, "Materiale riferimento U% max (k=2)", 1.0, "%", "u_rel = U% / 200", True, "0.00")
    r_pa1 = r; r = add_kv_row(ws, r, "Pip_A [1,5,10] - U% a 1 mL", 1.0, "%", "Gruppo equivalente A+B", True, "0.00")
    r_pa5 = r; r = add_kv_row(ws, r, "Pip_A [1,5,10] - U% a 5 mL", 0.4, "%", "Gruppo equivalente A+B", True, "0.00")
    r_pb1 = r; r = add_kv_row(ws, r, "Pip_B [1,5,10] - U% a 1 mL", 1.6, "%", "Gruppo equivalente A+B (più conservativa)", True, "0.00")
    r_pb5 = r; r = add_kv_row(ws, r, "Pip_B [1,5,10] - U% a 5 mL", 0.6, "%", "Gruppo equivalente A+B", True, "0.00")
    r_po = r; r = add_kv_row(ws, r, "Pip_Other [0,5;2] - U% (NON equivalente)", 5.0, "%", "Esclusa perché profilo diverso", True, "0.00")
    r_vf = r; r = add_kv_row(ws, r, "Matraccio diluizione", 100.0, "mL", "Tolleranza ±0,1 mL", True, "0.0")
    r_tf = r; r = add_kv_row(ws, r, "Tolleranza matraccio (±a)", 0.1, "mL", "Rettangolare", True, "0.00")
    r_expv = r; r = add_kv_row(ws, r, "Valore nominale atteso", 100.0, "conc", "Per calcolo U_abs", True, "0.0")
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo Incertezza Garantita")
    r_m1 = r; r = add_kv_row(ws, r, "Massimo del gruppo equivalente a 1 mL", f"=MAX(B{r_pa1},B{r_pb1})", "%", "Solo Pip_A e Pip_B", False, "0.00")
    r_m5 = r; r = add_kv_row(ws, r, "Massimo del gruppo equivalente a 5 mL", f"=MAX(B{r_pa5},B{r_pb5})", "%", "Solo Pip_A e Pip_B", False, "0.00")
    r_gp = r; r = add_kv_row(ws, r, "Pipetta Garantita U% per 3 mL", f"=MAX(B{r_m1},B{r_m5})", "%", "Massimo sui due estremi [1, 5] mL", False, "0.000")
    r_uprep = r; r = add_kv_row(ws, r, "u_Preparazione Garantita (%)", f"=SQRT(((B{r_rif}/100)/2)^2+((B{r_gp}/100)/2)^2+((B{r_tf}/SQRT(3))/B{r_vf})^2)*100", "%", "CRM (k=2) + Pipetta max (k=2) + Matraccio", False, "0.0000")
    r_ur = r; r = add_kv_row(ws, r, "u_Ripetibilità max (rel)", f"=B{r_cv}/100", "-", "CV%_max / 100", False, "0.00000")
    r_uicv = r; r = add_kv_row(ws, r, "u_Taratura ICV max (rel)", f"=(B{r_icv}/100)/SQRT(3)", "-", "(ICV%_max / 100) / RADQ(3)", False, "0.00000")
    r_Urel = r; r = add_kv_row(ws, r, "U Garantita (%) con k = 2", f"=2*SQRT(B{r_ur}^2+B{r_uicv}^2+(B{r_uprep}/100)^2)*100", "%", "2 * u_c_gar * 100", False, "0.0000")
    r_Uabs = r; r = add_kv_row(ws, r, "U Garantita Assoluta", f"=(B{r_Urel}/100)*B{r_expv}", "conc", "(U_gar% / 100) * Valore nominale", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Pipetta Garantita U% (k=2)", f"=B{r_gp}", 1.6, "exact", 0, "0.000"),
        ("u_Preparazione Garantita (%)", f"=B{r_uprep}", 0.9452, "abs", 0.001, "0.0000"),
        ("U Garantita (%)", f"=B{r_Urel}", 8.5385, "abs", 0.01, "0.0000"),
        ("U Garantita Assoluta", f"=B{r_Uabs}", 8.5385, "abs", 0.01, "0.0000"),
    ])
    register(17, "internal_guaranteed_uncertainty", "Verifica Interna: Incertezza Massima Garantita", "Verifica interna", "17_Inc_Garantita", vref, "U Garantita (%)", f"B{r_Urel}", f"C{r+4}", "0.0000")

    # =========================================================================
    # 18. Verifica Interna: Retta di Taratura vs ICV
    # =========================================================================
    ws = wb.create_sheet("18_Retta_vs_ICV")
    r = setup_sheet(
        ws,
        "18. Verifica Interna: Retta di Taratura vs Controllo Taratura (ICV)",
        "internal_regression_vs_icv", "Taratura", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per actionCalculateRegression (entrambi i rami ICV alto vs ICV basso)",
        "Retta a 5 punti (10-50) e x_k=25 (p=1): verifica scelta 'Controllo Taratura' con ICV=10% e 'Incertezza Taratura' con ICV=1%."
    )
    r = add_section(ws, r, "Punti di Taratura (n = 5)")
    r = add_table_header(ws, r, ["#", "x", "y", "", "", ""])
    pts_18 = [(10, 10.1), (20, 19.9), (30, 30.2), (40, 39.8), (50, 50.0)]
    p18_s = r; p18_e = r + len(pts_18) - 1
    for i, (xv, yv) in enumerate(pts_18, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=xv); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.0"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=yv); c3.fill = FILL_INPUT; c3.font = FONT_INPUT; c3.number_format = "0.0"; c3.border = BORDER_CELL
        for col in range(4, 7): ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo Retta e Confronto ICV")
    r_xk = r; r = add_kv_row(ws, r, "Campione x_k (p = 1)", 25.0, "conc", "Repliche p = 1", True, "0.0")
    r_ih = r; r = add_kv_row(ws, r, "RSD_ICV alto", 10.0, "%", "Deve prevalere Controllo Taratura", True, "0.0")
    r_il = r; r = add_kv_row(ws, r, "RSD_ICV basso", 1.0, "%", "Deve restare Incertezza Taratura", True, "0.0")
    r_b = r; r = add_kv_row(ws, r, "Pendenza b", f"=SLOPE(C{p18_s}:C{p18_e},B{p18_s}:B{p18_e})", "-", "SLOPE", False, "0.00000")
    r_a = r; r = add_kv_row(ws, r, "Intercetta a", f"=INTERCEPT(C{p18_s}:C{p18_e},B{p18_s}:B{p18_e})", "-", "INTERCEPT", False, "0.00000")
    r_syx = r; r = add_kv_row(ws, r, "s_yx", f"=STEYX(C{p18_s}:C{p18_e},B{p18_s}:B{p18_e})", "-", "STEYX", False, "0.00000")
    r_yp = r; r = add_kv_row(ws, r, "y predetto per x_k", f"=B{r_b}*B{r_xk}+B{r_a}", "-", "b*x_k + a", False, "0.0000")
    r_uxr = r; r = add_kv_row(ws, r, "u_x da Retta (orig.)", f"=(B{r_syx}/ABS(B{r_b}))*SQRT(1+1/COUNT(B{p18_s}:B{p18_e})+((B{r_yp}-AVERAGE(C{p18_s}:C{p18_e}))^2)/((B{r_b}^2)*DEVSQ(B{p18_s}:B{p18_e})))", "conc", "Manuale Tecnico §3.1 (equivalente a Eurachem QUAM 2012 App. E.4)", False, "0.0000")
    r_uicvh = r; r = add_kv_row(ws, r, "u_ICV (caso alto 10%)", f"=((B{r_ih}/SQRT(3))/100)*ABS(B{r_xk})", "conc", "(10/RADQ(3))% * 25", False, "0.0000")
    r_ufh = r; r = add_kv_row(ws, r, "u_finale (ICV alto)", f"=MAX(B{r_uxr},B{r_uicvh})", "conc", "MAX(u_retta, u_ICV)", False, "0.0000")
    r_urh = r; r = add_kv_row(ws, r, "u_finale % (ICV alto)", f"=(B{r_ufh}/ABS(B{r_xk}))*100", "%", "(u_finale / x_k) * 100", False, "0.0000")
    r_srch = r; r = add_kv_row(ws, r, "Fonte selezionata (ICV alto)", f'=IF(B{r_uicvh}>B{r_uxr},"Controllo Taratura","Incertezza Taratura")', "-", "ICV > Retta", False)
    r_uicvl = r; r = add_kv_row(ws, r, "u_ICV (caso basso 1%)", f"=((B{r_il}/SQRT(3))/100)*ABS(B{r_xk})", "conc", "(1/RADQ(3))% * 25", False, "0.0000")
    r_ufl = r; r = add_kv_row(ws, r, "u_finale (ICV basso)", f"=MAX(B{r_uxr},B{r_uicvl})", "conc", "MAX(u_retta, u_ICV)", False, "0.0000")
    r_srcl = r; r = add_kv_row(ws, r, "Fonte selezionata (ICV basso)", f'=IF(B{r_uicvl}>B{r_uxr},"Controllo Taratura","Incertezza Taratura")', "-", "Retta > ICV", False)
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("u_x da Retta (orig.)", f"=B{r_uxr}", 0.1933, "abs", 0.001, "0.0000"),
        ("u_finale (ICV alto 10%)", f"=B{r_ufh}", 1.4434, "abs", 0.001, "0.0000"),
        ("u_finale % (ICV alto 10%)", f"=B{r_urh}", 5.7735, "abs", 0.001, "0.0000"),
        ("Fonte (ICV alto)", f"=B{r_srch}", "Controllo Taratura", "exact_text", 0, "@"),
        ("u_finale (ICV basso 1%)", f"=B{r_ufl}", 0.1933, "abs", 0.001, "0.0000"),
        ("Fonte (ICV basso)", f"=B{r_srcl}", "Incertezza Taratura", "exact_text", 0, "@"),
    ])
    register(18, "internal_regression_vs_icv", "Verifica Interna: Retta di Taratura vs ICV", "Verifica interna", "18_Retta_vs_ICV", vref, "u_finale (ICV 10%)", f"B{r_ufh}", f"C{r+3}", "0.0000")

    # =========================================================================
    # 19. Verifica Interna: Statistiche con Recupero %
    # =========================================================================
    ws = wb.create_sheet("19_Stat_Recupero")
    r = setup_sheet(
        ws,
        "19. Verifica Interna: Statistiche con Valore Nominale (Recupero %, CV%, r e r%)",
        "internal_stats_recovery_repeatability", "Statistica di Base", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per calculateDescriptiveStatistics(data, nominalValue)",
        "10 repliche (media 100,0) rispetto a valore nominale 105,0: verifica CV%, r, r% e Recupero % (95,24%)."
    )
    data_19 = [98.0, 99.0, 100.0, 101.0, 102.0, 99.5, 100.5, 98.5, 101.5, 100.0]
    r = add_section(ws, r, "Dati di Input (n = 10)")
    r = add_table_header(ws, r, ["#", "Misura x_i", "", "", "", ""])
    s19_s = r; s19_e = r + len(data_19) - 1
    for i, val in enumerate(data_19, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=val); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.0"; c2.border = BORDER_CELL
        for col in range(3, 7): ws.cell(row=r, column=col, value="").border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Calcolo Passo-Passo")
    r_nom = r; r = add_kv_row(ws, r, "Valore Nominale", 105.0, "conc", "Riferimento per Recupero %", True, "0.0")
    r_t = r; r = add_kv_row(ws, r, "t di Student (v=9, 95%)", 2.262, "-", "Tabella Student t(9)", True, "0.000")
    r_m = r; r = add_kv_row(ws, r, "Media", f"=AVERAGE(B{s19_s}:B{s19_e})", "conc", "MEDIA", False, "0.0000")
    r_sd = r; r = add_kv_row(ws, r, "Deviazione Standard (s)", f"=STDEV(B{s19_s}:B{s19_e})", "conc", "DEV.ST", False, "0.0000")
    r_cv = r; r = add_kv_row(ws, r, "CV (%)", f"=(B{r_sd}/B{r_m})*100", "%", "(s / Media) * 100", False, "0.0000")
    r_rr = r; r = add_kv_row(ws, r, "Limite di Ripetibilità (r)", f"=B{r_t}*SQRT(2)*B{r_sd}", "conc", "t * RADQ(2) * s", False, "0.0000")
    r_rp = r; r = add_kv_row(ws, r, "Limite di Ripetibilità (r%)", f"=(B{r_rr}/B{r_m})*100", "%", "(r / Media) * 100", False, "0.0000")
    r_rec = r; r = add_kv_row(ws, r, "Recupero (%)", f"=(B{r_m}/B{r_nom})*100", "%", "(Media / Valore Nominale) * 100", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Media", f"=B{r_m}", 100.0, "abs", 0.001, "0.0000"),
        ("CV (%)", f"=B{r_cv}", 1.2910, "abs", 0.001, "0.0000"),
        ("Limite Ripetibilità (r)", f"=B{r_rr}", 4.1298, "abs", 0.001, "0.0000"),
        ("Limite Ripetibilità (r%)", f"=B{r_rp}", 4.1298, "abs", 0.001, "0.0000"),
        ("Recupero (%)", f"=B{r_rec}", 95.2381, "abs", 0.001, "0.0000"),
    ])
    register(19, "internal_stats_recovery_repeatability", "Verifica Interna: Statistiche e Recupero %", "Verifica interna", "19_Stat_Recupero", vref, "Recupero (%)", f"B{r_rec}", f"C{r+6}", "0.0000")

    # =========================================================================
    # 20. Verifica Interna: Conversione Pesi Grezzi SST
    # =========================================================================
    ws = wb.create_sheet("20_SST_PesiGrezzi")
    r = setup_sheet(
        ws,
        "20. Verifica Interna: Conversione Pesi Grezzi SST (m1 - m0 -> mg/L)",
        "internal_sst_raw_weights", "Statistica di Base", "Verifica interna a doppio calcolo",
        "Doppio calcolo indipendente per calculateSSTConcentrations + calculateDescriptiveStatistics",
        "4 filtri SST pesati vuoti (m0) e con residuo (m1) su 500 mL (0,5 L) convertiti con C = (m1 - m0) * 1000 / V_L."
    )
    r = add_section(ws, r, "Parametro Volume Filtrato")
    r_vml = r; r = add_kv_row(ws, r, "Volume filtrato (mL)", 500.0, "mL", "Cilindro 500 mL", True, "0.0")
    r_vl = r; r = add_kv_row(ws, r, "Volume filtrato (L)", f"=B{r_vml}/1000", "L", "mL / 1000", False, "0.000")
    r += 1
    r = add_section(ws, r, "Tabella Pesate Grezze e Conversione in Concentrazione (mg/L)")
    r = add_table_header(ws, r, ["Replica", "Filtro vuoto m0 (g)", "Filtro + residuo m1 (g)", "Peso netto m1-m0 (g)", "Concentrazione (mg/L)", "Note"])
    sst_rows = [
        (0.1200, 0.1450),
        (0.1210, 0.1470),
        (0.1195, 0.1440),
        (0.1205, 0.1460),
    ]
    s20_s = r; s20_e = r + len(sst_rows) - 1
    for i, (m0, m1) in enumerate(sst_rows, start=1):
        ws.cell(row=r, column=1, value=i).alignment = ALIGN_CENTER; ws.cell(row=r, column=1).border = BORDER_CELL
        c2 = ws.cell(row=r, column=2, value=m0); c2.fill = FILL_INPUT; c2.font = FONT_INPUT; c2.number_format = "0.0000"; c2.border = BORDER_CELL
        c3 = ws.cell(row=r, column=3, value=m1); c3.fill = FILL_INPUT; c3.font = FONT_INPUT; c3.number_format = "0.0000"; c3.border = BORDER_CELL
        c4 = ws.cell(row=r, column=4, value=f"=C{r}-B{r}"); c4.fill = FILL_FORMULA; c4.number_format = "0.0000"; c4.border = BORDER_CELL
        c5 = ws.cell(row=r, column=5, value=f"=(D{r}*1000)/$B${r_vl}"); c5.fill = FILL_FORMULA; c5.font = FONT_FORMULA; c5.number_format = "0.0000"; c5.border = BORDER_CELL
        c6 = ws.cell(row=r, column=6, value="W_net * 1000 / V_L"); c6.font = FONT_NOTE; c6.border = BORDER_CELL
        r += 1
    r += 1
    r = add_section(ws, r, "Statistiche sulle Concentrazioni Convertite")
    r_m = r; r = add_kv_row(ws, r, "Media SST", f"=AVERAGE(E{s20_s}:E{s20_e})", "mg/L", "MEDIA delle 4 concentrazioni", False, "0.0000")
    r_sd = r; r = add_kv_row(ws, r, "Deviazione Standard SST", f"=STDEV(E{s20_s}:E{s20_e})", "mg/L", "DEV.ST", False, "0.0000")
    r_cv = r; r = add_kv_row(ws, r, "CV% SST", f"=(B{r_sd}/B{r_m})*100", "%", "(s / Media) * 100", False, "0.0000")
    r += 1
    _, vref, _, _ = add_check_table(ws, r, [
        ("Concentrazione Replica 1 (mg/L)", f"=E{s20_s}", 50.0, "abs", 0.001, "0.0000"),
        ("Concentrazione Replica 2 (mg/L)", f"=E{s20_s+1}", 52.0, "abs", 0.001, "0.0000"),
        ("Concentrazione Replica 3 (mg/L)", f"=E{s20_s+2}", 49.0, "abs", 0.001, "0.0000"),
        ("Concentrazione Replica 4 (mg/L)", f"=E{s20_s+3}", 51.0, "abs", 0.001, "0.0000"),
        ("Media SST (mg/L)", f"=B{r_m}", 50.5, "abs", 0.001, "0.0000"),
        ("Deviazione Standard SST (mg/L)", f"=B{r_sd}", 1.2910, "abs", 0.001, "0.0000"),
        ("CV% SST", f"=B{r_cv}", 2.5564, "abs", 0.001, "0.0000"),
    ])
    register(20, "internal_sst_raw_weights", "Verifica Interna: Conversione Pesi Grezzi SST", "Verifica interna", "20_SST_PesiGrezzi", vref, "Media SST (mg/L)", f"B{r_m}", f"C{r+6}", "0.00")

    # =========================================================================
    # 00_Riepilogo (Master Sheet collegato con formule vive alle 20 schede!)
    # =========================================================================
    ws_summary.views.sheetView[0].showGridLines = True
    ws_summary.page_setup.orientation = ws_summary.ORIENTATION_LANDSCAPE
    ws_summary.page_setup.paperSize = ws_summary.PAPERSIZE_A4
    ws_summary.sheet_properties.pageSetUpPr.fitToPage = True
    ws_summary.page_setup.fitToWidth = 1
    ws_summary.page_setup.fitToHeight = 0

    ws_summary.merge_cells("A1:I1")
    ws_summary["A1"] = "Quaderno di Verifica Indipendente (Doppio Calcolo Excel) — MethodPrestations v1.3.0"
    ws_summary["A1"].font = FONT_TITLE
    ws_summary["A1"].fill = FILL_TITLE
    ws_summary["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_summary.row_dimensions[1].height = 30

    ws_summary.merge_cells("A2:I2")
    ws_summary["A2"] = (
        "Evidenza documentale ISO/IEC 17025: tutte le 20 schede (9 da norme/guide ufficiali + 11 verifiche interne) "
        "ricalcolano i risultati in modo indipendente tramite formule Excel native."
    )
    ws_summary["A2"].font = FONT_SUBTITLE
    ws_summary["A2"].fill = FILL_TITLE
    ws_summary["A2"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_summary.row_dimensions[2].height = 22

    ws_summary.merge_cells("A4:F4")
    ws_summary["A4"] = "ESITO COMPLESSIVO QUADERNO EXCEL (COLLEGATO CON FORMULE VIVE A TUTTE LE 20 SCHEDE):"
    ws_summary["A4"].font = FONT_LABEL
    ws_summary["A4"].fill = FILL_SECTION
    ws_summary["A4"].alignment = Alignment(horizontal="right", vertical="center")
    for col in range(1, 7):
        ws_summary.cell(row=4, column=col).border = BORDER_CELL
        ws_summary.cell(row=4, column=col).fill = FILL_SECTION

    ws_summary.merge_cells("G4:I4")
    c_master = ws_summary["G4"]
    c_master.value = '=IF(COUNTIF(I7:I26,"CONFORME")=20,"TUTTI CONFORMI (20/20)","VERIFICARE")'
    c_master.font = FONT_OK
    c_master.fill = FILL_OK
    c_master.alignment = ALIGN_CENTER
    for col in range(7, 10):
        ws_summary.cell(row=4, column=col).border = BORDER_CELL
        ws_summary.cell(row=4, column=col).fill = FILL_OK
    ws_summary.row_dimensions[4].height = 26

    add_table_header(ws_summary, 6, [
        "#", "ID Test", "Test di Validazione", "Origine",
        "Scheda Excel", "Parametro Chiave", "Calcolato Excel", "Atteso", "Esito Scheda"
    ])

    row = 7
    for rec in summary_records:
        sh = rec["sheet"]
        vals = [
            rec["num"],
            rec["test_id"],
            rec["name"],
            rec["origin"],
            sh,
            rec["key_label"],
            f"='{sh}'!{rec['key_calc_ref']}",
            f"='{sh}'!{rec['key_exp_ref']}",
            f"='{sh}'!{rec['verdict_ref']}",
        ]
        zebra = (row % 2 == 0)
        for col_idx, val in enumerate(vals, start=1):
            cell = ws_summary.cell(row=row, column=col_idx, value=val)
            cell.border = BORDER_CELL
            if col_idx == 9:
                cell.font = FONT_OK
                cell.fill = FILL_OK
                cell.alignment = ALIGN_CENTER
            elif col_idx in (7, 8):
                cell.font = FONT_FORMULA if col_idx == 7 else FONT_TEXT
                if zebra:
                    cell.fill = FILL_ZEBRA
                cell.alignment = ALIGN_RIGHT
                cell.number_format = rec["key_fmt"]
            elif col_idx == 5:
                cell.font = Font(name="Calibri", size=10, bold=True, color="1D4ED8", underline="single")
                cell.hyperlink = f"#'{sh}'!A1"
                if zebra:
                    cell.fill = FILL_ZEBRA
                cell.alignment = ALIGN_LEFT
            elif col_idx in (1, 4):
                cell.font = FONT_TEXT
                if zebra:
                    cell.fill = FILL_ZEBRA
                cell.alignment = ALIGN_CENTER
            else:
                cell.font = FONT_TEXT
                if zebra:
                    cell.fill = FILL_ZEBRA
                cell.alignment = ALIGN_LEFT
        ws_summary.row_dimensions[row].height = 21
        row += 1

    ws_summary.freeze_panes = "A7"
    summary_widths = [6, 36, 42, 16, 24, 18, 16, 14, 15]
    for idx, w in enumerate(summary_widths, start=1):
        ws_summary.column_dimensions[get_column_letter(idx)].width = w

    wb.save(OUTPUT_XLSX)
    print(f"Generato correttamente: {OUTPUT_XLSX} ({len(wb.sheetnames)} schede)")


if __name__ == "__main__":
    build_workbook()
