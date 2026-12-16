// =================================================================================
// MOTORE DI VALIDAZIONE ED ESPORTAZIONE VERBALE (PDF / WORD)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E1)
// =================================================================================

// =================================================================================
// --- MODULAR VALIDATION ENGINE ---
// =================================================================================

const VALIDATION_EXCEL_WORKBOOK_NAME = 'VALIDAZIONE_DOPPIO_CALCOLO.xlsx';

function getValidationExecutor(type) {
    const executors = {
        'regression': executeRegressionValidation,
        'shapiro-wilk': executeShapiroWilkValidation,
        'huber-mad': executeHuberMadValidation,
        'grubbs': executeGrubbsValidation,
        'dixon': executeDixonValidation,
        'descriptive-stats': executeDescriptiveStatsValidation,
        'response-factor': executeResponseFactorValidation,
        'sst-analysis': executeSSTValidation,
        'treatment-dilution': executeTreatmentValidation,
        'expanded-uncertainty': executeExtendedUncertaintyValidation,
        'welch-satterthwaite': executeWelchSatterthwaiteValidation,
        'matrix-spike': executeMatrixSpikeValidation,
        'treatment-extraction-concentration': executeExtractionConcentrationValidation,
        'calibration-solution': executeCalibrationSolutionValidation,
        'guaranteed-uncertainty': executeGuaranteedUncertaintyValidation,
        'regression-icv': executeRegressionIcvValidation,
        'descriptive-stats-recovery': executeDescriptiveStatsRecoveryValidation,
        'sst-raw-weights': executeSstRawWeightsValidation
    };
    return executors[type] || null;
}

function runValidationTestCase(testCase) {
    if (!testCase) {
        return { error: "Caso di test non trovato." };
    }
    const executor = getValidationExecutor(testCase.type);
    if (!executor) {
        return { error: `Tipo di test '${testCase.type}' non supportato.` };
    }
    const baseMeta = {
        testId: testCase.id,
        testName: testCase.name,
        category: testCase.category || 'Generale',
        sourceType: testCase.sourceType || 'synthetic',
        reference: testCase.reference || '',
        excelSheet: testCase.excelSheet || ''
    };
    try {
        const result = executor(testCase);
        if (!result || result.error) {
            return {
                ...baseMeta,
                allPassed: false,
                error: result ? result.error : 'Risultato non valido.'
            };
        }
        return {
            ...result,
            ...baseMeta,
            passCondition: result.passCondition || testCase.passCondition || ''
        };
    } catch (e) {
        console.error(`Errore durante l'esecuzione del test di validazione '${testCase.id}':`, e);
        return {
            ...baseMeta,
            allPassed: false,
            error: e.message
        };
    }
}

function runAllValidationTests() {
    const results = VALIDATION_TEST_CASES.map(testCase => runValidationTestCase(testCase));
    const passedCount = results.filter(r => r.allPassed && !r.error).length;
    return {
        timestamp: new Date().toISOString(),
        appVersion: appState.version,
        total: results.length,
        passed: passedCount,
        failed: results.length - passedCount,
        allPassed: passedCount === results.length,
        results
    };
}

function actionRunValidationTest() {
    const testId = appState.validation.selectedTestId;
    if (!testId) return;

    const testCase = VALIDATION_TEST_CASES.find(t => t.id === testId);
    if (!testCase) {
        console.error("Test case not found!");
        appState.validation.results = { error: "Caso di test non trovato." };
        render();
        return;
    }

    appState.validation.results = runValidationTestCase(testCase);
    render();
}

function actionRunAllValidationTests() {
    appState.validation.suiteResults = runAllValidationTests();
    render();
}

function getValidationSourceLabel(sourceType) {
    return sourceType === 'normative' ? 'Norma / Guida pubblicata' : 'Test sintetico interno';
}

function formatValidationInputValue(value) {
    if (Array.isArray(value)) {
        if (value.length > 0 && typeof value[0] === 'object' && value[0] !== null) {
            return value.map(item => {
                if ('name' in item && 'value' in item && 'dof' in item) {
                    const dofStr = (item.dof === Infinity) ? 'Infinito' : item.dof;
                    return `${item.name}: ${item.value} (v=${dofStr})`;
                }
                if ('m0' in item && 'm1' in item) {
                    return `m0=${item.m0} g / m1=${item.m1} g`;
                }
                return JSON.stringify(item);
            }).join('; ');
        }
        return `[${value.join(', ')}]`;
    }
    if (typeof value === 'object' && value !== null) {
        return JSON.stringify(value);
    }
    if (value === Infinity) {
        return 'Infinito';
    }
    return String(value);
}

function formatValidationInputsText(inputs) {
    if (!inputs || typeof inputs !== 'object') return [];
    return Object.entries(inputs).map(([key, value]) => `${key}: ${formatValidationInputValue(value)}`);
}

function sanitizePdfText(text) {
    return String(text ?? '')
        .replace(/≤/g, '<=')
        .replace(/≥/g, '>=')
        .replace(/α/g, 'alpha')
        .replace(/β/g, 'beta')
        .replace(/ν/g, 'v')
        .replace(/²/g, '^2')
        .replace(/[•—–]/g, '-');
}

function buildValidationReportFileName(suiteResult, ext) {
    const dt = new Date(suiteResult.timestamp);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const safeVersion = String(suiteResult.appVersion || '1.0').replace(/[^a-zA-Z0-9._-]/g, '_');
    return `Verbale_Validazione_v${safeVersion}_${yyyy}${mm}${dd}.${ext}`;
}

function exportValidationReportPdf(suiteResult) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        throw new Error('Libreria jsPDF non disponibile. Verifica la connessione internet o ricarica la pagina.');
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pageWidth = 182;
    const pageHeight = 278;
    let yPos = 18;

    const ensureSpace = (needed) => {
        if (yPos + needed > pageHeight) {
            doc.addPage();
            yPos = 18;
        }
    };

    const executedAt = new Date(suiteResult.timestamp).toLocaleString('it-IT', {
        dateStyle: 'short',
        timeStyle: 'medium'
    });
    const normativeCount = suiteResult.results.filter(r => r.sourceType === 'normative').length;
    const syntheticCount = suiteResult.results.length - normativeCount;
    const overallStatus = suiteResult.allPassed ? 'CONFORME' : 'NON CONFORME';

    // Intestazione formale
    doc.setFontSize(16);
    doc.setTextColor(25, 25, 25);
    doc.text(sanitizePdfText('Verbale di Validazione degli Algoritmi di Calcolo'), 14, yPos);
    yPos += 7;

    doc.setFontSize(10);
    doc.setTextColor(90, 90, 90);
    doc.text(sanitizePdfText(`Applicazione: MethodPrestations (UncCalib Web) - Versione v${suiteResult.appVersion}`), 14, yPos);
    yPos += 5;
    doc.text(sanitizePdfText(`Data e ora esecuzione: ${executedAt}`), 14, yPos);
    yPos += 5;

    doc.setFontSize(11);
    if (suiteResult.allPassed) {
        doc.setTextColor(22, 101, 52);
    } else {
        doc.setTextColor(185, 28, 28);
    }
    doc.text(sanitizePdfText(`Esito complessivo: ${overallStatus} (${suiteResult.passed}/${suiteResult.total} test superati)`), 14, yPos);
    yPos += 6;

    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const introLines = doc.splitTextToSize(
        sanitizePdfText(`La batteria di verifica comprende ${normativeCount} casi tratti da norme/guide pubblicate e ${syntheticCount} casi sintetici interni di controllo. Tutti i test vengono eseguiti utilizzando direttamente le funzioni di calcolo dell'applicazione e sono affiancati dal foglio Excel indipendente di doppio calcolo ${VALIDATION_EXCEL_WORKBOOK_NAME} (una scheda con formule vive per ciascun test).`),
        pageWidth
    );
    doc.text(introLines, 14, yPos);
    yPos += (introLines.length * 4.5) + 4;

    // Tabella riepilogativa
    doc.setFontSize(12);
    doc.setTextColor(25, 25, 25);
    doc.text('1. Riepilogo Generale della Batteria di Test', 14, yPos);
    yPos += 4;

    const summaryRows = suiteResult.results.map((res, idx) => [
        String(idx + 1),
        sanitizePdfText(res.testName),
        sanitizePdfText(res.category || '-'),
        sanitizePdfText(getValidationSourceLabel(res.sourceType)),
        sanitizePdfText(res.excelSheet || '-'),
        res.allPassed && !res.error ? 'SUPERATO' : (res.error ? 'ERRORE' : 'FALLITO')
    ]);

    doc.autoTable({
        startY: yPos,
        head: [['#', 'Test di Validazione', 'Categoria', 'Origine', 'Scheda Excel', 'Esito']],
        body: summaryRows,
        theme: 'grid',
        headStyles: { fillColor: [55, 65, 81], fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 1.8 },
        columnStyles: {
            0: { cellWidth: 8, halign: 'center' },
            2: { cellWidth: 24 },
            3: { cellWidth: 28 },
            4: { cellWidth: 34 },
            5: { cellWidth: 19, halign: 'center' }
        },
        margin: { left: 14, right: 14 }
    });
    yPos = doc.autoTable.previous.finalY + 10;

    // Dettaglio di ciascun test
    ensureSpace(16);
    doc.setFontSize(12);
    doc.setTextColor(25, 25, 25);
    doc.text('2. Dettaglio dei Singoli Test Eseguiti', 14, yPos);
    yPos += 7;

    suiteResult.results.forEach((res, idx) => {
        ensureSpace(35);
        doc.setFontSize(10.5);
        doc.setTextColor(30, 41, 59);
        const testStatus = res.allPassed && !res.error ? 'SUPERATO' : (res.error ? 'ERRORE' : 'FALLITO');
        const titleLines = doc.splitTextToSize(sanitizePdfText(`${idx + 1}. ${res.testName} [${testStatus}]`), pageWidth);
        doc.text(titleLines, 14, yPos);
        yPos += (titleLines.length * 4.8);

        doc.setFontSize(8.5);
        doc.setTextColor(80, 80, 80);
        const metaLines = doc.splitTextToSize(
            sanitizePdfText(`Categoria: ${res.category || '-'} | Origine: ${getValidationSourceLabel(res.sourceType)} | Riferimento: ${res.reference || '-'}`),
            pageWidth
        );
        doc.text(metaLines, 14, yPos);
        yPos += (metaLines.length * 4) + 1;

        if (res.excelSheet) {
            const excelLines = doc.splitTextToSize(
                sanitizePdfText(`Verifica indipendente Excel: ${VALIDATION_EXCEL_WORKBOOK_NAME} -> scheda ${res.excelSheet}`),
                pageWidth
            );
            doc.text(excelLines, 14, yPos);
            yPos += (excelLines.length * 4) + 1;
        }

        if (res.passCondition) {
            const condLines = doc.splitTextToSize(sanitizePdfText(`Criterio di accettabilità: ${res.passCondition}`), pageWidth);
            doc.text(condLines, 14, yPos);
            yPos += (condLines.length * 4) + 1;
        }

        const inputLines = formatValidationInputsText(res.inputs);
        if (inputLines.length > 0) {
            const formattedInput = doc.splitTextToSize(sanitizePdfText(`Input: ${inputLines.join(' ; ')}`), pageWidth);
            ensureSpace(formattedInput.length * 4 + 8);
            doc.text(formattedInput, 14, yPos);
            yPos += (formattedInput.length * 4) + 2;
        }

        if (res.error) {
            doc.setTextColor(185, 28, 28);
            const errLines = doc.splitTextToSize(sanitizePdfText(`Errore: ${res.error}`), pageWidth);
            doc.text(errLines, 14, yPos);
            yPos += (errLines.length * 4) + 6;
            return;
        }

        const compRows = Object.entries(res.comparison || {}).map(([key, item]) => [
            sanitizePdfText(key.replace(/_/g, ' ')),
            sanitizePdfText(item.calculated),
            sanitizePdfText(item.expected),
            typeof item.difference === 'number' && !isNaN(item.difference) ? item.difference.toExponential(2) : 'N/A',
            item.pass ? 'PASS' : 'FAIL'
        ]);

        if (compRows.length > 0) {
            ensureSpace(22);
            doc.autoTable({
                startY: yPos,
                head: [['Parametro', 'Valore Calcolato', 'Valore Atteso', 'Scarto Assoluto', 'Esito']],
                body: compRows,
                theme: 'grid',
                headStyles: { fillColor: [75, 85, 99], fontSize: 8 },
                styles: { fontSize: 8, cellPadding: 1.8 },
                columnStyles: {
                    1: { halign: 'right' },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'center', cellWidth: 18 }
                },
                margin: { left: 14, right: 14 }
            });
            yPos = doc.autoTable.previous.finalY + 8;
        }
    });

    // Blocco firma verifica
    ensureSpace(28);
    yPos += 4;
    doc.setDrawColor(180, 180, 180);
    doc.line(14, yPos, 196, yPos);
    yPos += 7;
    doc.setFontSize(9.5);
    doc.setTextColor(40, 40, 40);
    doc.text('Verifica e Approvazione (Uso Laboratorio / Audit)', 14, yPos);
    yPos += 8;
    doc.setFontSize(9);
    doc.text('Verificato da: _________________________________   Data: ______________   Firma: _______________________', 14, yPos);

    doc.save(buildValidationReportFileName(suiteResult, 'pdf'));
}

