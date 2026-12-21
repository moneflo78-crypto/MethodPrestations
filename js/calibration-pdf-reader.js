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
        return repairSplitTokensInPdfLine(line.trim());
    }).filter(Boolean);
}

// Ripara spezzature tipiche di PDF.js su font con kerning manuale (es. certificati Word/multilingue come Bormac):
// "3 1 / 0 5 /202 8" -> "31/05/2028", "7 . 00" -> "7.00", "± 0.0 2" -> "± 0.02", ":  2 0205519" -> ":  20205519"
function repairSplitTokensInPdfLine(line) {
    if (!line) return '';
    let s = String(line);

    // Date dd/mm/yyyy con spazi interni alle cifre o intorno alle barre
    s = s.replace(/\b(\d)\s+(\d)\s*\/\s*(\d)\s*(\d)\s*\/\s*(\d{1,3})\s+(\d{1,3})\b/g, '$1$2/$3$4/$5$6');
    s = s.replace(/\b(\d{1,2})\s*\/\s*(\d)\s+(\d)\s*\/\s*(\d{1,3})\s+(\d{1,3})\b/g, '$1/$2$3/$4$5');
    s = s.replace(/\b(\d)\s+(\d)\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})\b/g, '$1$2/$3/$4');
    s = s.replace(/\b(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,3})\s+(\d{1,3})\b/g, '$1/$2/$3$4');
    s = s.replace(/\b(\d{1,2})\s+\/\s*(\d{1,2})\s*\/\s*(\d{4})\b/g, '$1/$2/$3');
    s = s.replace(/\b(\d{1,2})\s*\/\s*(\d{1,2})\s+\/\s*(\d{4})\b/g, '$1/$2/$3');
    // Seconda passata per eventuali date con doppio spazio residuo es. "31 / 05 / 2028"
    s = s.replace(/\b(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})\b/g, '$1/$2/$3');

    // Numeri decimali con spazi attorno al punto o prima della singola cifra finale (es. "7 . 00", "0.0 2", "6.9 8")
    s = s.replace(/(\d)\s*\.\s*(\d)/g, '$1.$2');
    s = s.replace(/(\d\.\d)\s(\d)(?=$|\s|[^\d.,/])/g, '$1$2');
    // Cifre spezzate subito dopo un segno ± o +/- (es. "± 0 .02")
    s = s.replace(/(±|\+\/-)\s+(\d)/g, '$1 $2');

    // Intero lungo spezzato subito dopo etichetta con ":" (es. ":  2 0205519" -> ":  20205519")
    s = s.replace(/(:\s+)(\d)\s+(\d{3,})\b/g, '$1$2$3');

    // Ripara alcune spezzature note di singola lettera nelle etichette multilingue
    s = s.replace(/\bD\s+ate\b/g, 'Date');
    s = s.replace(/\bLaborator\s+y\b/g, 'Laboratory');
    s = s.replace(/\bRefere\s+nce\b/g, 'Reference');
    s = s.replace(/\bdott\s+\.ssa\b/gi, 'dott.ssa');

    return s;
}

function countPuaCodePoints(str) {
    if (!str) return 0;
    let count = 0;
    for (const ch of str) {
        const cp = ch.codePointAt(0);
        if (cp >= 0xE000 && cp <= 0xF8FF) count++;
    }
    return count;
}

