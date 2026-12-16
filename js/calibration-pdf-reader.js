// =================================================================================
// LETTORE CERTIFICATI PDF OFFLINE PER L'ATLANTE DEI DATI DI TARATURA (Tappa 2)
// Estrae testo 100% in locale tramite PDF.js (funziona anche offline via file://)
// e riconosce i principali campi dei certificati di taratura e CoA/CRM.
// =================================================================================

const PDF_ITALIAN_MONTHS = {
    gennaio: 1, gen: 1,
    febbraio: 2, feb: 2,
    marzo: 3, mar: 3,
    aprile: 4, apr: 4,
    maggio: 5, mag: 5,
    giugno: 6, giu: 6,
    luglio: 7, lug: 7,
    agosto: 8, ago: 8,
    settembre: 9, set: 9, sett: 9,
    ottobre: 10, ott: 10,
    novembre: 11, nov: 11,
    dicembre: 12, dic: 12,
    january: 1, jan: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6, jun: 6,
    july: 7, jul: 7,
    august: 8, aug: 8,
    september: 9, sep: 9, sept: 9,
    october: 10, oct: 10,
    november: 11,
    december: 12, dec: 12
};

function cleanPdfNumericValue(val) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    if (val === 0) return 0;
    return Number(val.toPrecision(8));
}

function parseLocaleFloat(raw) {
    if (raw === null || raw === undefined) return null;
    let s = String(raw).trim();
    if (!s) return null;

    // Normalizza segni meno Unicode e spazi interni
    s = s.replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ').trim();

    // Supporta notazione scientifica testuale: "7,13 x 10^-6", "7.13 × 10-6", "7,13·10⁻⁶"
    const superscriptMap = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => m.split('').map(ch => superscriptMap[ch] || ch).join(''));

    const sciMatch = s.match(/^([+-]?\d+(?:[.,]\d+)?)\s*(?:[x×·*]\s*10\s*\^?\s*([+-]?\d+))$/i);
    if (sciMatch) {
        const mantissa = parseFloat(sciMatch[1].replace(',', '.'));
        const exp = parseInt(sciMatch[2], 10);
        if (!isNaN(mantissa) && !isNaN(exp)) {
            return cleanPdfNumericValue(mantissa * Math.pow(10, exp));
        }
    }

    // Rimuove spazi attorno ai segni
    s = s.replace(/\s+/g, '');

    // Gestisce separatori migliaia vs decimali
    const hasComma = s.includes(',');
    const hasDot = s.includes('.');
    if (hasComma && hasDot) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            // Formato europeo: 1.234,56
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            // Formato anglosassone: 1,234.56
            s = s.replace(/,/g, '');
        }
    } else if (hasComma) {
        // Se la virgola è seguita da esattamente 3 cifre e la parte intera è >=1 cifra senza altra virgola?
        // Nei certificati italiani la virgola è quasi sempre decimale (es. 0,270 o 1,000 mL).
        s = s.replace(',', '.');
    }

    const num = parseFloat(s);
    return Number.isFinite(num) ? cleanPdfNumericValue(num) : null;
}