async function exportValidationReportDocx(suiteResult) {
    if (typeof docx === 'undefined') {
        throw new Error('Libreria Word (docx) non disponibile.');
    }
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableCell, TableRow, WidthType } = docx;

    const executedAt = new Date(suiteResult.timestamp).toLocaleString('it-IT', {
        dateStyle: 'short',
        timeStyle: 'medium'
    });
    const normativeCount = suiteResult.results.filter(r => r.sourceType === 'normative').length;
    const syntheticCount = suiteResult.results.length - normativeCount;
    const overallStatus = suiteResult.allPassed ? 'CONFORME' : 'NON CONFORME';

    const makeTable = (headers, rows) => {
        const tableRows = [
            new TableRow({
                children: headers.map(h => new TableCell({
                    children: [new Paragraph({ children: [new TextRun({ text: String(h), bold: true })] })]
                })),
                tableHeader: true
            }),
            ...rows.map(row => new TableRow({
                children: row.map(cell => new TableCell({
                    children: [new Paragraph(String(cell ?? ''))]
                }))
            }))
        ];
        return new Table({ rows: tableRows, width: { size: 100, type: WidthType.PERCENTAGE } });
    };

    const children = [
        new Paragraph({ text: 'Verbale di Validazione degli Algoritmi di Calcolo', heading: HeadingLevel.TITLE }),
        new Paragraph({
            children: [
                new TextRun({ text: 'Applicazione: ', bold: true }),
                new TextRun(`MethodPrestations (UncCalib Web) — Versione v${suiteResult.appVersion}`)
            ]
        }),
        new Paragraph({
            children: [
                new TextRun({ text: 'Data e ora esecuzione: ', bold: true }),
                new TextRun(executedAt)
            ]
        }),
        new Paragraph({
            children: [
                new TextRun({ text: 'Esito complessivo: ', bold: true }),
                new TextRun({ text: `${overallStatus} (${suiteResult.passed}/${suiteResult.total} test superati)`, bold: true })
            ]
        }),
        new Paragraph(`Composizione batteria: ${normativeCount} test da norme/guide pubblicate e ${syntheticCount} test sintetici interni. Tutti i test eseguono direttamente le funzioni di calcolo reali dell'applicazione e sono affiancati dal foglio Excel indipendente di doppio calcolo ${VALIDATION_EXCEL_WORKBOOK_NAME} (una scheda con formule vive per ciascun test).`),
        new Paragraph(''),
        new Paragraph({ text: '1. Riepilogo Generale della Batteria di Test', heading: HeadingLevel.HEADING_1 }),
        makeTable(
            ['#', 'Test di Validazione', 'Categoria', 'Origine', 'Scheda Excel', 'Esito'],
            suiteResult.results.map((res, idx) => [
                String(idx + 1),
                res.testName,
                res.category || '-',
                getValidationSourceLabel(res.sourceType),
                res.excelSheet || '-',
                res.allPassed && !res.error ? 'SUPERATO' : (res.error ? 'ERRORE' : 'FALLITO')
            ])
        ),
        new Paragraph(''),
        new Paragraph({ text: '2. Dettaglio dei Singoli Test Eseguiti', heading: HeadingLevel.HEADING_1 })
    ];

    suiteResult.results.forEach((res, idx) => {
        const testStatus = res.allPassed && !res.error ? 'SUPERATO' : (res.error ? 'ERRORE' : 'FALLITO');
        children.push(new Paragraph({ text: `${idx + 1}. ${res.testName} [${testStatus}]`, heading: HeadingLevel.HEADING_2 }));
        children.push(new Paragraph({
            children: [
                new TextRun({ text: 'Categoria: ', bold: true }),
                new TextRun(`${res.category || '-'}  |  `),
                new TextRun({ text: 'Origine: ', bold: true }),
                new TextRun(`${getValidationSourceLabel(res.sourceType)}`)
            ]
        }));
        children.push(new Paragraph({
            children: [
                new TextRun({ text: 'Riferimento: ', bold: true }),
                new TextRun(res.reference || '-')
            ]
        }));
        if (res.excelSheet) {
            children.push(new Paragraph({
                children: [
                    new TextRun({ text: 'Verifica indipendente Excel: ', bold: true }),
                    new TextRun(`${VALIDATION_EXCEL_WORKBOOK_NAME} -> scheda ${res.excelSheet}`)
                ]
            }));
        }
        if (res.passCondition) {
            children.push(new Paragraph({
                children: [
                    new TextRun({ text: 'Criterio di accettabilità: ', bold: true }),
                    new TextRun(res.passCondition)
                ]
            }));
        }

        const inputLines = formatValidationInputsText(res.inputs);
        if (inputLines.length > 0) {
            children.push(new Paragraph({
                children: [
                    new TextRun({ text: 'Dati di Input: ', bold: true }),
                    new TextRun(inputLines.join(' ; '))
                ]
            }));
        }

        if (res.error) {
            children.push(new Paragraph({ children: [new TextRun({ text: `Errore: ${res.error}`, bold: true })] }));
        } else {
            const compRows = Object.entries(res.comparison || {}).map(([key, item]) => [
                key.replace(/_/g, ' '),
                String(item.calculated),
                String(item.expected),
                typeof item.difference === 'number' && !isNaN(item.difference) ? item.difference.toExponential(2) : 'N/A',
                item.pass ? 'PASS' : 'FAIL'
            ]);
            if (compRows.length > 0) {
                children.push(makeTable(['Parametro', 'Valore Calcolato', 'Valore Atteso', 'Scarto Assoluto', 'Esito'], compRows));
            }
        }
        children.push(new Paragraph(''));
    });

    children.push(new Paragraph({ text: '3. Verifica e Approvazione', heading: HeadingLevel.HEADING_1 }));
    children.push(new Paragraph('Verificato da: _________________________________   Data: ______________   Firma: _______________________'));

    const doc = new Document({ sections: [{ children }] });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildValidationReportFileName(suiteResult, 'docx');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

async function actionExportValidationReport(format) {
    if (!appState.validation.suiteResults) {
        actionRunAllValidationTests();
    }
    const suiteResult = appState.validation.suiteResults;
    if (!suiteResult || !Array.isArray(suiteResult.results) || suiteResult.results.length === 0) {
        showToast('Nessun risultato di validazione disponibile da esportare.', 'warning');
        return;
    }

    try {
        if (format === 'pdf') {
            exportValidationReportPdf(suiteResult);
            showToast('Verbale di validazione (PDF) esportato con successo.', 'success');
        } else if (format === 'docx') {
            await exportValidationReportDocx(suiteResult);
            showToast('Verbale di validazione (Word) esportato con successo.', 'success');
        }
    } catch (e) {
        console.error(`Errore durante l'esportazione del verbale di validazione (${format}):`, e);
        showToast(`Si è verificato un errore durante la generazione del verbale (${format}): ${e.message}`, 'error');
    }
}