// Decodifica 100% offline i PDF con tabella ToUnicode corrotta nella Private Use Area (U+E000..U+F8FF),
// frequenti ad es. nei certificati CRM Restek o generati da Crystal Reports / vecchi driver PDF.
// Usa i font vettoriali già incorporati nel PDF e li abbina 1-a-1 ai glifi di sistema su mini-canvas.
async function decodePuaFontsInPdfDocument(pdf, pagesRawItems) {
    if (typeof document === 'undefined' || !window.pdfjsLib?.OPS) {
        return { decodedPages: pagesRawItems, decodedGlyphCount: 0 };
    }
    const OPS = window.pdfjsLib.OPS;
    const fontGlyphs = new Map(); // fontName -> Map(puaUnicode -> { fontChar, isSpace })

    for (let p = 1; p <= pdf.numPages; p++) {
        try {
            const pg = await pdf.getPage(p);
            const opList = await pg.getOperatorList();
            let curFont = null;
            for (let i = 0; i < opList.fnArray.length; i++) {
                const fn = opList.fnArray[i];
                const args = opList.argsArray[i];
                if (fn === OPS.setFont) {
                    curFont = args[0];
                } else if ((fn === OPS.showText || fn === OPS.showSpacedText) && curFont) {
                    const glyphs = args[0];
                    if (!Array.isArray(glyphs)) continue;
                    for (const g of glyphs) {
                        if (g && typeof g === 'object' && g.unicode) {
                            const cp = g.unicode.codePointAt(0);
                            if (cp >= 0xE000 && cp <= 0xF8FF) {
                                if (!fontGlyphs.has(curFont)) fontGlyphs.set(curFont, new Map());
                                if (!fontGlyphs.get(curFont).has(g.unicode)) {
                                    fontGlyphs.get(curFont).set(g.unicode, {
                                        fontChar: g.fontChar || '',
                                        isSpace: Boolean(g.isSpace) || !g.fontChar || g.fontChar.codePointAt(0) < 0x20
                                    });
                                }
                            }
                        }
                    }
                }
            }
        } catch (e) {
            // Continua sulle altre pagine in caso di operatore non supportato
        }
    }

    if (fontGlyphs.size === 0) {
        return { decodedPages: pagesRawItems, decodedGlyphCount: 0 };
    }

    const W = 24, H = 30, BASE_Y = 23, FONT_PX = 24;
    const CV_S = 48, DRAW_X = 10, DRAW_Y = 33;
    const cv = document.createElement('canvas');
    cv.width = CV_S;
    cv.height = CV_S;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
        return { decodedPages: pagesRawItems, decodedGlyphCount: 0 };
    }

    const extractFeatures = () => {
        const img = ctx.getImageData(0, 0, CV_S, CV_S).data;
        let minX = CV_S, maxX = -1, minY = CV_S, maxY = -1, inkSum = 0;
        for (let y = 0; y < CV_S; y++) {
            for (let x = 0; x < CV_S; x++) {
                const a = img[(y * CV_S + x) * 4 + 3];
                if (a > 24) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                    inkSum += a;
                }
            }
        }
        if (maxX < minX || inkSum < 50) return null;
        const cx = (minX + maxX) / 2;
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const vec = new Float32Array(W * H);
        let normSq = 0;
        for (let gy = 0; gy < H; gy++) {
            const sy = Math.round(DRAW_Y + (gy - BASE_Y));
            if (sy < 0 || sy >= CV_S) continue;
            for (let gx = 0; gx < W; gx++) {
                const sx = Math.round(cx + (gx - W / 2));
                if (sx < 0 || sx >= CV_S) continue;
                const v = img[(sy * CV_S + sx) * 4 + 3] / 255;
                vec[gy * W + gx] = v;
                normSq += v * v;
            }
        }
        const soft = new Float32Array(W * H);
        let softNormSq = 0;
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                let s = vec[y * W + x] * 6, c = 6;
                if (x > 0) { s += vec[y * W + x - 1]; c++; }
                if (x < W - 1) { s += vec[y * W + x + 1]; c++; }
                if (y > 0) { s += vec[(y - 1) * W + x]; c++; }
                if (y < H - 1) { s += vec[(y + 1) * W + x]; c++; }
                const v = s / c;
                soft[y * W + x] = v;
                softNormSq += v * v;
            }
        }
        return {
            vec, norm: Math.sqrt(normSq) || 1,
            soft, softNorm: Math.sqrt(softNormSq) || 1,
            bw, bh,
            topRel: DRAW_Y - minY,
            botRel: maxY - DRAW_Y,
            ink: inkSum / 255
        };
    };

    const rasterize = (fontCss, ch) => {
        ctx.clearRect(0, 0, CV_S, CV_S);
        ctx.fillStyle = '#000';
        ctx.font = fontCss;
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(ch, DRAW_X, DRAW_Y);
        return extractFeatures();
    };

    // Template sintetico per il numero '1' stile Arial/Helvetica (senza base inferiore),
    // garantisce precisione uniforme su Windows, macOS e Linux.
    const rasterizeSansOne = (capH, isBold) => {
        ctx.clearRect(0, 0, CV_S, CV_S);
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        const sw = isBold ? 3.2 : 2.1;
        const topY = DRAW_Y - capH;
        const stemX = DRAW_X + 7;
        ctx.fillRect(stemX, topY, sw, capH);
        ctx.lineWidth = sw * 0.9;
        ctx.beginPath();
        ctx.moveTo(stemX + 0.5, topY + 1.2);
        ctx.lineTo(stemX - 4.5, topY + 4.8);
        ctx.stroke();
        return extractFeatures();
    };

    const scoreFast = (a, b) => {
        let softDot = 0;
        const as = a.soft, bs = b.soft;
        for (let i = 0; i < as.length; i++) softDot += as[i] * bs[i];
        const softSim = softDot / (a.softNorm * b.softNorm);
        const dw = Math.abs(a.bw - b.bw) / Math.max(a.bw, b.bw, 4);
        const dh = Math.abs(a.bh - b.bh) / Math.max(a.bh, b.bh, 4);
        const dt = Math.abs(a.topRel - b.topRel) / 24;
        const db = Math.abs(a.botRel - b.botRel) / 14;
        return softSim - 0.14 * dw - 0.14 * dh - 0.14 * dt - 0.10 * db;
    };

    const scorePrecise = (a, b) => {
        let bestDot = 0;
        const av = a.vec, bv = b.vec;
        for (let dy = -1; dy <= 1; dy++) {
            const yStart = Math.max(0, -dy), yEnd = Math.min(H, H - dy);
            for (let dx = -1; dx <= 1; dx++) {
                const xStart = Math.max(0, -dx), xEnd = Math.min(W, W - dx);
                let dot = 0;
                for (let y = yStart; y < yEnd; y++) {
                    const rowA = y * W, rowB = (y + dy) * W + dx;
                    for (let x = xStart; x < xEnd; x++) dot += av[rowA + x] * bv[rowB + x];
                }
                if (dot > bestDot) bestDot = dot;
            }
        }
        const sharpSim = bestDot / (a.norm * b.norm);
        let softDot = 0;
        const as = a.soft, bs = b.soft;
        for (let i = 0; i < as.length; i++) softDot += as[i] * bs[i];
        const softSim = softDot / (a.softNorm * b.softNorm);
        const dw = Math.abs(a.bw - b.bw) / Math.max(a.bw, b.bw, 4);
        const dh = Math.abs(a.bh - b.bh) / Math.max(a.bh, b.bh, 4);
        const dt = Math.abs(a.topRel - b.topRel) / 24;
        const db = Math.abs(a.botRel - b.botRel) / 14;
        const dInk = Math.abs(a.ink - b.ink) / Math.max(a.ink, b.ink, 8);
        return 0.72 * sharpSim + 0.28 * softSim - 0.16 * dw - 0.16 * dh - 0.15 * dt - 0.10 * db - 0.08 * dInk;
    };

    const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?+-*/=()[]{}<>%&@#$"_~|°µ±•–\'';
    const STYLE_SPECS = [
        { weight: 'normal', family: 'Arial, "Liberation Sans", Helvetica, sans-serif', isSans: true, isBold: false },
        { weight: 'bold', family: 'Arial, "Liberation Sans", Helvetica, sans-serif', isSans: true, isBold: true },
        { weight: 'italic', family: 'Arial, "Liberation Sans", Helvetica, sans-serif', isSans: true, isBold: false },
        { weight: 'bold italic', family: 'Arial, "Liberation Sans", Helvetica, sans-serif', isSans: true, isBold: true },
        { weight: 'normal', family: '"Times New Roman", "Liberation Serif", Georgia, serif', isSans: false, isBold: false },
        { weight: 'bold', family: '"Times New Roman", "Liberation Serif", Georgia, serif', isSans: false, isBold: true },
        { weight: 'italic', family: '"Times New Roman", "Liberation Serif", Georgia, serif', isSans: false, isBold: false },
        { weight: 'normal', family: '"Courier New", "Liberation Mono", monospace', isSans: false, isBold: false }
    ];

    const buildTemplates = (sp, px) => {
        const css = `${sp.weight} ${px}px ${sp.family}`;
        const list = [];
        for (const ch of CHARSET) {
            const r = rasterize(css, ch);
            if (r) list.push({ ch, r });
        }
        const hRef = rasterize(css, 'H');
        const capH = hRef ? hRef.topRel : Math.round(px * 0.72);
        if (sp.isSans) {
            const alt1 = rasterizeSansOne(capH, sp.isBold);
            if (alt1) list.push({ ch: '1', r: alt1 });
        }
        return { sp, list, capH };
    };

    const baseTemplates = STYLE_SPECS.map(sp => buildTemplates(sp, FONT_PX));
    const decodeMaps = new Map();
    const candidatesByFont = new Map();
    const assignedByFont = new Map();
    let decodedGlyphCount = 0;

    for (const [fontName, gMap] of fontGlyphs.entries()) {
        const dMap = new Map();
        const rasters = [];
        for (const [u, info] of gMap.entries()) {
            if (info.isSpace) {
                dMap.set(u, ' ');
                continue;
            }
            const r = rasterize(`${FONT_PX}px "${fontName}"`, info.fontChar);
            if (!r) dMap.set(u, ' ');
            else rasters.push({ u, r });
        }

        const tallTops = rasters.filter(x => x.r.botRel <= 2 && x.r.topRel >= 10).map(x => x.r.topRel).sort((a, b) => a - b);
        const estCapH = tallTops.length ? tallTops[Math.floor(tallTops.length * 0.85)] : 17;

        const sample = rasters.slice(0, 24);
        let bestStyleIdx = 0, bestStyleScore = -1e9;
        for (let si = 0; si < baseTemplates.length; si++) {
            const tmpls = baseTemplates[si].list;
            let sum = 0;
            for (const item of sample) {
                let best = -1e9;
                for (const t of tmpls) {
                    const sc = scoreFast(item.r, t.r);
                    if (sc > best) best = sc;
                }
                sum += best;
            }
            if (sum > bestStyleScore) {
                bestStyleScore = sum;
                bestStyleIdx = si;
            }
        }

        const chosen = baseTemplates[bestStyleIdx];
        const ratio = estCapH / (chosen.capH || 17);
        let scaledTmpls = chosen.list;
        if (Math.abs(ratio - 1) > 0.04 && ratio > 0.7 && ratio < 1.35) {
            const adjPx = Math.round(FONT_PX * ratio * 2) / 2;
            scaledTmpls = buildTemplates(chosen.sp, adjPx).list;
        }

        const cMap = new Map();
        const pairs = [];
        for (let gi = 0; gi < rasters.length; gi++) {
            const bestByCh = new Map();
            for (let ti = 0; ti < scaledTmpls.length; ti++) {
                const fs = scoreFast(rasters[gi].r, scaledTmpls[ti].r);
                if (fs > 0.20) {
                    const sc = scorePrecise(rasters[gi].r, scaledTmpls[ti].r);
                    const ch = scaledTmpls[ti].ch;
                    if (!bestByCh.has(ch) || sc > bestByCh.get(ch)) bestByCh.set(ch, sc);
                }
            }
            const scored = Array.from(bestByCh.entries())
                .map(([ch, sc]) => ({ gi, ch, sc }))
                .sort((a, b) => b.sc - a.sc);
            cMap.set(rasters[gi].u, scored.slice(0, 8));
            for (const s of scored.slice(0, 8)) pairs.push(s);
        }
        candidatesByFont.set(fontName, cMap);

        // Pass 1: assegnazione esclusiva 1-a-1 per font (punteggio decrescente)
        pairs.sort((a, b) => b.sc - a.sc);
        const usedG = new Set(), usedCh = new Map();
        for (const pr of pairs) {
            if (usedG.has(pr.gi) || usedCh.has(pr.ch)) continue;
            usedG.add(pr.gi);
            usedCh.set(pr.ch, { u: rasters[pr.gi].u, sc: pr.sc });
            dMap.set(rasters[pr.gi].u, pr.ch);
            decodedGlyphCount++;
            if (usedG.size === rasters.length) break;
        }
        decodeMaps.set(fontName, dMap);
        assignedByFont.set(fontName, usedCh);
    }

    // Pass 2: disambiguazione contestuale con swap controllato 1-a-1 (es. 1 vs I/l/J, I vs l, 6 vs b)
    const getDec = (fn, c) => {
        const dm = decodeMaps.get(fn);
        return (dm && dm.has(c)) ? dm.get(c) : c;
    };
    const ctxStats = new Map();
    for (const pObj of pagesRawItems) {
        for (const it of pObj.items) {
            if (!it.str) continue;
            const dMap = decodeMaps.get(it.fontName);
            if (!dMap) continue;
            const chars = [...it.str];
            const dec = chars.map(c => getDec(it.fontName, c));
            for (let i = 0; i < chars.length; i++) {
                const u = chars[i];
                if (!dMap.has(u) || dMap.get(u) === ' ') continue;
                const key = `${it.fontName}\0${u}`;
                if (!ctxStats.has(key)) ctxStats.set(key, { digit: 0, lower: 0, upper: 0, total: 0 });
                const st = ctxStats.get(key);
                st.total++;

                // Isola il token corrente (delimitato da spazi) per capire se il glifo vive in un numero (es. 112.6024, 67-56-1)
                let tStart = i, tEnd = i;
                while (tStart > 0 && dec[tStart - 1] !== ' ') tStart--;
                while (tEnd + 1 < dec.length && dec[tEnd + 1] !== ' ') tEnd++;
                const otherInToken = [];
                for (let k = tStart; k <= tEnd; k++) {
                    if (k !== i) otherInToken.push(dec[k]);
                }
                const tokStr = otherInToken.join('');
                const prev = i > 0 ? dec[i - 1] : '';
                const next = i + 1 < dec.length ? dec[i + 1] : '';
                const neigh = [prev, next].filter(Boolean);

                const hasDigitNeighbor = neigh.some(n => /[0-9]/.test(n)) && !neigh.some(n => /[a-z]/.test(n));
                const isNumericToken = tokStr.length > 0 && /[0-9]/.test(tokStr) && !/[a-z]/.test(tokStr) && /^[0-9.,+\-/%:Il|]+$/.test(tokStr);
                if (hasDigitNeighbor || isNumericToken) st.digit++;
                if (neigh.some(n => /[a-z]/.test(n))) st.lower++;
                if (neigh.some(n => /[A-Z]/.test(n)) && !neigh.some(n => /[a-z0-9]/.test(n))) st.upper++;
            }
        }
    }

    const getRole = (fn, u) => {
        const st = ctxStats.get(`${fn}\0${u}`);
        if (!st || st.total === 0) return null;
        if (st.digit / st.total >= 0.55) return 'digit';
        if (st.lower / st.total >= 0.65) return 'lower';
        if (st.upper / st.total >= 0.65) return 'upper';
        return null;
    };
    const charMatchesRole = (ch, role) => {
        if (role === 'digit') return /[0-9]/.test(ch);
        if (role === 'lower') return /[a-z]/.test(ch);
        if (role === 'upper') return /[A-Z]/.test(ch);
        return false;
    };

    const VISUAL_TWINS_RE = /^[1IlJ|0O6b]$/;
    for (const [fontName, cMap] of candidatesByFont.entries()) {
        const dMap = decodeMaps.get(fontName);
        const usedCh = assignedByFont.get(fontName);
        for (const [u, cands] of cMap.entries()) {
            if (!cands || cands.length < 2) continue;
            const role = getRole(fontName, u);
            if (!role) continue;
            const curCh = dMap.get(u);
            if (!curCh || curCh === 'µ' || charMatchesRole(curCh, role)) continue;

            const curEntry = cands.find(c => c.ch === curCh);
            const curSc = curEntry ? curEntry.sc : 0;
            // In Arial/Helvetica 'I' e 'l' (e spesso '1') sono quasi identici pixel-per-pixel (score > 0.92):
            // consenti sempre il controllo contestuale su questi caratteri gemelli.
            if (curSc >= 0.92 && !VISUAL_TWINS_RE.test(curCh)) continue;

            const topSc = cands[0].sc;
            for (const c of cands) {
                if (c.ch === curCh || topSc - c.sc > 0.28 || !charMatchesRole(c.ch, role)) continue;
                const holder = usedCh.get(c.ch);
                if (!holder || holder.u === u) {
                    usedCh.delete(curCh);
                    usedCh.set(c.ch, { u, sc: c.sc });
                    dMap.set(u, c.ch);
                    break;
                }
                // Swap controllato 1-a-1 se l'attuale detentore NON è coerente con quel ruolo (es. 'I' <-> 'l', 'J' <-> '1')
                const holderRole = getRole(fontName, holder.u);
                if (holderRole !== role) {
                    const holderCands = cMap.get(holder.u) || [];
                    const holderAlt = holderCands.find(hc =>
                        hc.ch !== c.ch &&
                        (hc.ch === curCh || !usedCh.has(hc.ch)) &&
                        (holderCands[0].sc - hc.sc <= 0.28) &&
                        (!holderRole || charMatchesRole(hc.ch, holderRole) || hc.ch === curCh)
                    ) || (VISUAL_TWINS_RE.test(curCh) && VISUAL_TWINS_RE.test(c.ch) ? { ch: curCh, sc: holder.sc } : null);
                    if (holderAlt) {
                        usedCh.delete(curCh);
                        usedCh.delete(c.ch);
                        dMap.set(u, c.ch);
                        usedCh.set(c.ch, { u, sc: c.sc });
                        dMap.set(holder.u, holderAlt.ch);
                        usedCh.set(holderAlt.ch, { u: holder.u, sc: holderAlt.sc });
                        break;
                    }
                }
            }
        }
    }

    const decodedPages = pagesRawItems.map(pObj => ({
        ...pObj,
        items: pObj.items.map(it => {
            const dMap = decodeMaps.get(it.fontName);
            if (!dMap || !it.str) return it;
            let out = '';
            for (const ch of it.str) out += dMap.has(ch) ? dMap.get(ch) : ch;
            return { ...it, str: out };
        })
    }));

    return { decodedPages, decodedGlyphCount };
}