function buildIsoDateIfValid(year, month, day) {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return '';
    if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function lastDayOfMonth(year, month) {
    return new Date(year, month, 0).getDate();
}

function parseFlexibleDate(textSnippet, preferEndOfMonth = false) {
    if (!textSnippet || typeof textSnippet !== 'string') return '';
    const s = textSnippet.replace(/\u00a0/g, ' ').trim();

    // 1. ISO: YYYY-MM-DD o YYYY/MM/DD
    let m = s.match(/\b((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m) {
        const iso = buildIsoDateIfValid(m[1], m[2], m[3]);
        if (iso) return iso;
    }

    // 2. Europeo: DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY
    m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/);
    if (m) {
        const p1 = parseInt(m[1], 10);
        const p2 = parseInt(m[2], 10);
        const yr = parseInt(m[3], 10);
        // Se p2 > 12 è formato americano MM/DD/YYYY
        if (p2 > 12 && p1 <= 12) {
            const isoUs = buildIsoDateIfValid(yr, p1, p2);
            if (isoUs) return isoUs;
        }
        const isoEu = buildIsoDateIfValid(yr, p2, p1);
        if (isoEu) return isoEu;
    }

    // 3. Testuale Europeo: "15 marzo 2026", "15-Mar-2026"
    m = s.match(/\b(\d{1,2})[\s.-]+([A-Za-zàèéìòù]+)[\s.,-]+((?:19|20)\d{2})\b/i);
    if (m) {
        const monthNum = PDF_ITALIAN_MONTHS[m[2].toLowerCase()];
        if (monthNum) {
            const iso = buildIsoDateIfValid(m[3], monthNum, m[1]);
            if (iso) return iso;
        }
    }

    // 4. Testuale Inglese: "March 15, 2026" o "Mar 15 2026"
    m = s.match(/\b([A-Za-z]+)[\s.-]+(\d{1,2})(?:st|nd|rd|th)?[\s,.-]+((?:19|20)\d{2})\b/i);
    if (m) {
        const monthNum = PDF_ITALIAN_MONTHS[m[1].toLowerCase()];
        if (monthNum) {
            const iso = buildIsoDateIfValid(m[3], monthNum, m[2]);
            if (iso) return iso;
        }
    }

    // 5. Mese/Anno (frequente nelle scadenze CRM): "03/2028", "2028-03", "Marzo 2028"
    if (preferEndOfMonth) {
        m = s.match(/\b(\d{1,2})[-/.]((?:19|20)\d{2})\b/);
        if (m) {
            const mo = parseInt(m[1], 10);
            const yr = parseInt(m[2], 10);
            if (mo >= 1 && mo <= 12) {
                return buildIsoDateIfValid(yr, mo, lastDayOfMonth(yr, mo));
            }
        }
        m = s.match(/\b((?:19|20)\d{2})[-/.](\d{1,2})\b/);
        if (m) {
            const yr = parseInt(m[1], 10);
            const mo = parseInt(m[2], 10);
            if (mo >= 1 && mo <= 12) {
                return buildIsoDateIfValid(yr, mo, lastDayOfMonth(yr, mo));
            }
        }
        m = s.match(/\b([A-Za-zàèéìòù]+)[\s.-]+((?:19|20)\d{2})\b/i);
        if (m) {
            const mo = PDF_ITALIAN_MONTHS[m[1].toLowerCase()];
            const yr = parseInt(m[2], 10);
            if (mo) {
                return buildIsoDateIfValid(yr, mo, lastDayOfMonth(yr, mo));
            }
        }
    }

    return '';
}

function reconstructLinesFromPdfItems(items) {
    if (!Array.isArray(items) || items.length === 0) return [];

    // Raggruppa gli elementi testuali per riga usando la coordinata Y (transform[5])
    const positioned = [];
    for (const item of items) {
        const str = typeof item.str === 'string' ? item.str : '';
        if (!str.trim() && !item.hasEOL) continue;
        const tx = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
        const x = Number(tx[4]) || 0;
        const y = Number(tx[5]) || 0;
        const width = Number(item.width) || 0;
        const height = Math.abs(Number(tx[3])) || Math.abs(Number(tx[0])) || 10;
        positioned.push({ str, x, y, width, height, hasEOL: Boolean(item.hasEOL) });
    }

    if (positioned.length === 0) return [];

    // Ordina dall'alto verso il basso (y decrescente), poi da sinistra a destra (x crescente)
    positioned.sort((a, b) => {
        if (Math.abs(b.y - a.y) > 3.2) return b.y - a.y;
        return a.x - b.x;
    });

    const rows = [];
    for (const item of positioned) {
        if (!item.str.trim()) continue;
        const lastRow = rows[rows.length - 1];
        if (lastRow && Math.abs(lastRow.y - item.y) <= Math.max(3.2, item.height * 0.45)) {
            lastRow.items.push(item);
        } else {
            rows.push({ y: item.y, items: [item] });
        }
    }

    return rows.map(row => {
        row.items.sort((a, b) => a.x - b.x);
        let line = '';
        let prevEnd = null;
        for (const it of row.items) {
            const textPart = it.str.replace(/\s+/g, ' ').trim();
            if (!textPart) continue;
            if (prevEnd !== null) {
                const gap = it.x - prevEnd;
                if (gap > 14) {
                    line += '  ';
                } else if (gap > 1.5 || (!line.endsWith(' ') && !textPart.startsWith(' '))) {
                    line += ' ';
                }
            }
            line += textPart;
            prevEnd = it.x + (it.width > 0 ? it.width : textPart.length * 4.5);
        }
        return line.trim();
    }).filter(Boolean);
}

async function extractTextFromPdfArrayBuffer(arrayBuffer) {
    if (typeof window.pdfjsLib === 'undefined') {
        throw new Error('La libreria locale PDF.js (lib/pdf.min.js) non è stata caricata.');
    }

    // Quando lib/pdf.worker.min.js è caricato via <script>, globalThis.pdfjsWorker è già disponibile:
    // PDF.js usa automaticamente il worker locale in-thread senza richieste esterne né errori CORS su file://.
    const loadingTask = window.pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
        disableFontFace: true,
        isEvalSupported: false,
        useSystemFonts: false,
        verbosity: 0
    });

    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages || 0;
    const allLines = [];
    const pageBlocks = [];

    for (let p = 1; p <= pageCount; p++) {
        const page = await pdf.getPage(p);
        const textContent = await page.getTextContent({ normalizeWhitespace: false });
        const pageLines = reconstructLinesFromPdfItems(textContent.items || []);
        if (pageLines.length > 0) {
            allLines.push(...pageLines);
            pageBlocks.push(`--- Pagina ${p} ---\n${pageLines.join('\n')}`);
        } else {
            pageBlocks.push(`--- Pagina ${p} ---\n(Nessun testo selezionabile trovato in questa pagina)`);
        }
    }

    try {
        await pdf.destroy();
    } catch (e) {
        // Ignora eventuali errori di cleanup
    }

    const rawText = pageBlocks.join('\n\n');
    const plainContent = allLines.join('\n');
    const alphaNumCount = (plainContent.match(/[A-Za-z0-9àèéìòùÀÈÉÌÒÙ]/g) || []).length;
    const isLikelyScanned = alphaNumCount < 30;

    return {
        pageCount,
        rawText,
        plainText: plainContent,
        lines: allLines,
        alphaNumCount,
        isLikelyScanned
    };
}

async function extractTextFromPdfFile(file) {
    if (!file) throw new Error('Nessun file PDF selezionato.');
    const arrayBuffer = await file.arrayBuffer();
    const extracted = await extractTextFromPdfArrayBuffer(arrayBuffer);
    return {
        ...extracted,
        fileName: file.name || 'certificato.pdf',
        fileSize: file.size || 0
    };
}

// =================================================================================
// RICONOSCIMENTO CATEGORIA E CAMPI CERTIFICATI (IT / EN)
// =================================================================================