function executeDixonValidation(testCase) {
    const { data, suspect_value } = testCase.inputs;
    const { expectedResults } = testCase;

    const dixonDetails = calculateDixonsTestDetails(data);
    if (dixonDetails.error) {
        return { error: dixonDetails.error };
    }

    const { n, sortedValues, q_min, q_max, q_crit_005, formulaType, outliers } = dixonDetails;
    let q_calculated;
    if (suspect_value === sortedValues[0]) {
        q_calculated = q_min;
    } else if (suspect_value === sortedValues[n - 1]) {
        q_calculated = q_max;
    } else {
        return { error: `Il valore sospetto (${suspect_value}) non è né il minimo né il massimo dei dati.` };
    }

    const criticalValue = q_crit_005;
    const comparison = {};
    let allTestsPassed = true;

    // 1. Verifica Q Calcolato
    const expectedQ = expectedResults.Q_calculated;
    const qRelDiff = Math.abs((q_calculated - expectedQ) / expectedQ);
    const qPass = qRelDiff <= 0.01;
    if (!qPass) allTestsPassed = false;
    comparison['Q Calcolato'] = {
        calculated: q_calculated.toPrecision(4),
        expected: expectedQ.toPrecision(4),
        pass: qPass,
        difference: q_calculated - expectedQ
    };

    // 2. Verifica Q Critico
    const expectedCriticalQ = expectedResults.Q_critical;
    const criticalQPass = criticalValue === expectedCriticalQ;
    if (!criticalQPass) allTestsPassed = false;
    comparison['Q Critico (α=0.05)'] = {
        calculated: criticalValue.toString(),
        expected: expectedCriticalQ.toString(),
        pass: criticalQPass,
        difference: criticalValue - expectedCriticalQ
    };

    // 3. Verifica il risultato reale del test di Dixon
    const isOutlier = outliers.some(o => o.value === suspect_value);
    const expectedIsOutlier = expectedResults.is_outlier;
    const outlierPass = isOutlier === expectedIsOutlier;
    if (!outlierPass) allTestsPassed = false;
    comparison['È Outlier'] = {
        calculated: isOutlier.toString(),
        expected: expectedIsOutlier.toString(),
        pass: outlierPass,
        difference: NaN
    };

    const calculationSteps = [
        {
            step: "Ordinamento Dati",
            formula: "-",
            value: sortedValues.join(", "),
            notes: "Dati ordinati in modo crescente"
        },
        {
            step: `Statistica Q (${formulaType})`,
            formula: "Calcolata da calculateDixonsTestDetails",
            value: q_calculated.toFixed(4),
            notes: `Calcolato per \\(x_{sospetto}=${suspect_value}\\) con \\(n=${n}\\)`
        },
        {
            step: "Valore Critico Q (5%)",
            formula: "-",
            value: criticalValue.toString(),
            notes: `Per \\(n=${n}\\)`
        },
        {
            step: "Confronto",
            formula: "$$Q_{calc} > Q_{crit}$$",
            value: isOutlier ? "Outlier" : "Non outlier"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: { data: data, suspect_value: suspect_value },
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeDescriptiveStatsValidation(testCase) {
    const { data } = testCase.inputs;
    const { expectedResults } = testCase;

    if (data.length < 2) {
        return { error: `Sono necessari almeno 2 dati per calcolare la deviazione standard.` };
    }

    const stats = calculateDescriptiveStatistics(data);
    const comparison = {};
    let allTestsPassed = true;

    // 1. Verifica Media
    const calculatedMean = stats.mean;
    const expectedMean = expectedResults.mean;
    const meanRelDiff = Math.abs((calculatedMean - expectedMean) / expectedMean);
    const meanPass = meanRelDiff <= 0.01;
    if (!meanPass) allTestsPassed = false;
    comparison['Media'] = {
        calculated: calculatedMean.toPrecision(5),
        expected: expectedMean.toPrecision(5),
        pass: meanPass,
        difference: calculatedMean - expectedMean
    };

    // 2. Verifica Deviazione Standard
    const calculatedStdDev = stats.stdDev;
    const expectedStdDev = expectedResults.std_dev;
    const stdDevRelDiff = Math.abs((calculatedStdDev - expectedStdDev) / expectedStdDev);
    const stdDevPass = stdDevRelDiff <= 0.01;
    if (!stdDevPass) allTestsPassed = false;
    comparison['Deviazione Standard (s)'] = {
        calculated: calculatedStdDev.toPrecision(4),
        expected: expectedStdDev.toPrecision(4),
        pass: stdDevPass,
        difference: calculatedStdDev - expectedStdDev
    };

    // 3. Verifica Limite di Ripetibilità (r)
    const calculatedRepeatability = stats.repeatability_limit_r;
    const expectedRepeatability = expectedResults.repeatability_limit;
    const rRelDiff = Math.abs((calculatedRepeatability - expectedRepeatability) / expectedRepeatability);
    const rPass = rRelDiff <= 0.01;
    if (!rPass) allTestsPassed = false;
    comparison['Limite di Ripetibilità (r)'] = {
        calculated: calculatedRepeatability.toPrecision(4),
        expected: expectedRepeatability.toPrecision(4),
        pass: rPass,
        difference: calculatedRepeatability - expectedRepeatability
    };

    const calculationSteps = [
        {
            step: "Media",
            formula: "$$\\bar{x} = \\frac{\\sum x_i}{n}$$",
            value: calculatedMean.toFixed(5)
        },
        {
            step: "Deviazione Standard (s)",
            formula: "$$s = \\sqrt{\\frac{\\sum (x_i - \\bar{x})^2}{n-1}}$$",
            value: calculatedStdDev.toFixed(5)
        },
        {
            step: "t di Student",
            formula: "$$t_{95\\%, n-1}$$",
            value: stats.t_value.toFixed(3),
            notes: `Per \\(n-1=${stats.n - 1}\\) g.d.l.`
        },
        {
            step: "Limite di Ripetibilità (r)",
            formula: "$$r = t \\cdot s \\cdot \\sqrt{2}$$",
            value: calculatedRepeatability.toFixed(5)
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: { data: data },
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeGrubbsValidation(testCase) {
    const { data, suspect_value } = testCase.inputs;
    const { expectedResults } = testCase;

    const grubbsDetails = calculateGrubbsTestDetails(data);
    if (grubbsDetails.error) {
        return { error: grubbsDetails.error };
    }

    const { n, mean: calculatedMean, stdDev: calculatedStdDev, criticalValue: criticalG, outliers } = grubbsDetails;
    const calculatedG = Math.abs(suspect_value - calculatedMean) / calculatedStdDev;
    const comparison = {};
    let allTestsPassed = true;

    // 1. Verifica Media
    const expectedMean = expectedResults.mean;
    const meanRelDiff = Math.abs((calculatedMean - expectedMean) / expectedMean);
    const meanPass = meanRelDiff <= 0.01;
    if (!meanPass) allTestsPassed = false;
    comparison['Media'] = {
        calculated: calculatedMean.toPrecision(6),
        expected: expectedMean.toPrecision(6),
        pass: meanPass,
        difference: calculatedMean - expectedMean
    };

    // 2. Verifica Deviazione Standard
    const expectedStdDev = expectedResults.std_dev;
    const stdDevRelDiff = Math.abs((calculatedStdDev - expectedStdDev) / expectedStdDev);
    const stdDevPass = stdDevRelDiff <= 0.01;
    if (!stdDevPass) allTestsPassed = false;
    comparison['Deviazione Standard'] = {
        calculated: calculatedStdDev.toPrecision(6),
        expected: expectedStdDev.toPrecision(6),
        pass: stdDevPass,
        difference: calculatedStdDev - expectedStdDev
    };

    // 3. Verifica Statistica G
    const expectedG = expectedResults.G_calculated;
    const gRelDiff = Math.abs((calculatedG - expectedG) / expectedG);
    const gPass = gRelDiff <= 0.01;
    if (!gPass) allTestsPassed = false;
    comparison['G Calcolato'] = {
        calculated: calculatedG.toPrecision(6),
        expected: expectedG.toPrecision(6),
        pass: gPass,
        difference: calculatedG - expectedG
    };

    // 4. Verifica G Critico
    const expectedCriticalG = expectedResults.G_critical;
    const criticalGPass = criticalG === expectedCriticalG;
    if (!criticalGPass) allTestsPassed = false;
    comparison['G Critico'] = {
        calculated: criticalG.toString(),
        expected: expectedCriticalG.toString(),
        pass: criticalGPass,
        difference: criticalG - expectedCriticalG
    };

    // 5. Verifica il risultato reale del test di Grubbs
    const isOutlier = outliers.some(o => o.value === suspect_value);
    const expectedIsOutlier = expectedResults.is_outlier;
    const outlierPass = isOutlier === expectedIsOutlier;
    if (!outlierPass) allTestsPassed = false;
    comparison['È Outlier'] = {
        calculated: isOutlier.toString(),
        expected: expectedIsOutlier.toString(),
        pass: outlierPass,
        difference: NaN
    };

    const calculationSteps = [
        {
            step: "Calcolo Media",
            formula: "$$\\bar{x} = \\frac{\\sum x_i}{n}$$",
            value: calculatedMean.toFixed(6)
        },
        {
            step: "Calcolo Deviazione Standard",
            formula: "$$s = \\sqrt{\\frac{\\sum (x_i - \\bar{x})^2}{n-1}}$$",
            value: calculatedStdDev.toFixed(6)
        },
        {
            step: "Statistica G",
            formula: "$$G = \\frac{|x_{sospetto} - \\bar{x}|}{s}$$",
            value: calculatedG.toFixed(6),
            notes: `Per \\(x_{sospetto}=${suspect_value}\\)`
        },
        {
            step: "Valore Critico G (5%)",
            formula: "-",
            value: criticalG.toString(),
            notes: `Per \\(n=${n}\\)`
        },
        {
            step: "Confronto",
            formula: "$$G_{calc} > G_{crit}$$",
            value: isOutlier ? "Outlier" : "Non outlier"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: { data: data, suspect_value: suspect_value },
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeHuberMadValidation(testCase) {
    const { data, values_to_check, threshold } = testCase.inputs;
    const { expectedResults } = testCase;

    const huberDetails = calculateHubersTestDetails(data, threshold);
    const { median: calculatedMedian, mad: calculatedMad, deviations, outliers } = huberDetails;

    const comparison = {};
    let allTestsPassed = true;

    // 1. Verifica la Mediana calcolata dal motore reale
    const expectedMedian = expectedResults.median;
    const medianRelDiff = Math.abs((calculatedMedian - expectedMedian) / expectedMedian);
    const medianPass = medianRelDiff <= 0.01;
    if (!medianPass) allTestsPassed = false;

    comparison['Mediana'] = {
        calculated: calculatedMedian.toFixed(4),
        expected: expectedMedian.toFixed(4),
        pass: medianPass,
        difference: calculatedMedian - expectedMedian
    };

    // 2. Verifica la MAD calcolata dal motore reale
    const expectedMad = expectedResults.mad;
    const madRelDiff = Math.abs((calculatedMad - expectedMad) / expectedMad);
    const madPass = madRelDiff <= 0.01;
    if (!madPass) allTestsPassed = false;

    comparison['MAD'] = {
        calculated: calculatedMad.toFixed(4),
        expected: expectedMad.toFixed(4),
        pass: madPass,
        difference: calculatedMad - expectedMad
    };

    // 3. Verifica che i dati anomali attesi vengano effettivamente rilevati da Huber
    const outlierChecks = [];
    values_to_check.forEach(value => {
        const matchedOutlier = outliers.find(o => o.value === value);
        const huberStatistic = matchedOutlier
            ? matchedOutlier.statistic
            : Math.abs(value - calculatedMedian) / calculatedMad;
        const pass = Boolean(matchedOutlier) && huberStatistic > threshold;

        if (!pass) {
            allTestsPassed = false;
        }

        const key = `Test_anomalia_per_${value}`;
        comparison[key] = {
            calculated: huberStatistic.toFixed(3),
            expected: `> ${threshold}`,
            pass: pass,
            difference: huberStatistic - threshold
        };
        outlierChecks.push(`Valore ${value}: $|${value} - ${calculatedMedian.toFixed(4)}| / ${calculatedMad.toFixed(4)} = ${huberStatistic.toFixed(3)}$ (${pass ? 'Anomalo' : 'Non anomalo'})`);
    });

    const calculationSteps = [
        {
            step: "Ordinamento Dati",
            formula: "-",
            value: data.slice().sort((a,b)=>a-b).join(", ")
        },
        {
            step: "Calcolo Mediana",
            formula: "$$\\text{Mediana}(X)$$",
            value: calculatedMedian.toFixed(4)
        },
        {
            step: "Calcolo Scarti Assoluti dalla Mediana",
            formula: "$$|x_i - \\text{Mediana}|$$",
            value: deviations.map(d=>d.toFixed(4)).join(", ")
        },
        {
            step: "Calcolo MAD",
            formula: "$$\\text{Mediana}(|x_i - \\text{Mediana}|)$$",
            value: calculatedMad.toFixed(4)
        },
        {
            step: "Verifica Anomalie",
            formula: `$$\\frac{|x_i - \\text{Mediana}|}{\\text{MAD}} > ${threshold}$$`,
            value: outlierChecks.join("<br>")
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: { data: data, values_to_check: values_to_check, threshold: threshold },
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeShapiroWilkValidation(testCase) {
    const { data } = testCase.inputs;
    const rules = testCase.roundingRules;
    const n = data.length;

    // Chiama direttamente la funzione reale di produzione shapiroWilk(data)
    const swResult = shapiroWilk(data);
    if (swResult.error) {
        return { error: swResult.error };
    }

    const { mean, S2, b, W, kp, sorted: sorted_data, coeffs } = swResult;
    const calculatedResults = { S2, b, W, kp };

    // --- Comparison and Formatting ---
    const comparison = {};
    let allTestsPassed = true;
    for (const key in testCase.expectedResults) {
        const expected = testCase.expectedResults[key];
        const calculated = calculatedResults[key];

        // Pass/fail criterion: relative difference <= 1%
        const relativeDifference = (expected !== 0) ? Math.abs((calculated - expected) / expected) : Math.abs(calculated - expected);
        const pass = relativeDifference <= 0.01;

        if (!pass) allTestsPassed = false;

        const rule = rules[key] || 4;

        comparison[key] = {
            calculated: calculated.toFixed(rule),
            expected: expected.toFixed(rule),
            pass: pass,
            difference: calculated - expected
        };
    }

    // --- Calculation Trace ---
    const calculationSteps = [
        {
            step: "Media e Deviazione Quadratica (S²)",
            formula: "$$S^2 = \\sum (x_i - \\bar{x})^2$$",
            value: `\\(\\bar{x}=${mean.toFixed(4)}, S^2=${S2.toFixed(4)}\\)`
        },
        {
            step: "Ordinamento Dati",
            formula: "-",
            value: sorted_data.join(", "),
            notes: "Dati ordinati in modo crescente"
        },
        {
            step: "Calcolo parametro b",
            formula: "$$b = \\sum_{i=1}^{k} a_{n-i+1} (x_{n-i+1} - x_i)$$",
            value: b.toFixed(4),
            notes: `Utilizzando i coefficienti \\(a_i\\) per \\(n=${n}\\)`
        },
        {
            step: "Statistica W",
            formula: "$$W = \\frac{b^2}{S^2}$$",
            value: W.toFixed(4)
        },
        {
            step: "Trasformazione Normalizzata (kp)",
            formula: "$$k_p = g + e \\cdot \\ln\\left(\\frac{W - f}{1 - W}\\right)$$",
            value: kp.toFixed(4),
            notes: `Coefficienti per \\(n=${n}: g=${coeffs.g}, e=${coeffs.e}, f=${coeffs.f}\\)`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: { data: data },
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeRegressionValidation(testCase) {
    const { cal_x, cal_y, sample_y_k, sample_p } = testCase.inputs;
    const rules = testCase.roundingRules;

    // Chiama direttamente le funzioni reali di produzione
    const line = calculateRegressionLine(cal_x, cal_y);
    const sampleUnc = calculateUncertaintyForSample(line, sample_y_k, sample_p);

    const calculated = {
        slope_b: parseFloat(line.b.toPrecision(rules.slope_b)),
        intercept_a: parseFloat(line.a.toFixed(rules.intercept_a)),
        s_yx: parseFloat(line.s_yx.toPrecision(rules.s_yx)),
        x_k: parseFloat(sampleUnc.x_k.toFixed(rules.x_k)),
        ux: parseFloat(sampleUnc.ux.toFixed(rules.ux))
    };

    // --- Final Comparison ---
    const comparison = {};
    let allTestsPassed = true;
    for (const key in testCase.expectedResults) {
        const expected = testCase.expectedResults[key];
        const actual = calculated[key];
        const pass = actual === expected;
        if (!pass) allTestsPassed = false;

        comparison[key] = {
            calculated: actual,
            expected: expected,
            pass: pass,
            difference: actual - expected
        };
    }

    // --- Calculation Trace ---
    const calculationSteps = [
        {
            step: "Medie e Somma Quadrati (Sxx)",
            formula: "$$S_{xx} = \\sum (x_i - \\bar{x})^2$$",
            value: `\\(\\bar{x}=${line.x_medio_cal.toFixed(4)}, \\bar{y}=${line.y_medio_cal.toFixed(4)}, S_{xx}=${line.sum_sq_diff_x_cal.toFixed(2)}\\)`,
            notes: "Calcolato da calculateRegressionLine"
        },
        {
            step: "Pendenza (b)",
            formula: "$$b = \\frac{S_{xy}}{S_{xx}}$$",
            value: `${line.b.toPrecision(6)} (arrotondato: ${calculated.slope_b})`
        },
        {
            step: "Intercetta (a)",
            formula: "$$a = \\bar{y} - b \\cdot \\bar{x}$$",
            value: `${line.a.toFixed(5)} (arrotondato: ${calculated.intercept_a})`
        },
        {
            step: "Deviazione standard residua (s_yx)",
            formula: "$$s_{yx} = \\sqrt{\\frac{\\sum (y_i - \\hat{y}_i)^2}{n-2}}$$",
            value: `${line.s_yx.toFixed(5)} (arrotondato: ${calculated.s_yx})`
        },
        {
            step: "Concentrazione calcolata (x_k)",
            formula: "$$x_k = \\frac{y_k - a}{b}$$",
            value: `${sampleUnc.x_k.toFixed(4)} (arrotondato: ${calculated.x_k})`,
            notes: `Per \\(y_k=${sample_y_k}\\)`
        },
        {
            step: "Incertezza standard (u(x_k))",
            formula: "$$u(x_k) = \\frac{s_{yx}}{b} \\sqrt{\\frac{1}{p} + \\frac{1}{n} + \\frac{(y_k - \\bar{y})^2}{b^2 S_{xx}}}$$",
            value: `${sampleUnc.ux.toFixed(4)} (arrotondato: ${calculated.ux})`,
            notes: `Con \\(p=${sample_p}, n=${line.n_cal}\\) (calculateUncertaintyForSample)`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        calculatedResults: calculated,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeResponseFactorValidation(testCase) {
    const { acceptabilityCriterion, max_rsd_icv, xk } = testCase.inputs;
    const { expectedResults } = testCase;

    // Backup global state
    const backupState = deepCopy(appState.rfCalibration);
    const backupCalState = deepCopy(appState.calibration); // For max_rsd_icv

    let allTestsPassed = true;
    const comparison = {};
    let calc_utaratura = NaN;
    let calc_ufinal_rel = NaN;
    let calc_ufinal_abs = NaN;
    let selectedSource = '';

    try {
        // Setup State
        appState.rfCalibration.acceptabilityCriterion = acceptabilityCriterion;
        appState.rfCalibration.manualSample.xk = xk;
        appState.calibration.max_rsd_icv = max_rsd_icv;

        // Execute Action
        actionCalculateResponseFactor();
        const results = appState.rfCalibration.results;

        if (results.error) throw new Error(results.error);

        // Verify utaratura_perc
        calc_utaratura = results.utaratura_perc;
        const exp_utaratura = expectedResults.utaratura_perc;
        const pass_utaratura = Math.abs(calc_utaratura - exp_utaratura) < 0.001; // Tolerance
        if (!pass_utaratura) allTestsPassed = false;
        comparison['u_taratura (%)'] = {
            calculated: calc_utaratura.toFixed(4),
            expected: exp_utaratura.toFixed(4),
            pass: pass_utaratura,
            difference: calc_utaratura - exp_utaratura
        };

        // Verify Final Uncertainty for the sample
        // We expect one sample "Campione Manuale"
        const sampleRes = results.samples.find(s => s.sampleName === "Campione Manuale");
        if (!sampleRes) throw new Error("Risultato campione manuale non trovato.");

        selectedSource = sampleRes.source || '';
        calc_ufinal_rel = sampleRes.ux_rel_perc;
        const exp_ufinal_rel = expectedResults.u_final_rel_perc;
        const pass_ufinal_rel = Math.abs(calc_ufinal_rel - exp_ufinal_rel) < 0.001;
        if (!pass_ufinal_rel) allTestsPassed = false;
        comparison['u_finale (%)'] = {
            calculated: calc_ufinal_rel.toFixed(4),
            expected: exp_ufinal_rel.toFixed(4),
            pass: pass_ufinal_rel,
            difference: calc_ufinal_rel - exp_ufinal_rel
        };

        calc_ufinal_abs = sampleRes.ux;
        const exp_ufinal_abs = expectedResults.u_final_abs;
        const pass_ufinal_abs = Math.abs(calc_ufinal_abs - exp_ufinal_abs) < 0.01;
        if (!pass_ufinal_abs) allTestsPassed = false;
        comparison['u_finale (assoluta)'] = {
            calculated: calc_ufinal_abs.toFixed(4),
            expected: exp_ufinal_abs.toFixed(4),
            pass: pass_ufinal_abs,
            difference: calc_ufinal_abs - exp_ufinal_abs
        };

    } catch (e) {
        return { error: e.message };
    } finally {
        // Restore State
        appState.rfCalibration = backupState;
        appState.calibration = backupCalState;
    }

    const calculationSteps = [
        {
            step: "Incertezza Taratura (%)",
            formula: "$$u_{tar}\\% = \\frac{Criterio_{accettabilità}}{\\sqrt{3}}$$",
            value: `${calc_utaratura.toFixed(4)} %`,
            notes: `Criterio = ${acceptabilityCriterion}%`
        },
        {
            step: "Confronto con ICV",
            formula: "$$\\max(u_{tar}\\%, u_{ICV}\\%)$$",
            value: `${calc_ufinal_rel.toFixed(4)} %`,
            notes: `Fonte selezionata: ${selectedSource} (RSD_ICV = ${max_rsd_icv}%)`
        },
        {
            step: "Incertezza Assoluta",
            formula: "$$u_{abs} = \\frac{u_{finale}\\%}{100} \\cdot |x_k|$$",
            value: calc_ufinal_abs.toFixed(4),
            notes: `Per x_k = ${xk}`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeSSTValidation(testCase) {
    const { stats_mean, stats_cv_percent, glassware_vol, glassware_unc, balance_alpha, balance_beta } = testCase.inputs;
    const { expectedResults } = testCase;

    const mockSampleId = 999;
    const mockGlasswareId = "MockFlask";
    const mockBalanceId = "MockBalance";

    const mockProjectState = {
        samples: [{
            id: mockSampleId,
            mode: 'sst',
            glasswareId: mockGlasswareId,
            balanceId: mockBalanceId,
            name: "SST Test Sample"
        }],
        results: {
            [mockSampleId]: {
                statistics: {
                    mean: stats_mean,
                    cv_percent: stats_cv_percent,
                    n: 10 // Arbitrary n > 1
                }
            }
        },
        libraries: {
            glassware: { [mockGlasswareId]: { volume: glassware_vol, uncertainty: glassware_unc } },
            balances: { [mockBalanceId]: { alpha: balance_alpha, beta: balance_beta } }
        }
    };

    const result = calculateExpandedUncertainty(mockSampleId, mockProjectState);
    if (result.error) return { error: result.error };

    const comparison = {};
    let allTestsPassed = true;

    // Check Contributions
    // 1. Volume
    const volContrib = result.contributions.find(c => c.name.includes('Volume'));
    const calc_u_vol = volContrib ? volContrib.value : 0;
    const exp_u_vol = expectedResults.u_V_rel;
    const pass_vol = Math.abs(calc_u_vol - exp_u_vol) < 1e-7;
    if (!pass_vol) allTestsPassed = false;
    comparison['u_Volume (rel)'] = { calculated: calc_u_vol.toExponential(4), expected: exp_u_vol.toExponential(4), pass: pass_vol, difference: calc_u_vol - exp_u_vol };

    // 2. Net Weight
    const weightContrib = result.contributions.find(c => c.name.includes('Peso Netto'));
    const calc_u_wnet = weightContrib ? weightContrib.value : 0;
    const exp_u_wnet = expectedResults.u_Wnet_rel;
    const pass_wnet = Math.abs(calc_u_wnet - exp_u_wnet) < 1e-7;
    if (!pass_wnet) allTestsPassed = false;
    comparison['u_PesoNetto (rel)'] = { calculated: calc_u_wnet.toExponential(4), expected: exp_u_wnet.toExponential(4), pass: pass_wnet, difference: calc_u_wnet - exp_u_wnet };

    // 3. Combined & Expanded
    const calc_U_rel = result.U_rel_perc;
    const exp_U_rel = expectedResults.U_rel_perc;
    const pass_U_rel = Math.abs(calc_U_rel - exp_U_rel) < 0.01;
    if (!pass_U_rel) allTestsPassed = false;
    comparison['U Estesa (%)'] = { calculated: calc_U_rel.toFixed(4), expected: exp_U_rel.toFixed(4), pass: pass_U_rel, difference: calc_U_rel - exp_U_rel };

    const calc_U_abs = result.U_abs;
    const exp_U_abs = expectedResults.U_abs;
    const pass_U_abs = Math.abs(calc_U_abs - exp_U_abs) < 0.01;
    if (!pass_U_abs) allTestsPassed = false;
    comparison['U Estesa (Assoluta)'] = { calculated: calc_U_abs.toFixed(4), expected: exp_U_abs.toFixed(4), pass: pass_U_abs, difference: calc_U_abs - exp_U_abs };

    const repContrib = result.contributions.find(c => c.name.includes('Ripetibilità'));
    const calc_u_rep = repContrib ? repContrib.value : (stats_cv_percent / 100);
    const calc_u_c_rel = result.u_c_rel;

    const calculationSteps = [
        {
            step: "Incertezza Volume (u_V rel)",
            formula: "$$u_V(rel) = \\frac{Tolleranza / \\sqrt{3}}{V}$$",
            value: calc_u_vol.toExponential(4)
        },
        {
            step: "Incertezza Peso Netto (u_Wnet rel)",
            formula: "$$u_{Wnet} = \\sqrt{u(W_{gross})^2 + u(W_{tare})^2}$$",
            value: calc_u_wnet.toExponential(4),
            notes: "Basata su alpha e beta della bilancia"
        },
        {
            step: "Incertezza Ripetibilità (u_r rel)",
            formula: "$$u_r = CV\\% / 100$$",
            value: calc_u_rep.toExponential(4),
            notes: "Dal CV% sperimentale"
        },
        {
            step: "Incertezza Combinata Relativa (u_c rel)",
            formula: "$$u_c(rel) = \\sqrt{u_V^2 + u_{Wnet}^2 + u_r^2}$$",
            value: calc_u_c_rel.toFixed(5)
        },
        {
            step: "Incertezza Estesa (U%)",
            formula: "$$U\\% = k \\cdot u_c(rel) \\cdot 100$$",
            value: `${calc_U_rel.toFixed(4)} %`,
            notes: `Con k = ${result.k}`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeTreatmentValidation(testCase) {
    const { initial_conc, pipette_vol, pipette_u_rel_perc, flask_vol, flask_u } = testCase.inputs;
    const { expectedResults } = testCase;

    // We need to inject a temporary pipette into the library to match the test case input exactly
    // because standard libraries might change or not have the exact value we want for the synthetic test.
    const mockPipetteId = "MockPipette";
    const mockFlaskId = "MockFlask";
    const mockSampleId = 888;
    const mockTreatmentSampleId = "mock-ts-1";

    // Backup State
    const backupTreatments = deepCopy(appState.treatments);
    const backupLibraries = deepCopy(appState.libraries);

    // Setup Mock Library
    // Note: The code logic calculates u_abs for pipette from the library item.
    // If input is U_rel% (k=2) = 0.25%, then u_rel% = 0.125%.
    // u_abs = 0.00125 * 10 = 0.0125 mL.
    // We construct the library item so that _get_pipette_uncertainty_contribution returns this.
    // The function interpolates or picks points. Let's make it exact.
    appState.libraries.pipettes[mockPipetteId] = {
        calibrationPoints: [{ volume: pipette_vol, U_rel_percent: pipette_u_rel_perc }]
    };
    appState.libraries.glassware[mockFlaskId] = { volume: flask_vol, uncertainty: flask_u };

    let allTestsPassed = true;
    const comparison = {};
    let calc_u_pipette_rel = NaN;
    let calc_u_flask_rel = NaN;
    let calc_u_rel_perc = NaN;

    try {
        // Setup Mock Treatment
        appState.treatments = [{
            id: mockTreatmentSampleId,
            sampleId: mockSampleId,
            treatments: [{
                id: "mock-t-1",
                type: 'diluizione',
                source: {
                    type: 'manual',
                    manualConcentration: initial_conc,
                    manualUncertainty: 0 // Assume exact for simplicity or match test case design
                },
                dilutionType: 'bringToVolume',
                dilutionFlask: mockFlaskId,
                withdrawals: [{ id: "mock-w-1", pipette: mockPipetteId, volume: pipette_vol }],
                results: null
            }]
        }];

        // Execute
        actionCalculateTreatmentChain(mockTreatmentSampleId);
        const treatmentObj = appState.treatments[0].treatments[0];
        const res = appState.treatments[0].results;

        calc_u_pipette_rel = (treatmentObj.withdrawals[0].pipetteUncertaintyRelPerc ?? 0) / 100;
        calc_u_flask_rel = (treatmentObj.flaskUncertaintyRelPerc ?? 0) / 100;
        calc_u_rel_perc = res.u_comp_rel_perc;

        // Verify
        const calc_conc = res.finalConcentration;
        const exp_conc = expectedResults.final_conc;
        const pass_conc = Math.abs(calc_conc - exp_conc) < 0.001;
        if(!pass_conc) allTestsPassed = false;
        comparison['Concentrazione Finale'] = { calculated: calc_conc.toFixed(4), expected: exp_conc.toFixed(4), pass: pass_conc, difference: calc_conc - exp_conc };

        const exp_u_rel = expectedResults.final_u_rel_perc; // k=1
        const pass_u_rel = Math.abs(calc_u_rel_perc - exp_u_rel) < 0.001;
        if(!pass_u_rel) allTestsPassed = false;
        comparison['u_combinata relativa (%)'] = { calculated: calc_u_rel_perc.toFixed(4), expected: exp_u_rel.toFixed(4), pass: pass_u_rel, difference: calc_u_rel_perc - exp_u_rel };

    } catch (e) {
        return { error: e.message };
    } finally {
        // Restore
        appState.treatments = backupTreatments;
        appState.libraries = backupLibraries;
    }

    const calculationSteps = [
        {
            step: "Incertezza Pipetta (u_abs)",
            formula: "$$u_{pipetta} = u_{rel} \\cdot V_{pipetta}$$",
            value: (calc_u_pipette_rel * pipette_vol).toFixed(6),
            notes: `u_rel calcolata = ${(calc_u_pipette_rel * 100).toFixed(4)}%`
        },
        {
            step: "Incertezza Matraccio (u_rel)",
            formula: "$$\\frac{u_{flask}}{Vol} = \\frac{Tol / \\sqrt{3}}{Vol}$$",
            value: calc_u_flask_rel.toFixed(6)
        },
        {
            step: "Propagazione Errori (Diluizione)",
            formula: "$$u_{dil}(rel) = \\sqrt{u_{pip}^2(rel) + u_{flask}^2(rel)}$$",
            value: (calc_u_rel_perc / 100).toFixed(6),
            notes: `u_combinata relativa = ${calc_u_rel_perc.toFixed(4)}%`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeExtendedUncertaintyValidation(testCase) {
    const { u_repeatability_perc, dof_rep, u_bias_perc, dof_bias, u_cal_perc, dof_cal } = testCase.inputs;
    const { expectedResults } = testCase;

    // Construct a mock project state that feeds `calculateExpandedUncertainty` exactly what it needs
    // to reproduce these contributions.
    const mockSampleId = 777;
    const mockSampleName = "ExpUncTest";

    // 1. Repeatability comes from stats.cv_percent
    const mockStats = { mean: 100, cv_percent: u_repeatability_perc, n: dof_rep + 1 };

    // 2. Bias comes from Spike results if !isAccurate.
    // We need to craft spikeUncertainty[sampleId].results
    const mockSpikeResults = {
        accuracyCheck: { isAccurate: false },
        u_comp_rel_perc: u_bias_perc // Logic divides by 100, so we pass the percentage directly (2.0)
    };

    // 3. Calibration comes from calibration.results.samples
    // We need a sample result with source 'Taratura (Retta)' or similar
    const mockCalResults = {
        line: { n_cal: dof_cal + 2 }, // dof = n - 2
        samples: [{
            sampleName: mockSampleName,
            ux_rel_perc: u_cal_perc, // 1.5
            source: 'Taratura (Retta)'
        }]
    };

    const mockProjectState = {
        samples: [{ id: mockSampleId, name: mockSampleName, mode: 'standard' }],
        results: { [mockSampleId]: { statistics: mockStats } },
        spikeUncertainty: { [mockSampleId]: { results: mockSpikeResults } },
        calibration: { results: mockCalResults },
        rfCalibration: { results: null },
        treatments: [],
        libraries: { balances: {}, glassware: {} }
    };

    const result = calculateExpandedUncertainty(mockSampleId, mockProjectState);
    if (result.error) return { error: result.error };

    const comparison = {};
    let allTestsPassed = true;

    // Verify v_eff
    const calc_veff = result.v_eff;
    const exp_veff = expectedResults.v_eff;
    const pass_veff = Math.floor(calc_veff) === exp_veff;
    if (!pass_veff) allTestsPassed = false;
    comparison['Gradi di Libertà (v_eff)'] = { calculated: Math.floor(calc_veff).toString(), expected: exp_veff.toString(), pass: pass_veff, difference: Math.floor(calc_veff) - exp_veff };

    // Verify k
    const calc_k = result.k;
    const exp_k = expectedResults.k;
    const pass_k = Math.abs(calc_k - exp_k) < 0.001;
    if (!pass_k) allTestsPassed = false;
    comparison['Fattore di Copertura (k)'] = { calculated: calc_k.toFixed(3), expected: exp_k.toFixed(3), pass: pass_k, difference: calc_k - exp_k };

    // Verify U%
    const calc_U = result.U_rel_perc;
    const exp_U = expectedResults.U_rel_perc;
    const pass_U = Math.abs(calc_U - exp_U) < 0.01;
    if (!pass_U) allTestsPassed = false;
    comparison['Incertezza Estesa (%)'] = { calculated: calc_U.toFixed(2), expected: exp_U.toFixed(2), pass: pass_U, difference: calc_U - exp_U };

    const calculationSteps = [
        {
            step: "Incertezza Composta (u_c)",
            formula: "$$u_c = \\sqrt{u_{rep}^2 + u_{bias}^2 + u_{cal}^2}$$",
            value: result.u_c_rel.toFixed(5)
        },
        {
            step: "Gradi di Libertà Effettivi (Welch-Satterthwaite)",
            formula: "$$\\nu_{eff} = \\frac{u_c^4}{\\sum \\frac{u_i^4}{\\nu_i}}$$",
            value: calc_veff.toFixed(2)
        },
        {
            step: "Fattore di Copertura (k)",
            formula: "$$t_{95\\%}(\\nu_{eff})$$",
            value: calc_k.toFixed(3)
        },
        {
            step: "Incertezza Estesa (U)",
            formula: "$$U = k \\cdot u_c$$",
            value: calc_U.toFixed(2) + " %"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeWelchSatterthwaiteValidation(testCase) {
    const { components, unit = '' } = testCase.inputs;
    const { expectedResults } = testCase;

    if (!Array.isArray(components) || components.length === 0) {
        return { error: "Nessun componente di incertezza fornito per Welch-Satterthwaite." };
    }

    // Chiama direttamente la funzione condivisa di produzione
    const ws = calculateWelchSatterthwaite(components);
    const unitSuffix = unit ? ` ${unit}` : '';

    const comparison = {};
    let allTestsPassed = true;

    // 1. Incertezza tipo composta u_c
    const exp_uc = expectedResults.u_c;
    const pass_uc = Math.abs(ws.u_c - exp_uc) < 0.05;
    if (!pass_uc) allTestsPassed = false;
    comparison[`Incertezza Composta (u_c${unit ? ', ' + unit : ''})`] = {
        calculated: ws.u_c.toFixed(2),
        expected: exp_uc.toFixed(2),
        pass: pass_uc,
        difference: ws.u_c - exp_uc
    };

    // 2. Gradi di libertà effettivi (troncati per difetto secondo GUM G.4.1, Nota 1)
    const calc_veff_trunc = ws.v_eff_truncated;
    const exp_veff = expectedResults.v_eff;
    const pass_veff = calc_veff_trunc === exp_veff;
    if (!pass_veff) allTestsPassed = false;
    comparison['Gradi di Libertà Effettivi (v_eff)'] = {
        calculated: calc_veff_trunc.toString(),
        expected: exp_veff.toString(),
        pass: pass_veff,
        difference: calc_veff_trunc - exp_veff
    };

    // 3. Fattore di copertura k al 95% (GUM Tabella G.2)
    const exp_k = expectedResults.k;
    const pass_k = Math.abs(ws.k - exp_k) < 0.001;
    if (!pass_k) allTestsPassed = false;
    comparison['Fattore di Copertura k (95%)'] = {
        calculated: ws.k.toFixed(3),
        expected: exp_k.toFixed(3),
        pass: pass_k,
        difference: ws.k - exp_k
    };

    // 4. Incertezza estesa U (95%)
    const exp_U = expectedResults.U_95;
    const pass_U = Math.abs(ws.U - exp_U) < 0.05;
    if (!pass_U) allTestsPassed = false;
    comparison[`Incertezza Estesa U_95 (${unit || 'unità'})`] = {
        calculated: ws.U.toFixed(2),
        expected: exp_U.toFixed(2),
        pass: pass_U,
        difference: ws.U - exp_U
    };

    const componentsSummary = components
        .map(c => `${c.name}: ${c.value}${unitSuffix} (v=${c.dof === Infinity ? 'Infinito' : c.dof})`)
        .join('<br>');

    const calculationSteps = [
        {
            step: "Contributi di Incertezza (u_i, v_i)",
            formula: "-",
            value: componentsSummary,
            notes: "Valori pubblicati in JCGM 100:2008 (GUM) Tabella H.1 / par. H.1.6"
        },
        {
            step: "Incertezza Tipo Composta (u_c)",
            formula: "$$u_c = \\sqrt{\\sum u_i^2}$$",
            value: `${ws.u_c.toFixed(3)}${unitSuffix}`,
            notes: "Nella GUM H.1.6 viene arrotondata a 32 nm"
        },
        {
            step: "Gradi di Libertà Effettivi (Welch-Satterthwaite)",
            formula: "$$\\nu_{eff} = \\frac{u_c^4}{\\sum \\frac{u_i^4}{\\nu_i}}$$",
            value: `${ws.v_eff.toFixed(2)} -> troncato a ${calc_veff_trunc}`,
            notes: "Troncamento conservativo per difetto secondo GUM G.4.1 (Nota 1), applicato in GUM H.1.6 (v_eff = 16)"
        },
        {
            step: "Fattore di Copertura k (95%)",
            formula: "$$t_{95\\%}(\\nu_{eff})$$",
            value: ws.k.toFixed(3),
            notes: "Da Tabella G.2 della GUM per v = 16 (p = 95%)"
        },
        {
            step: "Incertezza Estesa U_95",
            formula: "$$U_{95} = k \\cdot u_c$$",
            value: `${ws.U.toFixed(2)}${unitSuffix}`,
            notes: "Calcolato tramite calculateWelchSatterthwaite"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeMatrixSpikeValidation(testCase) {
    const inp = testCase.inputs;
    const exp = testCase.expectedResults;

    const backupSamples = deepCopy(appState.samples);
    const backupResults = deepCopy(appState.results);
    const backupSpike = deepCopy(appState.spikeUncertainty);
    const backupTreatments = deepCopy(appState.treatments);
    const backupCalibration = deepCopy(appState.calibration);
    const backupRf = deepCopy(appState.rfCalibration);
    const backupLibraries = deepCopy(appState.libraries);

    const mockSampleId = 9001;
    const mockPipetteId = "MockPipette_Spike";
    const mockFlaskId = "MockFlask_Spike";

    let spikeRes = null;
    try {
        appState.libraries.pipettes[mockPipetteId] = {
            calibrationPoints: [
                { volume: 1, U_rel_percent: 1.0 },
                { volume: 5, U_rel_percent: 0.4 },
                { volume: 10, U_rel_percent: 0.2 }
            ]
        };
        appState.libraries.glassware[mockFlaskId] = {
            volume: inp.step1_flask_mL,
            uncertainty: inp.step1_flask_tol_mL
        };

        appState.samples = [{
            id: mockSampleId,
            name: "MockSpikeSample",
            unit: inp.target_unit,
            expectedValue: inp.nominal_value_ug_L,
            mode: 'standard'
        }];
        appState.results = {
            [mockSampleId]: {
                statistics: { mean: inp.measured_mean_ug_L, cv_percent: 1.5, n: 10 }
            }
        };
        appState.treatments = [];
        appState.calibration.results = null;
        appState.rfCalibration.results = null;

        appState.spikeUncertainty = {
            useCommonReferenceMaterial: false,
            commonReferenceMaterial: { initialConcentration: null, initialUncertainty: null, unit: 'mg/L' },
            [mockSampleId]: {
                initialConcentration: inp.crm_conc_mg_L,
                initialUncertainty: inp.crm_U_perc_k2,
                unit: 'mg/L',
                steps: [
                    {
                        id: "ms-step-1",
                        dilutionType: 'bringToVolume',
                        dilutionFlask: mockFlaskId,
                        withdrawals: inp.step1_withdrawals_mL.map((v, idx) => ({
                            id: `ms-w-1-${idx}`,
                            pipette: mockPipetteId,
                            volume: v
                        }))
                    },
                    {
                        id: "ms-step-2",
                        dilutionType: 'addSolvent',
                        dilutionFlask: null,
                        withdrawals: [{ id: "ms-w-2-0", pipette: mockPipetteId, volume: inp.step2_withdrawal_mL }],
                        addedSolventPipette: mockPipetteId,
                        addedSolventVolume: inp.step2_added_solvent_mL
                    }
                ],
                results: null
            }
        };

        actionCalculateSpikeUncertainty(mockSampleId);
        spikeRes = deepCopy(appState.spikeUncertainty[mockSampleId]?.results);
        if (!spikeRes) throw new Error("Calcolo Matrix Spike non ha prodotto risultati.");
    } catch (e) {
        return { error: e.message };
    } finally {
        appState.samples = backupSamples;
        appState.results = backupResults;
        appState.spikeUncertainty = backupSpike;
        appState.treatments = backupTreatments;
        appState.calibration = backupCalibration;
        appState.rfCalibration = backupRf;
        appState.libraries = backupLibraries;
    }

    const comparison = {};
    let allTestsPassed = true;

    const passConc = Math.abs(spikeRes.finalConcentration - exp.final_conc) < 0.001;
    if (!passConc) allTestsPassed = false;
    comparison[`Concentrazione Finale (${inp.target_unit})`] = {
        calculated: spikeRes.finalConcentration.toFixed(4),
        expected: exp.final_conc.toFixed(4),
        pass: passConc,
        difference: spikeRes.finalConcentration - exp.final_conc
    };

    const passU = Math.abs(spikeRes.u_comp_rel_perc - exp.u_comp_rel_perc) < 0.001;
    if (!passU) allTestsPassed = false;
    comparison['u_composta relativa (%)'] = {
        calculated: spikeRes.u_comp_rel_perc.toFixed(4),
        expected: exp.u_comp_rel_perc.toFixed(4),
        pass: passU,
        difference: spikeRes.u_comp_rel_perc - exp.u_comp_rel_perc
    };

    const prepOk = Boolean(spikeRes.preparationCheck?.isCorrect);
    const passPrep = prepOk === exp.preparation_ok;
    if (!passPrep) allTestsPassed = false;
    comparison['Controllo Preparazione (< 0,5%)'] = {
        calculated: prepOk.toString(),
        expected: exp.preparation_ok.toString(),
        pass: passPrep,
        difference: NaN
    };

    const accOk = Boolean(spikeRes.accuracyCheck?.isAccurate);
    const passAcc = accOk === exp.accuracy_ok;
    if (!passAcc) allTestsPassed = false;
    comparison['Controllo Accuratezza (<= 2)'] = {
        calculated: accOk.toString(),
        expected: exp.accuracy_ok.toString(),
        pass: passAcc,
        difference: NaN
    };

    const calculationSteps = [
        {
            step: "Conversione Unità e CRM",
            formula: "$$u_{CRM,rel} = \\frac{U\\%}{200}$$",
            value: `${(inp.crm_conc_mg_L * 1000).toFixed(0)} ${inp.target_unit} (u_rel = ${(inp.crm_U_perc_k2 / 2).toFixed(2)}%)`,
            notes: "Conversione automatica mg/L -> µg/L e incertezza certificata k=2"
        },
        {
            step: "Passaggio 1 (Matraccio + volume intermedio 3 mL)",
            formula: "$$C_1 = C_0 \\cdot \\frac{V_{tot}}{V_{matr}}$$",
            value: "400.0000 µg/L",
            notes: "Prelievo da 3 mL tra [1, 5] mL usa max(1,0%, 0,4%) = 1,0%"
        },
        {
            step: "Passaggio 2 (Aggiunta Solvente)",
            formula: "$$C_2 = C_1 \\cdot \\frac{V_i}{V_i + V_a}$$",
            value: `${spikeRes.finalConcentration.toFixed(4)} ${inp.target_unit}`,
            notes: `u_comp = ${spikeRes.u_comp_rel_perc.toFixed(4)}% (actionCalculateSpikeUncertainty)`
        },
        {
            step: "Controlli Preparazione e Accuratezza",
            formula: "$$|C_{nom} - C_{calc}| < 0.5\\%\\ C_{nom};\\ \\frac{|\\bar{x} - C_{nom}|}{u_{abs}} \\le 2$$",
            value: `${prepOk ? 'Prep. OK' : 'Prep. Fallita'} | ${accOk ? 'Acc. OK' : 'Acc. Fallita'}`,
            notes: `${spikeRes.preparationCheck?.details || ''} | ${spikeRes.accuracyCheck?.details || ''}`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeExtractionConcentrationValidation(testCase) {
    const inp = testCase.inputs;
    const exp = testCase.expectedResults;

    const backupTreatments = deepCopy(appState.treatments);
    const backupLibraries = deepCopy(appState.libraries);
    const backupCalibration = deepCopy(appState.calibration);
    const backupRf = deepCopy(appState.rfCalibration);

    const mockSampleId = 9002;
    const mockTreatmentSampleId = "mock-ts-ext-conc";
    const mockPipetteId = "MockPipette_Ext";
    const mockFlask500 = "MockFlask_500";
    const mockFlask100 = "MockFlask_100";
    const mockFlask10 = "MockFlask_10";

    let trRes = null;
    try {
        appState.libraries.pipettes[mockPipetteId] = {
            calibrationPoints: [{ volume: 5, U_rel_percent: inp.pipette_U_perc_5mL }]
        };
        appState.libraries.glassware[mockFlask500] = { volume: inp.extraction_initial_flask_mL, uncertainty: inp.extraction_initial_tol_mL };
        appState.libraries.glassware[mockFlask100] = { volume: inp.conc_initial_flask_mL, uncertainty: inp.conc_initial_tol_mL };
        appState.libraries.glassware[mockFlask10] = { volume: inp.conc_final_flask_mL, uncertainty: inp.conc_final_tol_mL };
        appState.calibration.results = null;
        appState.rfCalibration.results = null;

        appState.treatments = [{
            id: mockTreatmentSampleId,
            sampleId: mockSampleId,
            treatments: [
                {
                    id: "mock-ext-1",
                    type: 'estrazione',
                    source: {
                        type: 'manual',
                        manualConcentration: inp.initial_conc,
                        manualUncertainty: inp.initial_U_perc_k2
                    },
                    initialVolumeFlask: mockFlask500,
                    extractionMethod: 'pipetta',
                    finalVolumeAliquots: inp.extraction_aliquots_mL.map((v, idx) => ({
                        id: `mock-aliq-${idx}`,
                        pipette: mockPipetteId,
                        volume: v
                    })),
                    results: null
                },
                {
                    id: "mock-conc-2",
                    type: 'concentrazione',
                    initialVolumeFlask: mockFlask100,
                    finalVolumeFlask: mockFlask10,
                    results: null
                }
            ],
            results: null
        }];

        actionCalculateTreatmentChain(mockTreatmentSampleId);
        trRes = deepCopy(appState.treatments[0]?.results);
        if (!trRes) throw new Error("Calcolo catena Estrazione + Concentrazione non ha prodotto risultati.");
    } catch (e) {
        return { error: e.message };
    } finally {
        appState.treatments = backupTreatments;
        appState.libraries = backupLibraries;
        appState.calibration = backupCalibration;
        appState.rfCalibration = backupRf;
    }

    const comparison = {};
    let allTestsPassed = true;

    const passConc = Math.abs(trRes.finalConcentration - exp.final_conc) < 0.01;
    if (!passConc) allTestsPassed = false;
    comparison['Concentrazione Finale'] = {
        calculated: trRes.finalConcentration.toFixed(2),
        expected: exp.final_conc.toFixed(2),
        pass: passConc,
        difference: trRes.finalConcentration - exp.final_conc
    };

    const passU = Math.abs(trRes.u_comp_rel_perc - exp.u_comp_rel_perc) < 0.001;
    if (!passU) allTestsPassed = false;
    comparison['u_combinata relativa (%)'] = {
        calculated: trRes.u_comp_rel_perc.toFixed(4),
        expected: exp.u_comp_rel_perc.toFixed(4),
        pass: passU,
        difference: trRes.u_comp_rel_perc - exp.u_comp_rel_perc
    };

    const calculationSteps = [
        {
            step: "Passaggio 1: Estrazione (Matraccio -> 2 Aliquote Pipetta)",
            formula: "$$C_1 = C_0 \\cdot \\frac{V_{in}}{V_{aliq1} + V_{aliq2}}$$",
            value: `${(inp.initial_conc * inp.extraction_initial_flask_mL / (inp.extraction_aliquots_mL.reduce((a, b) => a + b, 0))).toFixed(2)}`,
            notes: `Da ${inp.extraction_initial_flask_mL} mL a ${inp.extraction_aliquots_mL.join(' + ')} mL`
        },
        {
            step: "Passaggio 2: Concentrazione (Matraccio -> Matraccio)",
            formula: "$$C_2 = C_1 \\cdot \\frac{V_{in}}{V_{fin}}$$",
            value: trRes.finalConcentration.toFixed(2),
            notes: `Da ${inp.conc_initial_flask_mL} mL a ${inp.conc_final_flask_mL} mL`
        },
        {
            step: "Propagazione Incertezza Composta",
            formula: "$$u_{rel} = \\sqrt{u_{init}^2 + u_{ext}^2 + u_{conc}^2}$$",
            value: `${trRes.u_comp_rel_perc.toFixed(4)} %`,
            notes: "Calcolato da actionCalculateTreatmentChain"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeCalibrationSolutionValidation(testCase) {
    const inp = testCase.inputs;
    const exp = testCase.expectedResults;

    const backupCalibration = deepCopy(appState.calibration);
    const backupCalSol = deepCopy(appState.calibrationSolutionUncertainty);
    const backupLibraries = deepCopy(appState.libraries);

    const mockPointId = "mock-calsol-pt1";
    const mockPipetteId = "MockPipette_CalSol";
    const mockFlaskId = "MockFlask_CalSol";

    let calSolRes = null;
    try {
        appState.libraries.pipettes[mockPipetteId] = {
            calibrationPoints: [
                { volume: inp.step2_vol_mL, U_rel_percent: inp.step2_pipette_U_perc },
                { volume: inp.step1_vol_mL, U_rel_percent: inp.step1_pipette_U_perc }
            ]
        };
        appState.libraries.glassware[mockFlaskId] = {
            volume: inp.step1_flask_mL,
            uncertainty: inp.flask_tol_mL
        };

        appState.calibration.points = [{ id: mockPointId, x: exp.final_conc, y: 1000, unit: inp.target_unit }];
        appState.calibrationSolutionUncertainty = {
            [mockPointId]: {
                initialConcentration: inp.stock_conc_mg_L,
                initialUncertainty: inp.stock_U_perc_k2,
                unit: 'mg/L',
                steps: [
                    {
                        id: "cs-step-1",
                        dilutionFlask: mockFlaskId,
                        withdrawals: [{ id: "cs-w-1", pipette: mockPipetteId, volume: inp.step1_vol_mL }]
                    },
                    {
                        id: "cs-step-2",
                        dilutionFlask: mockFlaskId,
                        withdrawals: [{ id: "cs-w-2", pipette: mockPipetteId, volume: inp.step2_vol_mL }]
                    }
                ],
                results: null
            }
        };

        actionCalculateCalibrationSolutionUncertainty(mockPointId);
        calSolRes = deepCopy(appState.calibrationSolutionUncertainty[mockPointId]?.results);
        if (!calSolRes) throw new Error("Calcolo soluzione di taratura non ha prodotto risultati.");
    } catch (e) {
        return { error: e.message };
    } finally {
        appState.calibration = backupCalibration;
        appState.calibrationSolutionUncertainty = backupCalSol;
        appState.libraries = backupLibraries;
    }

    const comparison = {};
    let allTestsPassed = true;

    const passConc = Math.abs(calSolRes.finalConcentration - exp.final_conc) < 0.001;
    if (!passConc) allTestsPassed = false;
    comparison[`Concentrazione Finale (${inp.target_unit})`] = {
        calculated: calSolRes.finalConcentration.toFixed(4),
        expected: exp.final_conc.toFixed(4),
        pass: passConc,
        difference: calSolRes.finalConcentration - exp.final_conc
    };

    const passUrel = Math.abs(calSolRes.u_comp_rel_perc - exp.u_comp_rel_perc) < 0.001;
    if (!passUrel) allTestsPassed = false;
    comparison['u_composta relativa (%)'] = {
        calculated: calSolRes.u_comp_rel_perc.toFixed(4),
        expected: exp.u_comp_rel_perc.toFixed(4),
        pass: passUrel,
        difference: calSolRes.u_comp_rel_perc - exp.u_comp_rel_perc
    };

    const passUabs = Math.abs(calSolRes.u_comp - exp.u_comp_abs) < 0.001;
    if (!passUabs) allTestsPassed = false;
    comparison[`u_composta assoluta (${inp.target_unit})`] = {
        calculated: calSolRes.u_comp.toFixed(4),
        expected: exp.u_comp_abs.toFixed(4),
        pass: passUabs,
        difference: calSolRes.u_comp - exp.u_comp_abs
    };

    const calculationSteps = [
        {
            step: "Conversione Standard Madre",
            formula: "$$C_0(\\mu g/L) = C_0(mg/L) \\cdot 1000$$",
            value: `${(inp.stock_conc_mg_L * 1000).toFixed(0)} ${inp.target_unit}`,
            notes: `u_rel(CRM) = ${(inp.stock_U_perc_k2 / 2).toFixed(2)}% (k=2)`
        },
        {
            step: "Diluizione 1 + Diluizione 2",
            formula: "$$C_{fin} = C_0 \\cdot \\frac{V_1}{V_{m1}} \\cdot \\frac{V_2}{V_{m2}}$$",
            value: `${calSolRes.finalConcentration.toFixed(4)} ${inp.target_unit}`,
            notes: `${inp.step1_vol_mL}->${inp.step1_flask_mL} mL e ${inp.step2_vol_mL}->${inp.step2_flask_mL} mL`
        },
        {
            step: "Incertezza Composta Finale",
            formula: "$$u_{comp} = \\sqrt{u_{CRM}^2 + u_{pip1}^2 + u_{m1}^2 + u_{pip2}^2 + u_{m2}^2}$$",
            value: `${calSolRes.u_comp_rel_perc.toFixed(4)} % (${calSolRes.u_comp.toFixed(4)} ${inp.target_unit})`,
            notes: "Calcolato da actionCalculateCalibrationSolutionUncertainty"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeGuaranteedUncertaintyValidation(testCase) {
    const inp = testCase.inputs;
    const exp = testCase.expectedResults;

    const mockSampleId = 9004;
    const mockProjectState = {
        project: { method: "Method_Mock" },
        samples: [{ id: mockSampleId, name: "GuarMock", expectedValue: inp.expected_value, mode: 'standard' }],
        results: { [mockSampleId]: { statistics: { mean: inp.expected_value, cv_percent: 1.0, n: 10 } } },
        treatments: [{
            id: "tr-guar-mock",
            sampleId: mockSampleId,
            treatments: [{
                id: "tg-1",
                type: 'diluizione',
                dilutionType: 'bringToVolume',
                dilutionFlask: "Flask_100",
                withdrawals: [{ id: "wg-1", pipette: "Pip_A", volume: inp.withdrawal_vol_mL }]
            }]
        }],
        libraries: {
            methods: {
                "Method_Mock": {
                    cv_perc: inp.method_cv_max_perc,
                    u_icv_perc: inp.method_icv_max_perc,
                    u_rif_perc: inp.method_rif_U_perc_k2
                }
            },
            pipettes: {
                "Pip_A": {
                    calibrationPoints: [
                        { volume: 1, U_rel_percent: inp.pipette_A_U_perc_1_5_10[0] },
                        { volume: 5, U_rel_percent: inp.pipette_A_U_perc_1_5_10[1] },
                        { volume: 10, U_rel_percent: inp.pipette_A_U_perc_1_5_10[2] }
                    ]
                },
                "Pip_B": {
                    calibrationPoints: [
                        { volume: 1, U_rel_percent: inp.pipette_B_equiv_U_perc_1_5_10[0] },
                        { volume: 5, U_rel_percent: inp.pipette_B_equiv_U_perc_1_5_10[1] },
                        { volume: 10, U_rel_percent: inp.pipette_B_equiv_U_perc_1_5_10[2] }
                    ]
                },
                "Pip_Other": {
                    calibrationPoints: [
                        { volume: 0.5, U_rel_percent: inp.pipette_other_non_equiv_U_perc[0] },
                        { volume: 2, U_rel_percent: inp.pipette_other_non_equiv_U_perc[1] }
                    ]
                }
            },
            glassware: {
                "Flask_100": { volume: inp.flask_vol_mL, uncertainty: inp.flask_tol_mL }
            }
        }
    };

    const gPipU = findGuaranteedPipetteUncertainty("Pip_A", inp.withdrawal_vol_mL, mockProjectState);
    const guarRes = calculateGuaranteedExpandedUncertainty(mockSampleId, mockProjectState);
    if (guarRes.error) return { error: guarRes.error };

    const prepContrib = guarRes.contributions.find(c => c.name.includes('Preparazione'));
    const calcPrepPerc = prepContrib ? prepContrib.value * 100 : 0;

    const comparison = {};
    let allTestsPassed = true;

    const passPip = Math.abs(gPipU - exp.guaranteed_pipette_U_perc) < 1e-9;
    if (!passPip) allTestsPassed = false;
    comparison['Pipetta Garantita U% (k=2)'] = {
        calculated: gPipU.toFixed(3),
        expected: exp.guaranteed_pipette_U_perc.toFixed(3),
        pass: passPip,
        difference: gPipU - exp.guaranteed_pipette_U_perc
    };

    const passPrep = Math.abs(calcPrepPerc - exp.u_prep_rel_perc) < 0.001;
    if (!passPrep) allTestsPassed = false;
    comparison['u_Preparazione Garantita (%)'] = {
        calculated: calcPrepPerc.toFixed(4),
        expected: exp.u_prep_rel_perc.toFixed(4),
        pass: passPrep,
        difference: calcPrepPerc - exp.u_prep_rel_perc
    };

    const passUrel = Math.abs(guarRes.U_rel_perc - exp.U_rel_perc) < 0.01;
    if (!passUrel) allTestsPassed = false;
    comparison['U Garantita (%)'] = {
        calculated: guarRes.U_rel_perc.toFixed(4),
        expected: exp.U_rel_perc.toFixed(4),
        pass: passUrel,
        difference: guarRes.U_rel_perc - exp.U_rel_perc
    };

    const passUabs = Math.abs(guarRes.U_abs - exp.U_abs) < 0.01;
    if (!passUabs) allTestsPassed = false;
    comparison['U Garantita (Assoluta)'] = {
        calculated: guarRes.U_abs.toFixed(4),
        expected: exp.U_abs.toFixed(4),
        pass: passUabs,
        difference: guarRes.U_abs - exp.U_abs
    };

    const calculationSteps = [
        {
            step: "Raggruppamento Pipette Equivalenti",
            formula: "$$\\max(U_{Pip\\_A}, U_{Pip\\_B}) \\text{ su } [1, 5]\\ mL$$",
            value: `${gPipU.toFixed(3)} %`,
            notes: "Pip_Other (profilo [0,5; 2] mL) esclusa correttamente dal gruppo"
        },
        {
            step: "Incertezza Preparazione Garantita (u_prep%)",
            formula: "$$u_{prep} = \\sqrt{(U_{rif}/2)^2 + (U_{pip,max}/2)^2 + (tol/(\\sqrt{3}\\cdot V))^2}$$",
            value: `${calcPrepPerc.toFixed(4)} %`,
            notes: "Calcolato da calculateGuaranteedPreparationUncertainty"
        },
        {
            step: "Aggregazione Incertezza Massima Garantita",
            formula: "$$U_{gar}\\% = 2 \\cdot \\sqrt{CV_{max}^2 + (ICV_{max}/\\sqrt{3})^2 + u_{prep}^2}$$",
            value: `${guarRes.U_rel_perc.toFixed(4)} % (U_abs = ${guarRes.U_abs.toFixed(4)})`,
            notes: "k = 2 fisso, v_eff = Infinito (calculateGuaranteedExpandedUncertainty)"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeRegressionIcvValidation(testCase) {
    const inp = testCase.inputs;
    const exp = testCase.expectedResults;

    const backupCalibration = deepCopy(appState.calibration);
    const backupSamples = deepCopy(appState.samples);
    const backupTreatments = deepCopy(appState.treatments);

    let resHigh = null;
    let resLow = null;
    try {
        appState.samples = [];
        appState.treatments = [];
        appState.calibration.points = inp.cal_x.map((x, idx) => ({
            id: idx + 1,
            x: x,
            y: inp.cal_y[idx]
        }));
        appState.calibration.manualSample = { xk: inp.sample_xk, p: inp.sample_p };

        // Caso A: ICV alto -> deve vincere 'Controllo Taratura'
        appState.calibration.max_rsd_icv = inp.high_rsd_icv_perc;
        actionCalculateRegression();
        if (appState.calibration.results?.error) throw new Error(appState.calibration.results.error);
        resHigh = deepCopy(appState.calibration.results.samples.find(s => s.sampleName === "Campione Manuale"));

        // Caso B: ICV basso -> deve vincere 'Incertezza Taratura'
        appState.calibration.max_rsd_icv = inp.low_rsd_icv_perc;
        actionCalculateRegression();
        if (appState.calibration.results?.error) throw new Error(appState.calibration.results.error);
        resLow = deepCopy(appState.calibration.results.samples.find(s => s.sampleName === "Campione Manuale"));

        if (!resHigh || !resLow) throw new Error("Risultati del campione manuale non trovati nella regressione.");
    } catch (e) {
        return { error: e.message };
    } finally {
        appState.calibration = backupCalibration;
        appState.samples = backupSamples;
        appState.treatments = backupTreatments;
    }

    const comparison = {};
    let allTestsPassed = true;

    const passUxRetta = Math.abs(resHigh.ux_calib_orig - exp.ux_retta) < 0.001;
    if (!passUxRetta) allTestsPassed = false;
    comparison['u_x da Retta (orig.)'] = {
        calculated: resHigh.ux_calib_orig.toFixed(4),
        expected: exp.ux_retta.toFixed(4),
        pass: passUxRetta,
        difference: resHigh.ux_calib_orig - exp.ux_retta
    };

    const passUxIcv = Math.abs(resHigh.ux - exp.ux_icv_high) < 0.001;
    if (!passUxIcv) allTestsPassed = false;
    comparison['u_finale (ICV alto 10%)'] = {
        calculated: resHigh.ux.toFixed(4),
        expected: exp.ux_icv_high.toFixed(4),
        pass: passUxIcv,
        difference: resHigh.ux - exp.ux_icv_high
    };

    const passUrelHigh = Math.abs(resHigh.ux_rel_perc - exp.u_rel_perc_high) < 0.001;
    if (!passUrelHigh) allTestsPassed = false;
    comparison['u_finale % (ICV alto 10%)'] = {
        calculated: resHigh.ux_rel_perc.toFixed(4),
        expected: exp.u_rel_perc_high.toFixed(4),
        pass: passUrelHigh,
        difference: resHigh.ux_rel_perc - exp.u_rel_perc_high
    };

    const passSourceHigh = resHigh.source === exp.source_high;
    if (!passSourceHigh) allTestsPassed = false;
    comparison['Fonte selezionata (ICV alto)'] = {
        calculated: resHigh.source,
        expected: exp.source_high,
        pass: passSourceHigh,
        difference: NaN
    };

    const passUxLow = Math.abs(resLow.ux - exp.ux_final_low) < 0.001;
    if (!passUxLow) allTestsPassed = false;
    comparison['u_finale (ICV basso 1%)'] = {
        calculated: resLow.ux.toFixed(4),
        expected: exp.ux_final_low.toFixed(4),
        pass: passUxLow,
        difference: resLow.ux - exp.ux_final_low
    };

    const passSourceLow = resLow.source === exp.source_low;
    if (!passSourceLow) allTestsPassed = false;
    comparison['Fonte selezionata (ICV basso)'] = {
        calculated: resLow.source,
        expected: exp.source_low,
        pass: passSourceLow,
        difference: NaN
    };

    const calculationSteps = [
        {
            step: "Incertezza da Retta dei Minimi Quadrati",
            formula: "$$u_x(retta)$$",
            value: resHigh.ux_calib_orig.toFixed(4),
            notes: `Per x_k = ${inp.sample_xk}, p = ${inp.sample_p}`
        },
        {
            step: "Caso ICV alto (10%)",
            formula: "$$u_{ICV} = \\frac{RSD_{ICV}}{\\sqrt{3} \\cdot 100} \\cdot |x_k|$$",
            value: `${resHigh.ux.toFixed(4)} (${resHigh.ux_rel_perc.toFixed(4)}%)`,
            notes: `Fonte selezionata: ${resHigh.source} (u_ICV > u_retta)`
        },
        {
            step: "Caso ICV basso (1%)",
            formula: "$$\\max(u_{retta}, u_{ICV})$$",
            value: `${resLow.ux.toFixed(4)} (u_ICV = ${resLow.ux_icv.toFixed(4)})`,
            notes: `Fonte selezionata: ${resLow.source} (u_retta > u_ICV)`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeDescriptiveStatsRecoveryValidation(testCase) {
    const { data, nominal_value } = testCase.inputs;
    const exp = testCase.expectedResults;

    const stats = calculateDescriptiveStatistics(data, nominal_value);
    if (!stats) {
        return { error: "Impossibile calcolare le statistiche descrittive." };
    }

    const comparison = {};
    let allTestsPassed = true;

    const checks = [
        ['Media', stats.mean, exp.mean],
        ['CV (%)', stats.cv_percent, exp.cv_percent],
        ['Limite Ripetibilità (r)', stats.repeatability_limit_r, exp.repeatability_limit_r],
        ['Limite Ripetibilità (r%)', stats.repeatability_limit_r_percent, exp.repeatability_limit_r_percent],
        ['Recupero (%)', stats.recovery, exp.recovery_percent]
    ];

    checks.forEach(([label, calcVal, expVal]) => {
        const pass = Math.abs(calcVal - expVal) < 0.001;
        if (!pass) allTestsPassed = false;
        comparison[label] = {
            calculated: calcVal.toFixed(4),
            expected: expVal.toFixed(4),
            pass: pass,
            difference: calcVal - expVal
        };
    });

    const calculationSteps = [
        {
            step: "Media e Deviazione Standard",
            formula: "$$\\bar{x},\\ s,\\ CV\\% = \\frac{s}{\\bar{x}} \\cdot 100$$",
            value: `Media = ${stats.mean.toFixed(4)}, s = ${stats.stdDev.toFixed(4)}, CV% = ${stats.cv_percent.toFixed(4)}%`,
            notes: `n = ${stats.n}`
        },
        {
            step: "Limite di Ripetibilità (r e r%)",
            formula: "$$r = t_{95}(n-1) \\cdot \\sqrt{2} \\cdot s;\\ r\\% = \\frac{r}{\\bar{x}} \\cdot 100$$",
            value: `r = ${stats.repeatability_limit_r.toFixed(4)} (${stats.repeatability_limit_r_percent.toFixed(4)}%)`,
            notes: `Con t(9) = ${stats.t_value}`
        },
        {
            step: "Recupero Percentuale",
            formula: "$$Rec\\% = \\frac{\\bar{x}}{V_{nominale}} \\cdot 100$$",
            value: `${stats.recovery.toFixed(4)} %`,
            notes: `Rispetto a V_nominale = ${nominal_value} (calculateDescriptiveStatistics)`
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}

function executeSstRawWeightsValidation(testCase) {
    const { volume_mL, sst_weighings } = testCase.inputs;
    const exp = testCase.expectedResults;

    const { netWeights, concentrations } = calculateSSTConcentrations(sst_weighings, volume_mL);
    if (concentrations.length !== exp.concentrations_mg_L.length) {
        return { error: `Attese ${exp.concentrations_mg_L.length} concentrazioni SST, ottenute ${concentrations.length}.` };
    }
    const stats = calculateDescriptiveStatistics(concentrations);
    if (!stats) {
        return { error: "Impossibile calcolare le statistiche sulle concentrazioni SST." };
    }

    const comparison = {};
    let allTestsPassed = true;

    concentrations.forEach((cVal, idx) => {
        const expVal = exp.concentrations_mg_L[idx];
        const pass = Math.abs(cVal - expVal) < 0.001;
        if (!pass) allTestsPassed = false;
        comparison[`Concentrazione Replica ${idx + 1} (mg/L)`] = {
            calculated: cVal.toFixed(4),
            expected: expVal.toFixed(4),
            pass: pass,
            difference: cVal - expVal
        };
    });

    const statChecks = [
        ['Media SST (mg/L)', stats.mean, exp.mean_mg_L],
        ['Deviazione Standard SST (mg/L)', stats.stdDev, exp.std_dev_mg_L],
        ['CV% SST', stats.cv_percent, exp.cv_percent]
    ];

    statChecks.forEach(([label, calcVal, expVal]) => {
        const pass = Math.abs(calcVal - expVal) < 0.001;
        if (!pass) allTestsPassed = false;
        comparison[label] = {
            calculated: calcVal.toFixed(4),
            expected: expVal.toFixed(4),
            pass: pass,
            difference: calcVal - expVal
        };
    });

    const calculationSteps = [
        {
            step: "Pesi Netti (m1 - m0)",
            formula: "$$W_{net} = m_1 - m_0\\ (g)$$",
            value: netWeights.map(w => w.toFixed(4) + " g").join("; "),
            notes: `Volume filtrato = ${volume_mL} mL (${(volume_mL / 1000).toFixed(2)} L)`
        },
        {
            step: "Conversione in Concentrazione (mg/L)",
            formula: "$$C = \\frac{W_{net} \\cdot 1000}{V_L}$$",
            value: concentrations.map(c => c.toFixed(2) + " mg/L").join("; "),
            notes: "Calcolato da calculateSSTConcentrations"
        },
        {
            step: "Statistiche sulle Concentrazioni SST",
            formula: "$$\\bar{C},\\ s,\\ CV\\%$$",
            value: `Media = ${stats.mean.toFixed(4)} mg/L, s = ${stats.stdDev.toFixed(4)} mg/L, CV = ${stats.cv_percent.toFixed(4)}%`,
            notes: "Calcolato da calculateDescriptiveStatistics"
        }
    ];

    return {
        testId: testCase.id,
        testName: testCase.name,
        inputs: testCase.inputs,
        comparison: comparison,
        allPassed: allTestsPassed,
        calculationSteps: calculationSteps,
        passCondition: testCase.passCondition,
        error: null
    };
}