async function extractTextFromPdfArrayBuffer(arrayBuffer) {
    if (typeof window.pdfjsLib === 'undefined') {
        throw new Error('La libreria locale PDF.js (lib/pdf.min.js) non è stata caricata.');
    }

    // Quando lib/pdf.worker.min.js è caricato via <script>, globalThis.pdfjsWorker è già disponibile:
    // PDF.js usa automaticamente il worker locale in-thread senza richieste esterne né errori CORS su file://.
    // disableFontFace: false consente di caricare eventuali font incorporati per decodificare PDF con ToUnicode PUA.
    const loadingTask = window.pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
        disableFontFace: false,
        isEvalSupported: false,
        useSystemFonts: false,
        verbosity: 0
    });

    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages || 0;
    const pagesRawItems = [];
    let totalPuaChars = 0;
    let totalAsciiAlphaNum = 0;

    for (let p = 1; p <= pageCount; p++) {
        const page = await pdf.getPage(p);
        const textContent = await page.getTextContent({ normalizeWhitespace: false });
        const items = Array.isArray(textContent.items) ? [...textContent.items] : [];

        // Leggi anche eventuali campi modulo PDF compilati (AcroForm Widget) o annotazioni FreeText
        try {
            const annotations = await page.getAnnotations();
            for (const ann of annotations || []) {
                const rawVal = ann?.fieldValue || ann?.contents || '';
                const strVal = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal || '').trim();
                if (!strVal) continue;
                if (ann.subtype === 'Widget' || ann.subtype === 'FreeText') {
                    const rect = Array.isArray(ann.rect) ? ann.rect : [0, 0, 100, 12];
                    items.push({
                        str: strVal,
                        width: Math.max(0, (rect[2] || 0) - (rect[0] || 0)),
                        transform: [10, 0, 0, 10, rect[0] || 0, rect[1] || 0],
                        hasEOL: true,
                        fontName: ''
                    });
                }
            }
        } catch (e) {
            // Ignora annotazioni non leggibili
        }

        for (const it of items) {
            if (!it.str) continue;
            totalPuaChars += countPuaCodePoints(it.str);
            totalAsciiAlphaNum += (it.str.match(/[A-Za-z0-9àèéìòùÀÈÉÌÒÙ]/g) || []).length;
        }
        pagesRawItems.push({ page: p, items });
    }

    let usedPuaDecoder = false;
    let finalPages = pagesRawItems;
    if (totalPuaChars >= 20 && totalPuaChars > totalAsciiAlphaNum * 0.25) {
        const decoded = await decodePuaFontsInPdfDocument(pdf, pagesRawItems);
        if (decoded.decodedGlyphCount > 0) {
            finalPages = decoded.decodedPages;
            usedPuaDecoder = true;
        }
    }

    const allLines = [];
    const pageBlocks = [];
    for (const pObj of finalPages) {
        const pageLines = reconstructLinesFromPdfItems(pObj.items || []);
        if (pageLines.length > 0) {
            allLines.push(...pageLines);
            pageBlocks.push(`--- Pagina ${pObj.page} ---\n${pageLines.join('\n')}`);
        } else {
            pageBlocks.push(`--- Pagina ${pObj.page} ---\n(Nessun testo selezionabile trovato in questa pagina)`);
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
    const fileHash = computeSha256Hex(arrayBuffer);

    return {
        pageCount,
        rawText,
        plainText: plainContent,
        lines: allLines,
        alphaNumCount,
        isLikelyScanned,
        usedPuaDecoder,
        fileHash
    };
}

// Implementazione SHA-256 pura in JavaScript: deterministica, istantanea e 100% compatibile
// anche aprendo l'app offline tramite file:// (dove window.crypto.subtle non è disponibile).
function computeSha256Hex(arrayBuffer) {
    if (!arrayBuffer) return '';
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    const w = new Int32Array(64);
    for (let offset = 0; offset < paddedLen; offset += 64) {
        for (let i = 0; i < 16; i++) {
            w[i] = view.getInt32(offset + i * 4, false);
        }
        for (let i = 16; i < 64; i++) {
            const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
            const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for (let i = 0; i < 64; i++) {
            const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
            const ch = (e & f) ^ (~e & g);
            const temp1 = (h + S1 + ch + K[i] + w[i]) | 0;
            const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) | 0;
            h = g; g = f; f = e; e = (d + temp1) | 0;
            d = c; c = b; b = a; a = (temp1 + temp2) | 0;
        }
        h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
        h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
        .map(v => (v >>> 0).toString(16).padStart(8, '0'))
        .join('');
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
    const cleanFileName = String(fileName || '').replace(/[_-]+/g, ' ');
    const combined = `${cleanFileName}\n${text || ''}`;
    const scores = {
        crm: 0,
        pipette: 0,
        balance: 0,
        glassware: 0,
        instrument: 0
    };

    const rules = [
        // CRM / Materiali di riferimento / CoA
        { cat: 'crm', weight: 5, re: /\b(?:certificate\s+of\s+analysis|certificato\s+di\s+analisi|certified\s+reference\s+material|reference\s+material|materiale\s+di\s+riferimento|ISO\s*(?:17034|33401|Guide\s*34)|\bCRM\b|\bCoA\b)\b/i },
        { cat: 'crm', weight: 4, re: /\b(?:certified\s+(?:value|concentration)s?|valore\s+certificato|concentrazione\s+certificata|grav\.?\s*conc\.?|component\s+name)\b/i },
        { cat: 'crm', weight: 2, re: /\b(?:lot(?:to)?|batch)\s*(?:no\.?|number|n\.|#|:)/i },
        { cat: 'crm', weight: 2, re: /\b(?:mg\/L|µg\/L|μg\/L|ug\/L|µg\/mL|μg\/mL|ug\/mL|mg\/kg|HNO3|HCl|matrice|matrix|solvente|solvent|CAS\s*#?)\b/i },
        { cat: 'crm', weight: 3, re: /\b(?:CPAchem|Sigma-Aldrich|Supelco|Merck|LGC|Dr\.?\s*Ehrenstorfer|Agilent|Restek|AccuStandard|Ultra\s*Scientific|Inorganic\s*Ventures|SPEX\s*CertiPrep|VHG|Wellington|Chiron|Absolute\s*Standards|O2si|Lab\s*Instruments|Carlo\s*Erba|NIST\s*SRM|ERM|BAM)\b/i },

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
                val = val.split(/\s{2,}(?:Data|Date|Lotto|Lot|Matricola|Serial|Scadenza|Expir(?:y|ation)|Modello|Model|Costruttore|Manufacturer|Codice|Code|Ente|Issuer|Product|Catalog(?:ue)?|Storage|Container|Pkg|Ship|Balance)\b/i)[0].trim();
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

    const issuePrimaryKeywords = /(?:data\s*(?:di\s*)?(?:emissione|taratura|rilascio|certificato|prova|verifica)|emesso\s*il|rilasciato\s*il|lot\s+issue\s*date|date\s+of\s+(?:issue|calibration|certification)|issue\s*date|calibration\s*date|certified\s*date|date\s+passed|date\s+certified|release\s*date|test\s*date)/i;
    const issueSecondaryKeywords = /(?:date\s+mixed|manufactured\s*date|preparation\s*date)/i;
    const expiryKeywords = /(?:data\s*(?:di\s*)?(?:scadenza|prossima\s*taratura)|scadenza|valido\s*(?:fino\s*a(?:l)?|entro)|validit[àa]|prossima\s*(?:taratura|verifica)|expir(?:y|ation)\s*date|valid\s*until|recalibration\s*(?:due|date)|next\s*calibration|use\s*by|best\s*before)/i;

    let secondaryIssueDate = '';
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const nextLine = lines[i + 1] || '';

        if (!issueDate && issuePrimaryKeywords.test(line)) {
            const idx = line.search(issuePrimaryKeywords);
            const after = line.slice(idx);
            const mIss = after.match(issuePrimaryKeywords);
            const afterLabel = mIss ? after.slice(mIss[0].length) : after;
            const candidate = parseFlexibleDate(afterLabel, false) || parseFlexibleDate(nextLine, false);
            if (candidate) issueDate = candidate;
        } else if (!secondaryIssueDate && issueSecondaryKeywords.test(line)) {
            const idx = line.search(issueSecondaryKeywords);
            const after = line.slice(idx);
            const mIss = after.match(issueSecondaryKeywords);
            const afterLabel = mIss ? after.slice(mIss[0].length) : after;
            const candidate = parseFlexibleDate(afterLabel, false) || parseFlexibleDate(nextLine, false);
            if (candidate) secondaryIssueDate = candidate;
        }

        if (!expiryDate && expiryKeywords.test(line)) {
            const idx = line.search(expiryKeywords);
            const after = line.slice(idx);
            const mExp = after.match(expiryKeywords);
            const afterLabel = mExp ? after.slice(mExp[0].length) : after;
            const candidate = parseFlexibleDate(afterLabel, true) || parseFlexibleDate(nextLine, true);
            if (candidate) expiryDate = candidate;
        }
    }
    if (!issueDate && secondaryIssueDate) {
        issueDate = secondaryIssueDate;
    }

    // Fallback generico se nessuna data di emissione è stata trovata: ignora righe di revisione modulo ("rev.")
    if (!issueDate) {
        const allDates = [];
        for (const line of lines) {
            if (/\brev\.?\b/i.test(line)) continue;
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

const KNOWN_ISSUER_AND_BRAND_PATTERNS = [
    { label: 'Giorgio Bormac', re: /\b(?:Giorgio\s*Bormac|giorgiobormac\.com|XS\s*Solution)\b/i },
    { label: 'Agilent Technologies', re: /\b(?:Agilent(?:\s+Technologies)?|agilent\.com)\b/i },
    { label: 'Restek', re: /\b(?:Restek|restek\.com)\b/i },
    { label: 'CPAchem', re: /\b(?:CPAchem|cpachem\.com)\b/i },
    { label: 'LGC / Dr. Ehrenstorfer', re: /\b(?:Dr\.?\s*Ehrenstorfer|LGC\s*Standards?|lgcstandards\.com)\b/i },
    { label: 'AccuStandard', re: /\b(?:AccuStandard|accustandard\.com)\b/i },
    { label: 'Ultra Scientific', re: /\b(?:Ultra\s*Scientific|ultrasci\.com)\b/i },
    { label: 'Merck / Sigma-Aldrich (Supelco)', re: /\b(?:Sigma-Aldrich|Supelco|Merck\s*(?:KGaA|Life\s*Science|Millipore)?|sigmaaldrich\.com)\b/i },
    { label: 'Inorganic Ventures', re: /\b(?:Inorganic\s*Ventures|inorganicventures\.com)\b/i },
    { label: 'SPEX CertiPrep', re: /\b(?:SPEX\s*CertiPrep|spexcertiprep\.com)\b/i },
    { label: 'VHG Labs', re: /\b(?:VHG\s*Labs?|vhglabs\.com)\b/i },
    { label: 'Wellington Laboratories', re: /\b(?:Wellington\s*Laboratories?|well-labs\.com)\b/i },
    { label: 'Chiron AS', re: /\b(?:Chiron\s*AS|chiron\.no)\b/i },
    { label: 'Absolute Standards', re: /\b(?:Absolute\s*Standards?|absolutestandards\.com)\b/i },
    { label: 'O2si Smart Solutions', re: /\b(?:O2si|o2si\.com)\b/i },
    { label: 'Lab Instruments', re: /\b(?:Lab\s*Instruments|labinstruments\.it)\b/i },
    { label: 'Carlo Erba Reagents', re: /\b(?:Carlo\s*Erba|carloerbareagents\.com)\b/i },
    { label: 'PanReac AppliChem', re: /\b(?:PanReac\s*AppliChem|AppliChem)\b/i },
    { label: 'Honeywell Fluka', re: /\b(?:Honeywell\s*(?:Fluka|Riedel)|Fluka)\b/i },
    { label: 'High-Purity Standards', re: /\b(?:High-Purity\s*Standards)\b/i },
    { label: 'Trescal', re: /\b(?:Trescal(?:\s*Italia)?)\b/i },
    { label: 'Mettler-Toledo', re: /\b(?:Mettler[\s-]Toledo)\b/i },
    { label: 'Sartorius', re: /\b(?:Sartorius(?:\s*(?:Stedim|Lab|Italia))?)\b/i },
    { label: 'Eppendorf', re: /\b(?:Eppendorf)\b/i },
    { label: 'Gilson', re: /\b(?:Gilson)\b/i },
    { label: 'Brand GmbH', re: /\b(?:Brand\s*(?:GmbH|BLAUBRAND|Transferpette))\b/i },
    { label: 'Radwag', re: /\b(?:Radwag)\b/i },
    { label: 'Simco', re: /\b(?:Simco)\b/i }
];

// Enti metrologici primari: usati come emittenti solo se non compaiono unicamente in frasi di riferibilità
const REFERENCE_STANDARD_ISSUER_PATTERNS = [
    { label: 'NIST', re: /\b(?:NIST\s*SRM|National\s+Institute\s+of\s+Standards)\b/i },
    { label: 'JRC / ERM', re: /\b(?:European\s+Reference\s+Materials?|IRMM|JRC\s*Geel)\b/i },
    { label: 'BAM', re: /\b(?:Bundesanstalt\s+f[üu]r\s+Materialforschung|BAM\s*Certified)\b/i }
];

function detectKnownIssuerOrBrand(text) {
    if (!text) return '';
    const latMatch = text.match(/\b(Centro\s+LAT\s*\d+[^\n,]{0,40}|SIT\s*\d+)\b/i);
    if (latMatch) return latMatch[1].trim();
    for (const item of KNOWN_ISSUER_AND_BRAND_PATTERNS) {
        if (item.re.test(text)) return item.label;
    }
    // Esclude le righe che descrivono solo riferibilità metrologica (es. "referable to NIST", "traceable to NIST")
    const nonTraceabilityLines = String(text).split(/\r?\n/).filter(l =>
        !/(?:referable\s+to|traceable\s+(?:to|through)|riferibil[ei]|confronti\s+agli|grundlage\s+der|patrones\s+(?:de|NIST)|standard\s+reference\s+material)/i.test(l)
    ).join('\n');
    for (const item of REFERENCE_STANDARD_ISSUER_PATTERNS) {
        if (item.re.test(nonTraceabilityLines)) return item.label;
    }
    return '';
}

function extractCommonCertificateMetadata(text, lines, fileName = '', category = '') {
    const { issueDate, expiryDate } = extractDatesFromLines(lines);

    // Esclude le righe che descrivono certificati di accreditamento aziendale (ISO 9001/17025/17034, ANAB, TUV, FM)
    const nonAccredLines = lines.filter(l => !/(?:ISO\s*(?:9001|17025|17034)|ISO\/IEC\s*17025|ANAB|TUV|SUD|Quality\s+System|Registered\s+Quality|Cert\s*(?:No\.?|#)\s*(?:AR|AT|FM)\b)/i.test(l));

    let certificateNumber = extractLabeledValue(nonAccredLines, [
        /(?:certificato\s*(?:di\s*(?:taratura|analisi)\s*)?(?:n\.?|n°|no\.?|numero|#)|rapporto\s*(?:di\s*(?:taratura|prova)\s*)?(?:n\.?|n°|no\.?|numero)|certificate\s*(?:no\.?|number|#)|calibration\s*report\s*(?:no\.?|#)|report\s*(?:no\.?|#)|doc\.?\s*(?:no\.?|n\.?))\s*[:\-–]?\s*([A-Za-z0-9/_.-]{3,60})/i,
        /\b((?:LAT|SIT|ACCREDIA|CERT|COA|CAL)[\s/_-]*\d{2,6}[\s/_-]*[A-Za-z0-9/_-]{0,30})\b/
    ], 60);

    // Pulisce eventuale parola finale non pertinente
    certificateNumber = certificateNumber.replace(/\s+(?:del|dated|page|pag\.?)$/i, '').trim();

    let issuer = extractLabeledValue(lines, [
        /(?:ente\s*emittente|laboratorio\s*di\s*taratura|centro\s*(?:di\s*taratura|LAT)|emesso\s*da|issued\s*by|produced\s*by|manufactured\s*by|certified\s*by|calibration\s*laboratory|reference\s*material\s*producer|produttore\s*certificato)\s*[:\-–]\s*(.+)/i
    ], 100);

    if (!issuer) {
        issuer = detectKnownIssuerOrBrand(text);
    }

    let code = extractLabeledValue(lines, [
        /(?:codice\s*interno|id\s*interno|identificativo(?:\s*interno)?|codice\s*strumento|id\s*(?:strumento|pipetta|bilancia)|asset\s*id|tag\s*id|codice\s*prodotto|cod\.?\s*art\.?|product\s*(?:code|number|no\.?)|catalog(?:ue)?\s*(?:no\.?|number|#)|cat\.?\s*no\.?|part\s*(?:no\.?|number))(?:\s*\/[^:]{1,80})?\s*[:\-–]\s*([A-Za-z0-9_.\-]{2,45})/i
    ], 45);

    let serialOrLot = extractLabeledValue(lines, [
        /(?:n\.?\s*(?:di\s*)?serie|matricola|serial\s*(?:no\.?|number|#)|s\/n|lotto(?:\s*n\.?)?|lot\s*(?:no\.?|number|#)?|batch\s*(?:no\.?|number|#)?)(?:\s*\/[^:]{1,80})?\s*[:\-–]\s*([A-Za-z0-9/_.\-]{2,45})/i
    ], 45);

    let manufacturer = extractLabeledValue(lines, [
        /(?:costruttore|produttore|marca|fabbricante|manufacturer|brand|make|supplier)\s*[:\-–]\s*([^\n|;]{2,60})/i
    ], 60);

    if (!manufacturer) {
        manufacturer = detectKnownIssuerOrBrand(text);
    }
    if (!manufacturer && text && !/\btesto selezionabile\b/i.test(text)) {
        const brandRe = /\b(Hanna\s*Instruments|Fluke|VWR|Thermo\s*Scientific|Duran|Hirschmann|Kern|Ohaus|Gibertini)\b/i;
        const bm = text.match(brandRe) || text.match(/\b(Testo)\b/);
        if (bm) manufacturer = bm[1].trim();
    }

    // Nei CoA/CRM il produttore coincide spesso con l'ente emittente
    if (category === 'crm') {
        if (!issuer && manufacturer) issuer = manufacturer;
        if (!manufacturer && issuer) manufacturer = issuer;
    }

    let model = extractLabeledValue(lines, [
        /(?:modello|model|tipo\s*\/\s*modello|type\s*\/\s*model)\s*[:\-–]\s*([^\n|;]{2,60})/i
    ], 60);

    let name = extractLabeledValue(lines, [
        /(?:oggetto\s*(?:della\s*taratura)?|descrizione(?:\s*strumento|\s*prodotto)?|strumento|denominazione|product\s*name|material\s*name|instrument\s*description|item\s*calibrated|description)(?:\s*\/[^:]{1,80})?\s*[:\-–]\s*([^\n]{3,110})/i
    ], 110);

    // Per soluzioni tampone pH e certificati senza etichetta "Description:", usa il titolo evidente nelle prime righe
    if (!name && category === 'crm') {
        const titleLine = lines.slice(0, 10).find(l =>
            /\b(?:buffer\s*solution|soluzione\s*tampone|certified\s*reference\s*material\s*[-–]|standard\s*solution)\b/i.test(l)
            && !/^soluzione\s*tampone\s*\//i.test(l)
            && l.length <= 90
        );
        if (titleLine) name = titleLine.trim();
    }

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

    // Nei CoA dei CRM molti produttori (es. Agilent, Restek) identificano il certificato con Prodotto + Lotto
    if (!certificateNumber && category === 'crm') {
        if (code && serialOrLot && code !== serialOrLot) {
            certificateNumber = `CoA ${code} / ${serialOrLot}`;
        } else if (serialOrLot) {
            certificateNumber = `CoA ${serialOrLot}`;
        } else if (code) {
            certificateNumber = `CoA ${code}`;
        }
    }

    // Note automatiche di accreditamento se presenti nel documento
    const noteBadges = [];
    if (/\bACCREDIA\b/i.test(text)) noteBadges.push('Accreditato ACCREDIA');
    if (/\bANAB\b/i.test(text)) noteBadges.push('Accreditato ANAB');
    if (/\bA2LA\b/i.test(text)) noteBadges.push('Accreditato A2LA');
    if (/\bISO(?:\/IEC)?\s*17025\b/i.test(text)) noteBadges.push('ISO/IEC 17025');
    if (/\bISO\s*17034\b/i.test(text)) noteBadges.push('ISO 17034');
    if (/\bISO\s*33401\b/i.test(text)) noteBadges.push('ISO 33401');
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
    const u = String(rawUnit).trim().replace(/\s+/g, '');
    if (/^mg\/l$/i.test(u) || /^ppm$/i.test(u)) return 'mg/L';
    if (/^(?:µ|μ|u)g\/l$/i.test(u) || /^ppb$/i.test(u)) return 'µg/L';
    if (/^g\/l$/i.test(u)) return 'g/L';
    if (/^%$/i.test(u) || /^%(?:w\/w|v\/v|m\/m|w\/v)?$/i.test(u)) return '%';
    if (/^mg\/kg$/i.test(u)) return 'mg/kg';
    if (/^(?:µ|μ|u)g\/m[l1k]$/i.test(u)) return 'µg/mL';
    if (/^mg\/m[l1k]$/i.test(u)) return 'mg/mL';
    if (/^ng\/m[l1k]$/i.test(u)) return 'ng/mL';
    if (/^pH$/i.test(u)) return 'pH';
    return 'Altro';
}

// Helper condiviso (retrocompatibile) che restituisce sempre l'array normalizzato dei componenti CRM.
// Se il certificato è un CRM singolo legacy (senza array components), lo converte al volo in 1 componente.
function getNormalizedCrmComponents(metrology) {
    const m = metrology || {};
    if (Array.isArray(m.components) && m.components.length > 0) {
        return m.components
            .filter(c => c && typeof c === 'object')
            .map((c, idx) => ({
                name: String(c.name || '').trim() || `Componente ${idx + 1}`,
                cas: String(c.cas || '').trim(),
                lot: String(c.lot || '').trim(),
                purity: String(c.purity || '').trim(),
                nominalValue: (c.nominalValue !== '' && c.nominalValue !== null && c.nominalValue !== undefined && Number.isFinite(Number(c.nominalValue)))
                    ? Number(c.nominalValue)
                    : null,
                uncertainty: (c.uncertainty !== '' && c.uncertainty !== null && c.uncertainty !== undefined && Number.isFinite(Number(c.uncertainty)))
                    ? Math.abs(Number(c.uncertainty))
                    : null,
                unit: String(c.unit || m.unit || 'mg/L').trim(),
                k: (c.k !== '' && c.k !== null && c.k !== undefined && Number.isFinite(Number(c.k)) && Number(c.k) > 0)
                    ? Number(c.k)
                    : (Number.isFinite(Number(m.k)) && Number(m.k) > 0 ? Number(m.k) : 2)
            }));
    }
    const hasLegacySingle = (m.nominalValue !== null && m.nominalValue !== undefined && m.nominalValue !== '')
        || (m.uncertainty !== null && m.uncertainty !== undefined && m.uncertainty !== '');
    if (hasLegacySingle) {
        return [{
            name: String(m.primaryAnalyteName || 'Componente certificato').trim(),
            cas: '',
            lot: '',
            purity: '',
            nominalValue: (m.nominalValue !== '' && m.nominalValue !== null && m.nominalValue !== undefined && Number.isFinite(Number(m.nominalValue)))
                ? Number(m.nominalValue)
                : null,
            uncertainty: (m.uncertainty !== '' && m.uncertainty !== null && m.uncertainty !== undefined && Number.isFinite(Number(m.uncertainty)))
                ? Math.abs(Number(m.uncertainty))
                : null,
            unit: String(m.unit || 'mg/L').trim(),
            k: Number.isFinite(Number(m.k)) && Number(m.k) > 0 ? Number(m.k) : 2
        }];
    }
    return [];
}

function cleanCrmComponentName(raw) {
    let s = String(raw || '').trim();
    // Rimuove eventuale numero di ordine eluizione iniziale (es. "1  a,a,a-Trifluorotoluene", ma NON "1,2-dichloroethane")
    s = s.replace(/^\d{1,3}\s+(?=[A-Za-z(αβγ])/, '');
    s = s.replace(/^[\u2022•\-–—|:]+\s*/, '').replace(/\s{2,}/g, ' ').trim();
    return s;
}

function isLikelyCrmHeaderOrNoteLine(line) {
    if (!line) return true;
    const t = line.trim();
    if (t.length < 4) return true;
    if (/^(?:component\s+name|compound(?:\s+name)?(?:\s{2,}|$)|analyte(?:\s+name)?(?:\s{2,}|$)|elution(?:\s+order)?(?:\s{2,}|$)|order(?:\s{2,}|$)|certified\s+values|grav\.?\s*conc|expanded\s+uncertainty|page\s*:?\s*\d|pagina\s+\d|matrix\s*:|solvent\s*:|storage\b|expiration\b|description\s*:|product\s+name|product\s+number|catalog\s+no|lot\s+no|lot\s+number|\*)/i.test(t)) {
        return true;
    }
    // Esclude frasi lunghe di note/istruzioni
    if (t.length > 180 && /\.\s+[A-Z]/.test(t)) return true;
    return false;
}

function extractCrmComponents(text, lines, defaultK = 2) {
    const components = [];
    const seenKeys = new Set();

    const numPat = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?)';
    const unitPat = '(mg\\/L|µg\\/L|μg\\/L|ug\\/L|g\\/L|mg\\/kg|µg\\/m[l1k]|μg\\/m[l1k]|ug\\/m[l1k]|mg\\/m[l1k]|ng\\/m[l1k]|%|ppm|ppb)';

    // Pattern A (stile Agilent / LGC / CPAchem): "<Name>  <Conc>  ±  <Unc>  <Unit>  [CAS]  [Lot]"
    const reCompact = new RegExp(`^(.+?)\\s+${numPat}\\s*(?:±|\\+\\/-|\\+-)\\s*${numPat}\\s*${unitPat}(?:\\s+(.*))?$`, 'i');

    // Pattern B (stile Restek / tabellare): "[Order] <Name>  <CAS>  [Lot]  [Purity%]  <Conc> <Unit>  +/- <Unc>"
    const reRestek = new RegExp(`^(?:\\d{1,3}\\s+)?(.+?)\\s+(\\d{2,7}-\\d{2}-\\d)\\s+([A-Za-z0-9._-]{3,25})\\s+(?:(\\d+(?:[.,]\\d+)?%)\\s+)?${numPat}\\s*${unitPat}\\s*(?:±|\\+\\/-|\\+-)\\s*${numPat}(?:\\s*${unitPat})?\\s*$`, 'i');

    // Pattern C (unità ripetuta / prima del ±): "<Name>  [CAS]  <Conc> <Unit>  ±  <Unc> [Unit] [extra]"
    const reUnitBeforePm = new RegExp(`^(.+?)\\s+${numPat}\\s*${unitPat}\\s*(?:±|\\+\\/-|\\+-)\\s*${numPat}(?:\\s*${unitPat})?(?:\\s+(.*))?$`, 'i');

    // Pattern D (tabella con CAS esplicito e due numeri Conc + Unc separati da spazi, senza ±)
    const reTableWithCas = new RegExp(`^(?:\\d{1,3}\\s+)?(.+?)\\s+(\\d{2,7}-\\d{2}-\\d)\\s+(?:[A-Za-z0-9._-]{3,25}\\s+)?${numPat}\\s+${numPat}\\s*${unitPat}(?:\\s+(.*))?$`, 'i');

    const pushComponent = (comp) => {
        const name = cleanCrmComponentName(comp.name);
        if (!name || name.length < 2 || name.length > 110) return;
        if (/^(?:total|note|notes|page|matrix|solvent|storage|temperature|temp|pressure|column|split|inj|det|carrier|purity|cas\b|lot\b)/i.test(name)) return;
        if (comp.nominalValue === null || !Number.isFinite(comp.nominalValue) || comp.nominalValue <= 0) return;
        if (comp.uncertainty !== null && (!Number.isFinite(comp.uncertainty) || comp.uncertainty < 0)) return;
        // Evita di catturare l'intestazione descrittiva tipo "a,a,a-Trifluorotoluene 2000µg/mL, P&T Methanol" senza incertezza
        if (comp.uncertainty === null) return;

        const key = `${name.toLowerCase()}|${comp.cas || ''}|${comp.nominalValue}|${comp.uncertainty}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);

        components.push({
            name,
            cas: comp.cas || '',
            lot: comp.lot || '',
            purity: comp.purity || '',
            nominalValue: cleanPdfNumericValue(comp.nominalValue),
            uncertainty: cleanPdfNumericValue(comp.uncertainty),
            unit: normalizeCrmUnit(comp.unit),
            k: defaultK
        });
    };

    for (const rawLine of lines) {
        if (isLikelyCrmHeaderOrNoteLine(rawLine)) continue;
        const line = rawLine.trim();

        // 1. Prova prima stile Restek (contiene CAS + Lotto + Purezza + Conc + Unit + +/- Unc)
        let m = line.match(reRestek);
        if (m) {
            const conc = parseLocaleFloat(m[5]);
            let unc = parseLocaleFloat(m[7]);
            const unit = normalizeCrmUnit(m[6]);
            if (m[8] === '%' && unit !== '%' && conc !== null && unc !== null) {
                unc = (conc * unc) / 100;
            }
            pushComponent({
                name: m[1],
                cas: m[2],
                lot: m[3],
                purity: m[4] || '',
                nominalValue: conc,
                uncertainty: unc,
                unit
            });
            continue;
        }

        // 2. Prova stile Agilent / LGC / CPAchem ("naphthalene  200.5  ±  1.0  μg/mL  91-20-3  RM10445")
        m = line.match(reCompact);
        if (m) {
            let leftPart = m[1].trim();
            const conc = parseLocaleFloat(m[2]);
            let unc = parseLocaleFloat(m[3]);
            const unit = normalizeCrmUnit(m[4]);
            const tail = (m[5] || '').trim();

            let cas = '';
            let lot = '';
            let purity = '';

            // Controlla se CAS è nella coda (Agilent) o nella parte sinistra (altri produttori)
            const casTail = tail.match(/\b(\d{2,7}-\d{2}-\d)\b/);
            if (casTail) {
                cas = casTail[1];
                const afterCas = tail.slice(tail.indexOf(cas) + cas.length).trim();
                const lotMatch = afterCas.match(/^([A-Za-z0-9._-]{3,25})\b/);
                if (lotMatch) lot = lotMatch[1];
            } else {
                const casLeft = leftPart.match(/\s+(\d{2,7}-\d{2}-\d)\b/);
                if (casLeft) {
                    cas = casLeft[1];
                    leftPart = leftPart.slice(0, leftPart.indexOf(casLeft[0])).trim();
                }
            }
            const purMatch = (tail + ' ' + leftPart).match(/\b(\d+(?:[.,]\d+)?%)\b/);
            if (purMatch) purity = purMatch[1];

            // Evita frasi descrittive dove leftPart ha troppi spazi/parole non chimiche
            const wordCount = leftPart.split(/\s+/).length;
            if (wordCount <= 10 || cas) {
                pushComponent({
                    name: leftPart,
                    cas,
                    lot,
                    purity,
                    nominalValue: conc,
                    uncertainty: unc,
                    unit
                });
                continue;
            }
        }

        // 3. Prova unità prima di ± ("Lead  1000 mg/L  ±  4 mg/L" o "Analyte  CAS  100 µg/mL  ± 1.2 %")
        m = line.match(reUnitBeforePm);
        if (m) {
            let leftPart = m[1].trim();
            const conc = parseLocaleFloat(m[2]);
            const unit = normalizeCrmUnit(m[3]);
            let unc = parseLocaleFloat(m[4]);
            const uncUnit = m[5] ? normalizeCrmUnit(m[5]) : unit;
            const tail = (m[6] || '').trim();
            if (uncUnit === '%' && unit !== '%' && conc !== null && unc !== null) {
                unc = (conc * unc) / 100;
            }
            let cas = '';
            let lot = '';
            const casLeft = leftPart.match(/\s+(\d{2,7}-\d{2}-\d)\b/);
            if (casLeft) {
                cas = casLeft[1];
                leftPart = leftPart.slice(0, leftPart.indexOf(casLeft[0])).trim();
            } else {
                const casTail = tail.match(/\b(\d{2,7}-\d{2}-\d)\b/);
                if (casTail) cas = casTail[1];
            }
            const wordCount = leftPart.split(/\s+/).length;
            if (wordCount <= 10 || cas) {
                pushComponent({
                    name: leftPart,
                    cas,
                    lot,
                    purity: '',
                    nominalValue: conc,
                    uncertainty: unc,
                    unit
                });
                continue;
            }
        }

        // 4. Tabella con CAS esplicito senza simbolo ± ("Analyte  91-20-3  200.0  1.0  µg/mL")
        m = line.match(reTableWithCas);
        if (m) {
            const conc = parseLocaleFloat(m[3]);
            const unc = parseLocaleFloat(m[4]);
            const unit = normalizeCrmUnit(m[5]);
            if (conc !== null && unc !== null && unc <= conc * 0.5) {
                pushComponent({
                    name: m[1],
                    cas: m[2],
                    lot: '',
                    purity: '',
                    nominalValue: conc,
                    uncertainty: unc,
                    unit
                });
            }
        }
    }

    return components;
}

function extractCrmMetrology(text, lines) {
    let nominalValue = null;
    let uncertainty = null;
    let unit = 'mg/L';
    let k = 2;
    let matrix = '';

    // 0. Fattore di copertura k
    const kMatch = text.match(/(?:fattore\s*di\s*copertura|coverage\s*factor(?:\s+of)?)\s*[:=]?\s*(\d+(?:[.,]\d+)?)|\bk\s*=\s*(\d+(?:[.,]\d+)?)/i);
    if (kMatch) {
        const parsedK = parseLocaleFloat(kMatch[1] || kMatch[2]);
        if (parsedK !== null && parsedK > 0 && parsedK <= 10) k = parsedK;
    }

    // 1. Estrai eventuale tabella multi-componente (anche 1, 20, 40+ analiti)
    const components = extractCrmComponents(text, lines, k);
    if (components.length > 0) {
        nominalValue = components[0].nominalValue;
        uncertainty = components[0].uncertainty;
        unit = components[0].unit || 'mg/L';
    }

    // 2. Fallback singolo componente se nessuna riga tabellare è stata trovata
    const numPat = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?)';
    const unitGroup = '(mg\\/L|µg\\/L|μg\\/L|ug\\/L|g\\/L|mg\\/kg|µg\\/m[l1k]|μg\\/m[l1k]|ug\\/m[l1k]|mg\\/m[l1k]|ng\\/m[l1k]|pH|%|ppm|ppb)';
    const pairRe = new RegExp(`${numPat}\\s*(?:±|\\+\\/-|\\+-)\\s*${numPat}\\s*${unitGroup}`, 'i');
    const priorityLines = lines.filter(l => /(?:certificat|concentraz|valore|value|conc\.?|titolo|purity|purezza|assay|standard|actual)/i.test(l));
    const searchOrder = [...priorityLines, ...lines];

    const looksLikePhBuffer = /\b(?:buffer\s*solution|soluzione\s*tampone|pufferl[öo]sung)\b.*\bpH\b|\bpH\s+\d+(?:[.,]\d+)?\s*[–\-]\s*\d+(?:[.,]\d+)?/i.test(text);

    if (nominalValue === null) {
        for (const line of searchOrder) {
            const m = line.match(pairRe);
            if (m) {
                nominalValue = parseLocaleFloat(m[1]);
                uncertainty = parseLocaleFloat(m[2]);
                unit = normalizeCrmUnit(m[3]);
                break;
            }
        }
    }

    if (nominalValue === null) {
        const pairRepRe = new RegExp(`${numPat}\\s*${unitGroup}\\s*(?:±|\\+\\/-|\\+-)\\s*${numPat}\\s*${unitGroup}?`, 'i');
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

    if (nominalValue === null) {
        const valRe = new RegExp(`(?:valore\\s*certificato|concentrazione\\s*certificata|certified\\s*(?:value|concentration)|valore\\s*nominale|nominal\\s*(?:value|concentration)|actual\\s*value|valore\\s*riscontrato)(?:\\s*\\/[^:]{1,80})?\\s*[:\\-–]?\\s*${numPat}\\s*${unitGroup}?`, 'i');
        for (const line of lines) {
            const m = line.match(valRe);
            if (m) {
                nominalValue = parseLocaleFloat(m[1]);
                if (m[2]) unit = normalizeCrmUnit(m[2]);
                else if (looksLikePhBuffer) unit = 'pH';
                break;
            }
        }
    }

    if (uncertainty === null) {
        const uncRe = new RegExp(`(?:incertezza(?:\\s*estesa)?|expanded\\s*uncertainty|uncertainty|accuracy|accuratezza)(?:\\s*\\/[^:]{1,80})?\\s*[:\\-–]?\\s*(?:±|\\+\\/-)?\\s*${numPat}\\s*${unitGroup}?`, 'i');
        for (const line of lines) {
            const m = line.match(uncRe);
            if (m) {
                const rawUnc = parseLocaleFloat(m[1]);
                if (rawUnc !== null && m[2] === '%' && unit !== '%' && nominalValue !== null) {
                    uncertainty = cleanPdfNumericValue((nominalValue * rawUnc) / 100);
                } else {
                    uncertainty = rawUnc;
                }
                break;
            }
        }
    }

    if (nominalValue !== null && looksLikePhBuffer && unit === 'mg/L') {
        unit = 'pH';
    }

    // 3. Matrice / Solvente
    matrix = extractLabeledValue(lines, [
        /(?:matrice|matrix|solvente|solvent|diluente|diluent|mezzo)\s*[:\-–]\s*([^\n|;]{2,80})/i
    ], 80);

    return { nominalValue, uncertainty, unit, k, matrix, components };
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
        const comps = typeof getNormalizedCrmComponents === 'function' ? getNormalizedCrmComponents(m) : [];
        if (comps.length > 1) {
            found.push(`${comps.length} componenti certificati`);
        } else {
            if (m.nominalValue !== null && m.nominalValue !== undefined) found.push('Valore certificato');
            if (m.uncertainty !== null && m.uncertainty !== undefined) found.push('Incertezza CRM');
        }
        if (m.matrix) found.push('Matrice / Solvente');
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
    const common = extractCommonCertificateMetadata(plainText, lines, fileName, category);
    const metrology = extractMetrologyForCategory(category, plainText, lines);

    const parsed = {
        category,
        detectedCategory: detection.category,
        detectionConfidence: detection.confidence,
        instrumentType: category === 'instrument' ? detection.instrumentType : '',
        ...common,
        sourceFileName: fileName,
        sourceFileHash: extractedPdf.fileHash || '',
        metrology,
        pageCount: extractedPdf.pageCount || 0,
        isLikelyScanned: Boolean(extractedPdf.isLikelyScanned),
        usedPuaDecoder: Boolean(extractedPdf.usedPuaDecoder),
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

function isPlaceholderCertNumber(certNum) {
    const t = normalizeMatchToken(certNum);
    return !t || t === 'dacompletare' || t === 'senzanumero' || t === 'nd' || t === 'na';
}

// Doppio controllo anti-duplicati per evitare di importare due volte lo stesso certificato:
// 1. Impronta digitale esatta del file PDF (SHA-256) — funziona anche se il file viene rinominato.
// 2. Chiave logica del certificato (N. Certificato + Lotto/Matricola/Codice/Emittente/Data, o Prodotto+Lotto+Scadenza per CRM).
function findDuplicateAtlasCertificate(candidate, assets) {
    if (!candidate || !Array.isArray(assets) || assets.length === 0) return null;

    const candHash = String(candidate.sourceFileHash || '').trim().toLowerCase();
    const candCertNorm = normalizeMatchToken(candidate.certificateNumber);
    const candCertValid = !isPlaceholderCertNumber(candidate.certificateNumber);
    const candSerialNorm = normalizeMatchToken(candidate.serialOrLot);
    const candCodeNorm = normalizeMatchToken(candidate.code);
    const candIssuerNorm = normalizeMatchToken(candidate.issuer);
    const candIssueDate = String(candidate.issueDate || '').trim();
    const candExpiryDate = String(candidate.expiryDate || '').trim();
    const candFileNorm = String(candidate.sourceFileName || '').trim().toLowerCase();
    const candCategory = candidate.category || '';

    // 1. Controllo prioritario: impronta digitale identica del file PDF
    if (candHash && candHash.length >= 16) {
        for (const asset of assets) {
            for (const cert of (asset.certificates || [])) {
                const existingHash = String(cert.sourceFileHash || '').trim().toLowerCase();
                if (existingHash && existingHash === candHash) {
                    return {
                        isDuplicate: true,
                        matchType: 'file_hash',
                        confidence: 'certa',
                        asset,
                        cert,
                        reason: `Identico file PDF già importato nella scheda "${asset.code}" (cert. ${cert.certificateNumber || '-'}, emesso il ${cert.issueDate || '-'}).`
                    };
                }
            }
        }
    }

    // 2. Controllo logico sui metadati del certificato
    for (const asset of assets) {
        const assetCodeNorm = normalizeMatchToken(asset.code);
        const assetSerialNorm = normalizeMatchToken(asset.serialOrLot);
        const sameCategory = !candCategory || asset.category === candCategory;

        for (const cert of (asset.certificates || [])) {
            const certNumNorm = normalizeMatchToken(cert.certificateNumber);
            const certIssuerNorm = normalizeMatchToken(cert.issuer);
            const certIssue = String(cert.issueDate || '').trim();
            const certExpiry = String(cert.expiryDate || '').trim();
            const certFileNorm = String(cert.sourceFileName || '').trim().toLowerCase();

            // 2a. Stesso Numero Certificato (reale, non placeholder) + almeno un elemento coerente (stessa scheda/lotto/data/emittente)
            if (candCertValid && certNumNorm && candCertNorm === certNumNorm) {
                const sameCodeOrSerial = (candCodeNorm && assetCodeNorm && candCodeNorm === assetCodeNorm)
                    || (candSerialNorm && assetSerialNorm && candSerialNorm === assetSerialNorm);
                const sameDate = Boolean(candIssueDate && certIssue && candIssueDate === certIssue);
                const sameIssuer = Boolean(candIssuerNorm && certIssuerNorm && (candIssuerNorm === certIssuerNorm || candIssuerNorm.includes(certIssuerNorm) || certIssuerNorm.includes(candIssuerNorm)));
                if (sameCodeOrSerial || sameDate || (sameCategory && sameIssuer)) {
                    return {
                        isDuplicate: true,
                        matchType: 'cert_number',
                        confidence: 'alta',
                        asset,
                        cert,
                        reason: `Certificato n. "${cert.certificateNumber}" già presente nella scheda "${asset.code}" (emesso il ${cert.issueDate || '-'}).`
                    };
                }
            }

            // 2b. Per i CRM: stesso Codice Prodotto + stesso Lotto + stessa Scadenza (anche se il numero CoA fosse formattato diversamente)
            if (sameCategory && asset.category === 'crm' && candCodeNorm && assetCodeNorm === candCodeNorm
                && candSerialNorm && assetSerialNorm === candSerialNorm
                && candExpiryDate && certExpiry && candExpiryDate === certExpiry) {
                return {
                    isDuplicate: true,
                    matchType: 'crm_lot',
                    confidence: 'alta',
                    asset,
                    cert,
                    reason: `CRM "${asset.code}" con lotto "${asset.serialOrLot}" e scadenza ${cert.expiryDate} già presente in Atlante (cert. ${cert.certificateNumber || '-'}).`
                };
            }

            // 2c. Stesso identico nome file PDF + stessa data emissione (copre eventuali certificati salvati prima dell'impronta SHA-256)
            if (candFileNorm && certFileNorm && candFileNorm === certFileNorm && candIssueDate && certIssue && candIssueDate === certIssue) {
                return {
                    isDuplicate: true,
                    matchType: 'filename_date',
                    confidence: 'alta',
                    asset,
                    cert,
                    reason: `File "${cert.sourceFileName}" con data emissione ${cert.issueDate} già presente nella scheda "${asset.code}".`
                };
            }
        }
    }

    return null;
}

// Controlla se un file nella coda di importazione massiva è duplicato di un altro file precedente dello stesso blocco
function findDuplicateInBatchQueue(candidate, previousItems) {
    if (!candidate || !Array.isArray(previousItems) || previousItems.length === 0) return null;
    const candHash = String(candidate.sourceFileHash || '').trim().toLowerCase();
    const candCertNorm = normalizeMatchToken(candidate.certificateNumber);
    const candCertValid = !isPlaceholderCertNumber(candidate.certificateNumber);
    const candCodeNorm = normalizeMatchToken(candidate.code);
    const candSerialNorm = normalizeMatchToken(candidate.serialOrLot);
    const candIssue = String(candidate.issueDate || '').trim();

    for (const prev of previousItems) {
        if (!prev || prev.status === 'error') continue;
        const pHash = String(prev.sourceFileHash || '').trim().toLowerCase();
        if (candHash && pHash && candHash === pHash) {
            return {
                isDuplicate: true,
                matchType: 'batch_file_hash',
                otherFileName: prev.sourceFileName || prev.fileName || 'altro file',
                reason: `Copia identica del file "${prev.sourceFileName || prev.fileName}" già presente in questo blocco.`
            };
        }
        const pCertNorm = normalizeMatchToken(prev.certificateNumber);
        if (candCertValid && pCertNorm && candCertNorm === pCertNorm) {
            const pCodeNorm = normalizeMatchToken(prev.code);
            const pSerialNorm = normalizeMatchToken(prev.serialOrLot);
            const pIssue = String(prev.issueDate || '').trim();
            if ((candCodeNorm && candCodeNorm === pCodeNorm) || (candSerialNorm && candSerialNorm === pSerialNorm) || (candIssue && candIssue === pIssue)) {
                return {
                    isDuplicate: true,
                    matchType: 'batch_cert_number',
                    otherFileName: prev.sourceFileName || prev.fileName || 'altro file',
                    reason: `Stesso certificato ("${candidate.certificateNumber}") già presente nel file "${prev.sourceFileName || prev.fileName}" di questo blocco.`
                };
            }
        }
    }
    return null;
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