function detectCertificateCategory(text, fileName = '') {
    const combined = `${fileName}\n${text || ''}`;
    const scores = {
        crm: 0,
        pipette: 0,
        balance: 0,
        glassware: 0,
        instrument: 0
    };

    const rules = [
        // CRM / Materiali di riferimento / CoA
        { cat: 'crm', weight: 5, re: /\b(?:certificate\s+of\s+analysis|certificato\s+di\s+analisi|certified\s+reference\s+material|materiale\s+di\s+riferimento|ISO\s*(?:17034|Guide\s*34)|\bCRM\b|\bCoA\b)\b/i },
        { cat: 'crm', weight: 4, re: /\b(?:certified\s+(?:value|concentration)|valore\s+certificato|concentrazione\s+certificata)\b/i },
        { cat: 'crm', weight: 2, re: /\b(?:lot(?:to)?|batch)\s*(?:no\.?|n\.|#|:)/i },
        { cat: 'crm', weight: 2, re: /\b(?:mg\/L|µg\/L|ug\/L|µg\/mL|ug\/mL|mg\/kg|HNO3|HCl|matrice|matrix|solvente|solvent)\b/i },
        { cat: 'crm', weight: 2, re: /\b(?:CPAchem|Sigma-Aldrich|Supelco|Merck|LGC|Ultra\s*Scientific|Inorganic\s*Ventures|VHG|NIST\s*SRM)\b/i },

        // Pipette / Micropipette
        { cat: 'pipette', weight: 6, re: /\b(?:ISO\s*8655|micropipett[ae]|pipett[ae]\s+a\s+pistone|piston\s+pipette|pipette\s+calibration|taratura\s+pipett[ae])\b/i },
        { cat: 'pipette', weight: 4, re: /\b(?:pipetta|micropipetta|pipette|dispensatore|dispenser|multicanale)\b/i },
        { cat: 'pipette', weight: 3, re: /\b(?:Eppendorf|Gilson|Brand\s*Transferpette|Sartorius\s*Tacta|Rainin|Finnpipette|Socorex)\b/i },
        { cat: 'pipette', weight: 2, re: /\b(?:volume\s+erogato|volume\s+nominale.*?(?:µL|uL)|U[_\s]?rel|errore\s+sistematico.*?(?:µL|uL|%))\b/i },

        // Bilance analitiche / tecniche
        { cat: 'balance', weight: 6, re: /\b(?:EURAMET\s*cg-?18|cg-?18|OIML\s*R\s*76|bilancia\s+(?:analitica|tecnica|di\s+precisione)|weighing\s+instrument|analytical\s+balance)\b/i },
        { cat: 'balance', weight: 4, re: /\b(?:bilancia|balance|pesata\s+minima|minimum\s+weight|portata\s+massima|eccentricit[àa]|U_?gl\s*\()\b/i },
        { cat: 'balance', weight: 2, re: /\b(?:Mettler(?:\s*Toledo)?|Sartorius\s*(?:Cubis|Secura|Quintix|Entris)|Radwag|Kern|Ohaus|Gibertini|Scaltec)\b/i },
        { cat: 'balance', weight: 2, re: /\b(?:ripetibilit[àa]\s+(?:di|della)\s+pesata|linearit[àa]|carico\s+di\s+prova|divisione\s+di\s+scala)\b/i },

        // Vetreria volumetrica
        { cat: 'glassware', weight: 6, re: /\b(?:matraccio|volumetric\s+flask|cilindro\s+graduato|buretta|pipetta\s+tarata|ISO\s*(?:1042|648|385|4788)|DIN\s*12664)\b/i },
        { cat: 'glassware', weight: 3, re: /\b(?:vetreria|classe\s*A|class\s*A|tolleranza\s+volumetrica|tarato\s+a\s+20\s*°C|Ex\s*20\s*°C|In\s*20\s*°C)\b/i },
        { cat: 'glassware', weight: 2, re: /\b(?:Duran|Hirschmann|Brand\s*BLAUBRAND|Blaubrand|Vitlab|Simax)\b/i },

        // Altri strumenti (termometri, igrometri, pHmetri, cronometri, stufe, ecc.)
        { cat: 'instrument', weight: 5, re: /\b(?:termometro|termoigrometro|igrometro|thermometer|hygrometer|pH-?metro|pH\s*meter|conduttimetro|conductivity\s*meter|cronometro|stopwatch|stufa|incubatore|frigorifero|data\s*logger|datalogger|manometro|barometro|Pt100|termocoppia)\b/i },
        { cat: 'instrument', weight: 2, re: /\b(?:campo\s+di\s+misura|temperatura|umidit[àa]\s+relativa|%UR|%RH|°C|hPa|mbar|µS\/cm)\b/i }
    ];

    for (const rule of rules) {
        if (rule.re.test(combined)) {
            scores[rule.cat] += rule.weight;
        }
    }

    // Disambiguazione: "pipetta tarata" / "matraccio" vince su "pipette" se ISO 1042/648/Classe A
    if (/\b(?:matraccio|volumetric\s+flask|ISO\s*1042|ISO\s*648|classe\s*A|class\s*A)\b/i.test(combined) && !/\bISO\s*8655\b/i.test(combined)) {
        scores.glassware += 3;
    }

    let bestCat = 'instrument';
    let bestScore = -1;
    for (const [cat, score] of Object.entries(scores)) {
        if (score > bestScore) {
            bestScore = score;
            bestCat = cat;
        }
    }

    if (bestScore <= 0) {
        bestCat = 'instrument';
    }

    // Rileva sottotipo strumento se categoria === 'instrument'
    let instrumentType = '';
    const instMap = [
        [/\btermoigrometr|thermo-?hygrometer/i, 'Termoigrometro'],
        [/\btermometr|thermometer|Pt100|sonda\s+di\s+temperatura|termocoppia/i, 'Termometro'],
        [/\bigrometr|hygrometer/i, 'Igrometro'],
        [/\bpH-?metr|pH\s*meter/i, 'pHmetro'],
        [/\bconduttimetr|conductivity\s*meter/i, 'Conduttimetro'],
        [/\bcronometr|stopwatch|timer/i, 'Cronometro'],
        [/\bstufa|oven|forno/i, 'Stufa / Forno'],
        [/\bincubatore|incubator/i, 'Incubatore'],
        [/\bfrigorifero|congelatore|freezer|fridge/i, 'Frigorifero / Congelatore'],
        [/\bdata\s*logger|datalogger/i, 'Data Logger'],
        [/\bmanometr|barometr|pressure\s*gauge/i, 'Manometro / Barometro'],
        [/\bspettrofotometr|spectrophotometer/i, 'Spettrofotometro']
    ];
    for (const [re, label] of instMap) {
        if (re.test(combined)) {
            instrumentType = label;
            break;
        }
    }

    return {
        category: bestCat,
        confidence: bestScore >= 6 ? 'alta' : (bestScore >= 3 ? 'media' : 'bassa'),
        scores,
        instrumentType
    };
}

function extractLabeledValue(lines, regexList, maxLen = 120) {
    for (const re of regexList) {
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const m = line.match(re);
            if (m && m[1]) {
                let val = m[1].trim();
                // Tronca se incontra un'altra etichetta evidente sulla stessa riga (separata da doppio spazio)
                val = val.split(/\s{2,}(?:Data|Date|Lotto|Lot|Matricola|Serial|Scadenza|Expiry|Modello|Model|Costruttore|Manufacturer|Codice|Code|Ente|Issuer)\b/i)[0].trim();
                val = val.replace(/^[:;–—\s]+|^-\s+|[:;\s]+$/g, '').trim();
                if (val && val.length <= maxLen) return val;
            }
        }
    }
    return '';
}

function extractDatesFromLines(lines) {
    let issueDate = '';
    let expiryDate = '';

    const issueKeywords = /(?:data\s*(?:di\s*)?(?:emissione|taratura|rilascio|certificato|prova|verifica)|emesso\s*il|rilasciato\s*il|date\s+of\s+(?:issue|calibration)|issue\s*date|calibration\s*date|certified\s*date|test\s*date)/i;
    const expiryKeywords = /(?:data\s*(?:di\s*)?(?:scadenza|prossima\s*taratura)|scadenza|valido\s*(?:fino\s*a(?:l)?|entro)|validit[àa]|prossima\s*(?:taratura|verifica)|expir(?:y|ation)\s*date|valid\s*until|recalibration\s*(?:due|date)|next\s*calibration|use\s*by|best\s*before)/i;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const nextLine = lines[i + 1] || '';

        if (!issueDate && issueKeywords.test(line)) {
            const idx = line.search(issueKeywords);
            const after = line.slice(idx);
            const candidate = parseFlexibleDate(after, false) || parseFlexibleDate(nextLine, false);
            if (candidate) issueDate = candidate;
        }

        if (!expiryDate && expiryKeywords.test(line)) {
            const idx = line.search(expiryKeywords);
            const after = line.slice(idx);
            // Evita di catturare la data di emissione se entrambe sono sulla stessa riga
            const mExp = after.match(expiryKeywords);
            const afterLabel = mExp ? after.slice(mExp[0].length) : after;
            const candidate = parseFlexibleDate(afterLabel, true) || parseFlexibleDate(nextLine, true);
            if (candidate) expiryDate = candidate;
        }
    }

    // Fallback: se è presente una riga con entrambe le date (es. "Emissione: 10/01/2026  Scadenza: 10/01/2027")
    // già gestito sopra perché slice parte dalla keyword specifica.
    // Fallback generico se nessuna data di emissione è stata trovata: cerca la prima data completa del documento
    if (!issueDate) {
        const allDates = [];
        for (const line of lines) {
            const found = parseFlexibleDate(line, false);
            if (found && found !== expiryDate) {
                allDates.push(found);
            }
        }
        if (allDates.length > 0) {
            allDates.sort();
            issueDate = allDates[0];
        }
    }

    return { issueDate, expiryDate };
}

function extractCommonCertificateMetadata(text, lines, fileName = '') {
    const { issueDate, expiryDate } = extractDatesFromLines(lines);

    let certificateNumber = extractLabeledValue(lines, [
        /(?:certificato\s*(?:di\s*(?:taratura|analisi)\s*)?(?:n\.?|n°|no\.?|numero|#)|rapporto\s*(?:di\s*(?:taratura|prova)\s*)?(?:n\.?|n°|no\.?|numero)|certificate\s*(?:no\.?|number|#)|calibration\s*report\s*(?:no\.?|#)|report\s*(?:no\.?|#)|doc\.?\s*(?:no\.?|n\.?))\s*[:\-–]?\s*([A-Za-z0-9/_.-]{3,60})/i,
        /\b((?:LAT|SIT|ACCREDIA|CERT|COA|CAL)[\s/_-]*\d{2,6}[\s/_-]*[A-Za-z0-9/_-]{0,30})\b/
    ], 60);

    // Pulisce eventuale parola finale non pertinente
    certificateNumber = certificateNumber.replace(/\s+(?:del|dated|page|pag\.?)$/i, '').trim();

    let issuer = extractLabeledValue(lines, [
        /(?:ente\s*emittente|laboratorio\s*di\s*taratura|centro\s*(?:di\s*taratura|LAT)|emesso\s*da|issued\s*by|calibration\s*laboratory|accreditation\s*body|produttore\s*certificato)\s*[:\-–]\s*(.+)/i
    ], 100);

    if (!issuer) {
        const issuerBrandMatch = text.match(/\b(Centro\s+LAT\s*\d+[^\n,]{0,40}|ACCREDIA[^\n,]{0,30}|Trescal[^\n,]{0,30}|CPAchem[^\n,]{0,30}|Merck\s*(?:KGaA|Life\s*Science)?|Sigma-Aldrich|Supelco|LGC\s*Standards?|Mettler[\s-]Toledo|Sartorius|Eppendorf|Gilson|Brand\s*GmbH|Radwag|Trescal\s*Italia|Simco|SIT\s*\d+)\b/i);
        if (issuerBrandMatch) {
            issuer = issuerBrandMatch[1].trim();
        }
    }

    let code = extractLabeledValue(lines, [
        /(?:codice\s*interno|id\s*interno|identificativo(?:\s*interno)?|codice\s*strumento|id\s*(?:strumento|pipetta|bilancia)|asset\s*id|tag\s*id|codice\s*prodotto|cod\.?\s*art\.?|product\s*(?:code|no\.?)|catalog(?:ue)?\s*(?:no\.?|#)|cat\.?\s*no\.?|part\s*no\.?)\s*[:\-–]\s*([A-Za-z0-9/_.\- ]{2,45})/i
    ], 45);

    let serialOrLot = extractLabeledValue(lines, [
        /(?:n\.?\s*(?:di\s*)?serie|matricola|serial\s*(?:no\.?|number|#)|s\/n|lotto(?:\s*n\.?)?|lot\s*(?:no\.?|number|#)?|batch\s*(?:no\.?|#)?)\s*[:\-–]\s*([A-Za-z0-9/_.\-]{2,45})/i
    ], 45);

    let manufacturer = extractLabeledValue(lines, [
        /(?:costruttore|produttore|marca|fabbricante|manufacturer|brand|make)\s*[:\-–]\s*([^\n|;]{2,60})/i
    ], 60);

    if (!manufacturer) {
        const brandRe = /\b(Mettler[\s-]Toledo|Sartorius|Eppendorf|Gilson|Brand|Radwag|Kern|Ohaus|Gibertini|CPAchem|Merck|Sigma-Aldrich|Supelco|LGC|Hanna\s*Instruments|Testo|Fluke|VWR|Thermo\s*Scientific|Duran|Hirschmann)\b/i;
        const bm = text.match(brandRe);
        if (bm) manufacturer = bm[1].trim();
    }

    let model = extractLabeledValue(lines, [
        /(?:modello|model|tipo\s*\/\s*modello|type\s*\/\s*model)\s*[:\-–]\s*([^\n|;]{2,60})/i
    ], 60);

    let name = extractLabeledValue(lines, [
        /(?:oggetto\s*(?:della\s*taratura)?|descrizione(?:\s*strumento|\s*prodotto)?|strumento|denominazione|product\s*name|material\s*name|analyte|instrument\s*description|item\s*calibrated|description)\s*[:\-–]\s*([^\n]{3,110})/i
    ], 110);

    // Se manca il codice, usa la matricola/lotto oppure un codice pulito dal nome del file
    if (!code && serialOrLot) {
        code = serialOrLot;
    }
    if (!code && fileName) {
        code = fileName.replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
    }
    if (!name) {
        const fallbackParts = [manufacturer, model].filter(Boolean).join(' ');
        if (fallbackParts) {
            name = fallbackParts;
        } else if (fileName) {
            name = fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
        }
    }

    // Note automatiche di accreditamento se presenti nel documento
    const noteBadges = [];
    if (/\bACCREDIA\b/i.test(text)) noteBadges.push('Accreditato ACCREDIA');
    if (/\bISO(?:\/IEC)?\s*17025\b/i.test(text)) noteBadges.push('ISO/IEC 17025');
    if (/\bISO\s*17034\b/i.test(text)) noteBadges.push('ISO 17034');
    if (/\bEURAMET\s*cg-?18\b/i.test(text)) noteBadges.push('EURAMET cg-18');
    if (/\bISO\s*8655\b/i.test(text)) noteBadges.push('ISO 8655');

    return {
        certificateNumber,
        issuer,
        issueDate,
        expiryDate,
        code,
        name,
        manufacturer,
        model,
        serialOrLot,
        notes: noteBadges.length > 0 ? `Estratto da PDF (${noteBadges.join(', ')})` : ''
    };
}

function normalizeCrmUnit(rawUnit) {
    if (!rawUnit) return 'mg/L';
    const u = rawUnit.trim().replace(/\s+/g, '');
    if (/^mg\/l$/i.test(u) || /^ppm$/i.test(u)) return 'mg/L';
    if (/^(?:µ|μ|u)g\/l$/i.test(u) || /^ppb$/i.test(u)) return 'µg/L';
    if (/^g\/l$/i.test(u)) return 'g/L';
    if (/^%$/i.test(u) || /^%(?:w\/w|v\/v|m\/m|w\/v)?$/i.test(u)) return '%';
    if (/^mg\/kg$/i.test(u)) return 'mg/kg';
    if (/^(?:µ|μ|u)g\/ml$/i.test(u)) return 'µg/mL';
    return 'Altro';
}

function extractCrmMetrology(text, lines) {
    let nominalValue = null;
    let uncertainty = null;
    let unit = 'mg/L';
    let k = 2;
    let matrix = '';

    // 1. Forma compatta: "1000 ± 5 mg/L" o "1000,0 +/- 4,8 µg/mL"
    const unitGroup = '(mg\\/L|µg\\/L|μg\\/L|ug\\/L|g\\/L|mg\\/kg|µg\\/mL|μg\\/mL|ug\\/mL|%|ppm|ppb)';
    const pairRe = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:±|\\+\\/-|\\+-)\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitGroup}`, 'i');

    // Dai priorità alle righe che contengono parole chiave CRM
    const priorityLines = lines.filter(l => /(?:certificat|concentraz|valore|value|conc\.?|titolo|purity|purezza|assay|standard)/i.test(l));
    const searchOrder = [...priorityLines, ...lines];

    for (const line of searchOrder) {
        const m = line.match(pairRe);
        if (m) {
            nominalValue = parseLocaleFloat(m[1]);
            uncertainty = parseLocaleFloat(m[2]);
            unit = normalizeCrmUnit(m[3]);
            break;
        }
    }

    // 2. Forma con unità ripetuta: "1000 mg/L ± 5 mg/L"
    if (nominalValue === null) {
        const pairRepRe = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unitGroup}\\s*(?:±|\\+\\/-|\\+-)\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitGroup}?`, 'i');
        for (const line of searchOrder) {
            const m = line.match(pairRepRe);
            if (m) {
                nominalValue = parseLocaleFloat(m[1]);
                unit = normalizeCrmUnit(m[2]);
                uncertainty = parseLocaleFloat(m[3]);
                break;
            }
        }
    }

    // 3. Forma su righe separate ("Valore certificato: 1000 mg/L" + "Incertezza: ± 5 mg/L")
    if (nominalValue === null) {
        const valRe = new RegExp(`(?:valore\\s*certificato|concentrazione\\s*certificata|certified\\s*(?:value|concentration)|valore\\s*nominale|nominal\\s*(?:value|concentration))\\s*[:\\-–]?\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitGroup}?`, 'i');
        for (const line of lines) {
            const m = line.match(valRe);
            if (m) {
                nominalValue = parseLocaleFloat(m[1]);
                if (m[2]) unit = normalizeCrmUnit(m[2]);
                break;
            }
        }
    }

    if (uncertainty === null) {
        const uncRe = new RegExp(`(?:incertezza(?:\\s*estesa)?|expanded\\s*uncertainty|uncertainty)\\s*[:\\-–]?\\s*(?:±|\\+\\/-)?\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitGroup}?`, 'i');
        for (const line of lines) {
            const m = line.match(uncRe);
            if (m) {
                const rawUnc = parseLocaleFloat(m[1]);
                // Se incertezza è in % mentre il valore nominale è in concentrazione (es. mg/L), converti in valore assoluto
                if (rawUnc !== null && m[2] === '%' && unit !== '%' && nominalValue !== null) {
                    uncertainty = cleanPdfNumericValue((nominalValue * rawUnc) / 100);
                } else {
                    uncertainty = rawUnc;
                }
                break;
            }
        }
    }

    // 4. Fattore di copertura k
    const kMatch = text.match(/(?:fattore\s*di\s*copertura|coverage\s*factor)?\s*\bk\s*=\s*(\d+(?:[.,]\d+)?)/i);
    if (kMatch) {
        const parsedK = parseLocaleFloat(kMatch[1]);
        if (parsedK !== null && parsedK > 0 && parsedK <= 10) k = parsedK;
    }

    // 5. Matrice / Solvente
    matrix = extractLabeledValue(lines, [
        /(?:matrice|matrix|solvente|solvent|diluente|diluent|mezzo)\s*[:\-–]\s*([^\n|;]{2,80})/i
    ], 80);

    return { nominalValue, uncertainty, unit, k, matrix };
}

function extractPipetteMetrology(text, lines) {
    const pointsMap = new Map();

    const addPoint = (volMl, uRelPercent) => {
        if (volMl === null || uRelPercent === null) return;
        if (volMl <= 0 || volMl > 1000 || uRelPercent <= 0 || uRelPercent > 50) return;
        const cleanV = cleanPdfNumericValue(volMl);
        const cleanU = cleanPdfNumericValue(uRelPercent);
        const key = String(cleanV);
        if (!pointsMap.has(key)) {
            pointsMap.set(key, { volume: cleanV, U_rel_percent: cleanU });
        }
    };

    // Rileva se una riga di intestazione di tabella dichiara unità µL o mL
    let tableVolUnit = null;
    let tableHasRelPercent = false;

    for (const line of lines) {
        // 1. Riga esplicita con volume + unità + U rel %
        // Es: "100 µL   99,8 µL   ± 0,65 %" oppure "0,5 mL   U_rel = 0,40 %"
        const explicitPct = line.match(/(\d+(?:[.,]\d+)?)\s*(mL|ml|µL|μL|uL|ul)\b.*?(?:±|\+\/-|U[_\s]?(?:rel|est)?\s*=?)?\s*(\d+(?:[.,]\d+)?)\s*%/i);
        if (explicitPct && !/(?:umidit|humidity|confidenza|confidence|livello|level|95\s*%)/i.test(line.slice(line.indexOf(explicitPct[3]) - 20, line.indexOf(explicitPct[3]) + 10))) {
            const rawVol = parseLocaleFloat(explicitPct[1]);
            const volUnit = explicitPct[2].toLowerCase();
            const volMl = (volUnit === 'ml') ? rawVol : (rawVol !== null ? rawVol / 1000 : null);

            // Se ci sono più percentuali sulla riga (es. errore sistematico %, CV %, U rel %), l'incertezza estesa U% è in genere l'ultima percentuale prima di eventuali note (o quella dopo ± / U)
            const uExplicit = line.match(/(?:U[_\s]?(?:rel|est|exp)?|incertezza|uncertainty|±|\+\/-)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*%/i);
            let uPct = uExplicit ? parseLocaleFloat(uExplicit[1]) : null;
            if (uPct === null) {
                const allPcts = [...line.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)]
                    .map(x => parseLocaleFloat(x[1]))
                    .filter(v => v !== null && v > 0 && v < 30);
                if (allPcts.length > 0) {
                    uPct = allPcts[allPcts.length - 1];
                }
            }
            addPoint(volMl, uPct);
            continue;
        }

        // 2. Riga esplicita con volume + incertezza assoluta in µL o mL (es: "1000 µL   ± 4,5 µL")
        const explicitAbs = line.match(/(\d+(?:[.,]\d+)?)\s*(mL|ml|µL|μL|uL|ul)\b.*?(?:±|\+\/-|U\s*=)\s*(\d+(?:[.,]\d+)?)\s*(mL|ml|µL|μL|uL|ul)\b/i);
        if (explicitAbs) {
            const rawVol = parseLocaleFloat(explicitAbs[1]);
            const vUnit = explicitAbs[2].toLowerCase();
            const rawU = parseLocaleFloat(explicitAbs[3]);
            const uUnit = explicitAbs[4].toLowerCase();
            const volMl = (vUnit === 'ml') ? rawVol : (rawVol !== null ? rawVol / 1000 : null);
            const uMl = (uUnit === 'ml') ? rawU : (rawU !== null ? rawU / 1000 : null);
            if (volMl && uMl !== null) {
                addPoint(volMl, (uMl / volMl) * 100);
                continue;
            }
        }

        // 3. Intestazione tabella pipetta ("Volume nominale (µL) ... U rel (%)")
        if (/(?:volume\s*(?:nominale|provato|test|nominal)?)/i.test(line) && /(?:u[_\s]?rel|incertezza|uncertainty|%)/i.test(line)) {
            if (/(?:µL|μL|uL|ul)/i.test(line)) tableVolUnit = 'ul';
            else if (/\bmL\b/i.test(line)) tableVolUnit = 'ml';
            tableHasRelPercent = /%/.test(line);
            continue;
        }

        // 4. Righe numeriche sotto l'intestazione tabella
        if (tableVolUnit && tableHasRelPercent) {
            const nums = [...line.matchAll(/[+-]?\d+(?:[.,]\d+)?/g)].map(m => parseLocaleFloat(m[0])).filter(v => v !== null);
            if (nums.length >= 2 && nums.length <= 8 && !/[A-Za-z]{4,}/.test(line)) {
                const rawVol = nums[0];
                const lastNum = Math.abs(nums[nums.length - 1]);
                const volMl = tableVolUnit === 'ul' ? rawVol / 1000 : rawVol;
                // Esclude k=2 se l'ultima colonna fosse k=2
                const uCandidate = (lastNum === 2 && nums.length >= 3) ? Math.abs(nums[nums.length - 2]) : lastNum;
                if (volMl > 0 && uCandidate > 0 && uCandidate < 25) {
                    addPoint(volMl, uCandidate);
                }
            } else if (/^(?:note|osservazioni|risultati|conclusione|firma|pagina)/i.test(line)) {
                tableVolUnit = null;
            }
        }
    }

    const calibrationPoints = Array.from(pointsMap.values()).sort((a, b) => a.volume - b.volume);
    return { calibrationPoints };
}

function extractBalanceMetrology(text, lines) {
    let minWeight = null;
    let capacity = null;
    let alpha = null;
    let beta = null;

    const convertMassToGrams = (val, unit) => {
        if (val === null) return null;
        const u = (unit || 'g').toLowerCase();
        if (u === 'mg') return cleanPdfNumericValue(val / 1000);
        if (u === 'kg') return cleanPdfNumericValue(val * 1000);
        return cleanPdfNumericValue(val);
    };

    // 1. Formula EURAMET cg-18: Ugl(W) = 0.27 mg + 7.13e-6 * R (oppure 0,00027 g + 7,13×10^-6 R)
    const uglRe = /U(?:_?gl)?\s*\([^)]*\)\s*=\s*(\d+(?:[.,]\d+)?)\s*(mg|g)\s*\+\s*(\d+(?:[.,]\d+)?(?:\s*(?:e[+-]?\d+|[x×·*]\s*10\s*\^?\s*[+-]?\d+|[x×·*]\s*10[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+))?)\s*(?:[x×·*]\s*)?(?:R|W|m|L)?/i;
    const uglMatch = text.match(uglRe);
    if (uglMatch) {
        alpha = convertMassToGrams(parseLocaleFloat(uglMatch[1]), uglMatch[2]);
        beta = parseLocaleFloat(uglMatch[3]);
    }

    // 2. Coefficienti alpha e beta separati
    if (alpha === null) {
        const aMatch = text.match(/(?:alpha|α)(?:[_\s]?gl)?\s*[:=]\s*(\d+(?:[.,]\d+)?(?:\s*e[+-]?\d+)?)\s*(mg|g)?/i);
        if (aMatch) alpha = convertMassToGrams(parseLocaleFloat(aMatch[1]), aMatch[2] || 'g');
    }
    if (beta === null) {
        const bMatch = text.match(/(?:beta|β)(?:[_\s]?gl)?\s*[:=]\s*(\d+(?:[.,]\d+)?(?:\s*(?:e[+-]?\d+|[x×·*]\s*10\s*\^?\s*[+-]?\d+|[x×·*]\s*10[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+))?)/i);
        if (bMatch) beta = parseLocaleFloat(bMatch[1]);
    }

    // 3. Pesata minima (Min weight)
    const minRe = /(?:pesata\s*minima|minimum\s*(?:sample\s*)?weight|min\.?\s*weight|m[_\s]?min)\s*[:=\-–]?\s*(\d+(?:[.,]\d+)?)\s*(mg|g|kg)?/i;
    for (const line of lines) {
        const m = line.match(minRe);
        if (m) {
            minWeight = convertMassToGrams(parseLocaleFloat(m[1]), m[2] || 'g');
            break;
        }
    }

    // 4. Portata massima (Capacity / Max)
    const capRe = /(?:portata\s*(?:massima|max\.?)?|max(?:imum)?\s*capacity|capacit[àa]\s*massima|campo\s*di\s*pesata(?:\s*max)?|\bMax\b)\s*[:=\-–]?\s*(\d+(?:[.,]\d+)?)\s*(kg|g|mg)\b/i;
    for (const line of lines) {
        const m = line.match(capRe);
        if (m) {
            capacity = convertMassToGrams(parseLocaleFloat(m[1]), m[2] || 'g');
            break;
        }
    }

    return { minWeight, capacity, alpha, beta, unit: 'g' };
}

function extractGlasswareMetrology(text, lines) {
    let volume = null;
    let tolerance = null;
    let classLabel = '';

    // 1. Volume nominale (es. "Volume nominale: 100 mL" o "Matraccio 250 mL")
    const volLabelRe = /(?:volume\s*(?:nominale|tarato)?|capacit[àa]|matraccio|volumetric\s*flask|cilindro|buretta|pipetta\s*tarata)\s*[:=\-–]?\s*(\d+(?:[.,]\d+)?)\s*(mL|ml|L|l)\b/i;
    for (const line of lines) {
        const m = line.match(volLabelRe);
        if (m) {
            const raw = parseLocaleFloat(m[1]);
            volume = (m[2].toLowerCase() === 'l') ? cleanPdfNumericValue(raw * 1000) : raw;
            break;
        }
    }
    if (volume === null) {
        const fallbackVol = text.match(/\b(\d+(?:[.,]\d+)?)\s*(mL|ml)\b/);
        if (fallbackVol) volume = parseLocaleFloat(fallbackVol[1]);
    }

    // 2. Tolleranza (± 0,10 mL)
    const tolRe = /(?:tolleranza|tolerance|limite\s*di\s*errore|error\s*limit|incertezza)?\s*(?:±|\+\/-)\s*(\d+(?:[.,]\d+)?)\s*(mL|ml|µL|μL|uL)\b/i;
    for (const line of lines) {
        const m = line.match(tolRe);
        if (m) {
            const raw = parseLocaleFloat(m[1]);
            const u = m[2].toLowerCase();
            tolerance = (u === 'ml') ? raw : cleanPdfNumericValue(raw / 1000);
            break;
        }
    }

    // 3. Classe / Norma (es. Classe A (ISO 1042))
    const classParts = [];
    const clsMatch = text.match(/\b(Classe\s*[AB]S?|Class\s*[AB]S?)\b/i);
    if (clsMatch) classParts.push(clsMatch[1].replace(/^class/i, 'Classe'));
    const isoMatch = text.match(/\b((?:ISO|DIN)\s*(?:1042|648|385|4788|12664|12680))\b/i);
    if (isoMatch) classParts.push(`(${isoMatch[1].toUpperCase()})`);
    classLabel = classParts.join(' ').trim();

    return { volume, tolerance, classLabel };
}

function extractInstrumentMetrology(text, lines) {
    const range = extractLabeledValue(lines, [
        /(?:campo\s*di\s*(?:misura|taratura|lavoro)|intervallo\s*di\s*(?:misura|taratura)|measuring\s*range|calibration\s*range|range)\s*[:\-–]\s*([^\n]{2,60})/i
    ], 60);

    let uncertaintyText = extractLabeledValue(lines, [
        /(?:incertezza\s*(?:estesa|di\s*misura|dichiarata)?|expanded\s*uncertainty|measurement\s*uncertainty|uncertainty)\s*[:\-–]\s*([^\n]{2,60})/i
    ], 60);

    if (!uncertaintyText) {
        const uFallback = text.match(/(?:±|\+\/-)\s*\d+(?:[.,]\d+)?\s*(?:°C|K|%UR|%RH|pH|hPa|mbar|µS\/cm|mS\/cm|s|ms)(?:\s*\(k\s*=\s*\d+(?:[.,]\d+)?\))?/i);
        if (uFallback) uncertaintyText = uFallback[0].trim();
    }

    const resolution = extractLabeledValue(lines, [
        /(?:risoluzione|divisione|resolution|readability)\s*[:\-–]\s*([^\n]{1,40})/i
    ], 40);

    // Estrazione numerica opzionale per verifica ILAC-G8 (|E|_max + U_max <= EMA)
    let maxError = null;
    let maxUncertainty = null;
    let unit = '';

    const unitPattern = '(°C|C|K|%UR|%RH|pH|hPa|mbar|µS\\/cm|mS\\/cm|s|ms)';
    if (uncertaintyText) {
        const uNumMatch = uncertaintyText.match(new RegExp(`(?:±|\\+\\/-)?\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitPattern}?`, 'i'));
        if (uNumMatch) {
            maxUncertainty = parseLocaleFloat(uNumMatch[1]);
            if (uNumMatch[2]) unit = uNumMatch[2] === 'C' ? '°C' : uNumMatch[2];
        }
    }

    const errRe = new RegExp(`(?:errore\\s*(?:massimo|max\\.?)|scostamento\\s*(?:massimo|max\\.?)|max(?:imum)?\\s*error|deviation)\\s*[:=\\-–]?\\s*(?:±|\\+\\/-|[+-])?\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitPattern}?`, 'i');
    for (const line of lines) {
        const m = line.match(errRe);
        if (m) {
            maxError = parseLocaleFloat(m[1]);
            if (!unit && m[2]) unit = m[2] === 'C' ? '°C' : m[2];
            break;
        }
    }

    if (!unit && range) {
        const ru = range.match(/(°C|%UR|%RH|pH|hPa|mbar|µS\/cm|mS\/cm)/i);
        if (ru) unit = ru[1];
    }

    return { range, uncertaintyText, resolution, maxError, maxUncertainty, unit, usageMode: 'without_correction' };
}

function extractMetrologyForCategory(category, text, lines) {
    switch (category) {
        case 'crm':
            return extractCrmMetrology(text, lines);
        case 'pipette':
            return extractPipetteMetrology(text, lines);
        case 'balance':
            return extractBalanceMetrology(text, lines);
        case 'glassware':
            return extractGlasswareMetrology(text, lines);
        case 'instrument':
        default:
            return extractInstrumentMetrology(text, lines);
    }
}

function listRecognizedFieldsSummary(category, parsed) {
    const found = [];
    if (parsed.certificateNumber) found.push('N. Certificato');
    if (parsed.issuer) found.push('Ente / Produttore');
    if (parsed.issueDate) found.push('Data emissione');
    if (parsed.expiryDate) found.push('Data scadenza');
    if (parsed.code) found.push('Codice');
    if (parsed.serialOrLot) found.push('Matricola / Lotto');
    if (parsed.manufacturer) found.push('Marca');
    if (parsed.model) found.push('Modello');

    const m = parsed.metrology || {};
    if (category === 'crm') {
        if (m.nominalValue !== null && m.nominalValue !== undefined) found.push('Valore certificato');
        if (m.uncertainty !== null && m.uncertainty !== undefined) found.push('Incertezza CRM');
        if (m.matrix) found.push('Matrice');
    } else if (category === 'pipette') {
        if (Array.isArray(m.calibrationPoints) && m.calibrationPoints.length > 0) {
            found.push(`${m.calibrationPoints.length} punti di taratura`);
        }
    } else if (category === 'balance') {
        if (m.minWeight !== null && m.minWeight !== undefined) found.push('Pesata minima');
        if (m.capacity !== null && m.capacity !== undefined) found.push('Portata');
        if (m.alpha !== null && m.alpha !== undefined) found.push('α_gl');
        if (m.beta !== null && m.beta !== undefined) found.push('β_gl');
    } else if (category === 'glassware') {
        if (m.volume !== null && m.volume !== undefined) found.push('Volume');
        if (m.tolerance !== null && m.tolerance !== undefined) found.push('Tolleranza');
        if (m.classLabel) found.push('Classe / Norma');
    } else if (category === 'instrument') {
        if (m.range) found.push('Campo di misura');
        if (m.uncertaintyText) found.push('Incertezza U');
        if (m.resolution) found.push('Risoluzione');
    }

    return found;
}

function parseCalibrationCertificateText(extractedPdf, forcedCategory = null) {
    const plainText = extractedPdf.plainText || extractedPdf.rawText || '';
    const lines = Array.isArray(extractedPdf.lines) ? extractedPdf.lines : plainText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const fileName = extractedPdf.fileName || '';

    const detection = detectCertificateCategory(plainText, fileName);
    const category = forcedCategory || detection.category;
    const common = extractCommonCertificateMetadata(plainText, lines, fileName);
    const metrology = extractMetrologyForCategory(category, plainText, lines);

    const parsed = {
        category,
        detectedCategory: detection.category,
        detectionConfidence: detection.confidence,
        instrumentType: category === 'instrument' ? detection.instrumentType : '',
        ...common,
        sourceFileName: fileName,
        metrology,
        pageCount: extractedPdf.pageCount || 0,
        isLikelyScanned: Boolean(extractedPdf.isLikelyScanned),
        rawText: extractedPdf.rawText || '',
        plainText,
        lines
    };

    parsed.recognizedFields = listRecognizedFieldsSummary(category, parsed);
    return parsed;
}

function normalizeMatchToken(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findMatchingAtlasAsset(parsed, assets) {
    if (!parsed || !Array.isArray(assets) || assets.length === 0) return null;

    const targetCode = normalizeMatchToken(parsed.code);
    const targetSerial = normalizeMatchToken(parsed.serialOrLot);
    const targetName = normalizeMatchToken(parsed.name);
    const fullTextNorm = normalizeMatchToken(parsed.plainText);

    let best = null;
    let bestScore = 0;

    for (const asset of assets) {
        const assetCode = normalizeMatchToken(asset.code);
        const assetSerial = normalizeMatchToken(asset.serialOrLot);
        const assetKey = normalizeMatchToken(asset.linkedLibraryKey);
        const sameCategory = asset.category === parsed.category;

        let score = 0;
        let reason = '';

        if (targetCode && assetCode && targetCode === assetCode) {
            score += sameCategory ? 100 : 60;
            reason = `Corrispondenza esatta per codice "${asset.code}"`;
        } else if (targetCode && assetKey && targetCode === assetKey) {
            score += sameCategory ? 95 : 55;
            reason = `Corrispondenza con libreria "${asset.linkedLibraryKey}"`;
        }

        if (targetSerial && assetSerial && targetSerial === assetSerial) {
            score += sameCategory ? 90 : 70;
            reason = reason || `Corrispondenza esatta per matricola/lotto "${asset.serialOrLot}"`;
        }

        // Controlla se il codice o la matricola di una scheda esistente compare letteralmente nel testo del PDF
        if (score === 0 && sameCategory && assetCode.length >= 4 && fullTextNorm.includes(assetCode)) {
            score += 75;
            reason = `Codice "${asset.code}" trovato nel testo del PDF`;
        }
        if (score === 0 && sameCategory && assetSerial.length >= 4 && fullTextNorm.includes(assetSerial)) {
            score += 70;
            reason = `Matricola/lotto "${asset.serialOrLot}" trovata nel testo del PDF`;
        }
        if (score === 0 && sameCategory && targetName && normalizeMatchToken(asset.name) === targetName) {
            score += 50;
            reason = `Corrispondenza per descrizione "${asset.name}"`;
        }

        if (score > bestScore) {
            bestScore = score;
            best = { asset, score, reason };
        }
    }

    return best && best.score >= 50 ? best : null;
}

async function readAndParseCertificatePdf(file, forcedCategory = null) {
    const extracted = await extractTextFromPdfFile(file);
    return parseCalibrationCertificateText(extracted, forcedCategory);
}
