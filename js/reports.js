// =================================================================================
// GENERAZIONE REPORT SINGOLI E MULTI-PROGETTO (PDF, Excel, Word)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E2)
// =================================================================================

//=================================================
// --- REPORT GENERATION ---
//=================================================

function gatherMultiProjectReportData({ grouping }) {
    const reportData = {
        title: `Report Multi-Progetto`,
        subtitle: `Analisi comparativa di ${loadedProjectsData.length} progetti`,
        groupedBy: grouping,
        groups: []
    };

    const formatValue = (value) => {
        if (value === null || typeof value === 'undefined') return '-';
        if (value === 'Livello non presente' || value === 'N/A') return value;
        if (typeof value === 'number') {
            return formatNumberWithRules(value);
        }
        return String(value);
    };

    if (grouping === 'sample') {
        loadedProjectsData.forEach(projectState => {
            const projectGroup = {
                groupTitle: `Progetto: ${projectState.project.projectName || projectState.fileName}`,
                items: []
            };

            projectState.samples.forEach(sample => {
                const result = projectState.results[sample.id];
                const estesaResult = result ? calculateExpandedUncertainty(sample.id, projectState) : null;

                const content = [
                    { key: 'Nome campione', value: sample.name },
                    { key: 'Unità di misura', value: sample.unit },
                    { key: 'Valore nominale', value: result?.statistics?.nominalValue },
                    { key: 'Media', value: result?.statistics?.mean },
                    { key: 'Scarto tipo', value: result?.statistics?.stdDev },
                    { key: 'CV%', value: result?.statistics?.cv_percent },
                    { key: 'r', value: result?.statistics?.repeatability_limit_r },
                    { key: 'r%', value: result?.statistics?.repeatability_limit_r_percent },
                    { key: 'R%', value: result?.statistics?.recovery },
                    { key: 'U', value: estesaResult && !estesaResult.error ? estesaResult.U_abs : null },
                    { key: 'U%', value: estesaResult && !estesaResult.error ? estesaResult.U_rel_perc : null }
                ].map(item => ({ key: item.key, value: formatValue(item.value) }));

                projectGroup.items.push({
                    itemTitle: `Campione: ${sample.name}`,
                    blocks: [{ type: 'keyValue', content }]
                });
            });
            reportData.groups.push(projectGroup);
        });
    } else { // grouping === 'feature'
        const allSampleNames = [...new Set(loadedProjectsData.flatMap(p => p.samples.map(s => s.name)))].sort();
        const featureGroup = {
            groupTitle: "Report Comparativo per Caratteristica",
            items: []
        };

        loadedProjectsData.forEach(projectState => {
            const projectName = projectState.project.projectName || projectState.fileName;
            const projectSamples = projectState.samples;
            const projectResults = projectState.results;

            const headers = ['Caratteristica', ...allSampleNames];

            // Local cache for uncertainty calculations within this project
            const uncertaintyCache = new Map();
            const getMemoizedUncertainty = (sampleId) => {
                if (!uncertaintyCache.has(sampleId)) {
                    uncertaintyCache.set(sampleId, calculateExpandedUncertainty(sampleId, projectState));
                }
                return uncertaintyCache.get(sampleId);
            };

            const paramDefinitions = {
                'Unità di misura': (sampleName) => projectSamples.find(s => s.name === sampleName)?.unit,
                'Valore nominale': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.nominalValue : 'Livello non presente';
                },
                'Media': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.mean : 'Livello non presente';
                },
                'Scarto tipo': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.stdDev : 'Livello non presente';
                },
                'CV%': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.cv_percent : 'Livello non presente';
                },
                'r': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.repeatability_limit_r : 'Livello non presente';
                },
                'r%': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.repeatability_limit_r_percent : 'Livello non presente';
                },
                'R%': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    return sample ? projectResults[sample.id]?.statistics?.recovery : 'Livello non presente';
                },
                'U': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    if (!sample) return 'Livello non presente';
                    const estesaResult = getMemoizedUncertainty(sample.id);
                    return estesaResult && !estesaResult.error ? estesaResult.U_abs : null;
                },
                'U%': (sampleName) => {
                    const sample = projectSamples.find(s => s.name === sampleName);
                    if (!sample) return 'Livello non presente';
                    const estesaResult = getMemoizedUncertainty(sample.id);
                    return estesaResult && !estesaResult.error ? estesaResult.U_rel_perc : null;
                }
            };

            const orderedParamNames = Object.keys(paramDefinitions);

            const rows = orderedParamNames.map(paramName => {
                const rowData = [paramName];
                allSampleNames.forEach(sampleName => {
                    rowData.push(formatValue(paramDefinitions[paramName](sampleName)));
                });
                return rowData;
            });

            featureGroup.items.push({
                itemTitle: `Dati Progetto: ${projectName}`,
                blocks: [{ type: 'table', content: { headers, rows } }]
            });
        });

        reportData.groups.push(featureGroup);
    }

    return reportData;
}


function gatherMultiProjectExcelData({ grouping }) {
    const formatValue = (value) => {
        if (value === null || typeof value === 'undefined' || value === 'N/A') return 'N/A';
        if (value === 'Livello non presente') return value;
        if (typeof value === 'number') {
            // Use the new formatting rule and convert back to a number for Excel
            const formattedString = formatNumberWithRules(value);
            const num = parseFloat(formattedString);
            return isNaN(num) ? formattedString : num;
        }
        return String(value);
    };

    if (grouping === 'feature') {
        const allSampleNames = [...new Set(loadedProjectsData.flatMap(p => p.samples.map(s => s.name)))].sort();
        const headers = ['Nome progetto', 'Componente', 'Caratteristica', ...allSampleNames];
        const allRows = [];

        loadedProjectsData.forEach(projectState => {
            const projectName = projectState.project.projectName || projectState.fileName;
            // From the image, component seems to be derived from project name, e.g. 'Crisene' from 'Crisene_20250921'
            const component = (projectState.project.component || projectName.split('_')[0]) || 'N/D';

            // Local cache for uncertainty calculations within this project
            const uncertaintyCache = new Map();
            const getMemoizedUncertainty = (sampleId) => {
                if (!uncertaintyCache.has(sampleId)) {
                    uncertaintyCache.set(sampleId, calculateExpandedUncertainty(sampleId, projectState));
                }
                return uncertaintyCache.get(sampleId);
            };

            const paramDefinitions = {
                'Unità di misura': (sampleName) => projectState.samples.find(s => s.name === sampleName)?.unit,
                'Valore nominale': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.nominalValue : 'Livello non presente';
                },
                'Media': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.mean : 'Livello non presente';
                },
                'Scarto tipo': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.stdDev : 'Livello non presente';
                },
                'CV%': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.cv_percent : 'Livello non presente';
                },
                'r': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.repeatability_limit_r : 'Livello non presente';
                },
                'r%': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.repeatability_limit_r_percent : 'Livello non presente';
                },
                'R%': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    return sample ? projectState.results[sample.id]?.statistics?.recovery : 'Livello non presente';
                },
                'U': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    if (!sample) return 'Livello non presente';
                    const estesaResult = getMemoizedUncertainty(sample.id);
                    return estesaResult && !estesaResult.error ? estesaResult.U_abs : null;
                },
                'U%': (sampleName) => {
                    const sample = projectState.samples.find(s => s.name === sampleName);
                    if (!sample) return 'Livello non presente';
                    const estesaResult = getMemoizedUncertainty(sample.id);
                    return estesaResult && !estesaResult.error ? estesaResult.U_rel_perc : null;
                }
            };
            const orderedParamNames = ['Unità di misura', 'Valore nominale', 'Media', 'Scarto tipo', 'CV%', 'r', 'r%', 'R%', 'U', 'U%'];

            orderedParamNames.forEach(paramName => {
                const newRow = [projectName, component, paramName];
                allSampleNames.forEach(sampleName => {
                    const value = paramDefinitions[paramName](sampleName);
                    newRow.push(formatValue(value));
                });
                allRows.push(newRow);
            });
        });
        return { headers, rows: allRows };

    } else { // grouping === 'sample'
        const headers = ['Nome progetto', 'Componente', 'Nome campione', 'Unità di misura', 'Valore nominale', 'Media', 'Scarto tipo', 'CV%', 'r', 'r%', 'R%', 'U', 'U%'];
        const allRows = [];

        loadedProjectsData.forEach(projectState => {
            const projectName = projectState.project.projectName || projectState.fileName;
            const component = (projectState.project.component || projectName.split('_')[0]) || 'N/D';

            projectState.samples.forEach(sample => {
                const result = projectState.results[sample.id];
                const estesaResult = result ? calculateExpandedUncertainty(sample.id, projectState) : null;

                const newRow = [
                    projectName,
                    component,
                    sample.name,
                    sample.unit,
                    result?.statistics?.nominalValue,
                    result?.statistics?.mean,
                    result?.statistics?.stdDev,
                    result?.statistics?.cv_percent,
                    result?.statistics?.repeatability_limit_r,
                    result?.statistics?.repeatability_limit_r_percent,
                    result?.statistics?.recovery, // R%
                    estesaResult && !estesaResult.error ? estesaResult.U_abs : null,
                    estesaResult && !estesaResult.error ? estesaResult.U_rel_perc : null
                ].map(formatValue);
                allRows.push(newRow);
            });
        });
        return { headers, rows: allRows };
    }
}

function generateMultiProjectExcelReport({ grouping }) {
    const { headers, rows } = gatherMultiProjectExcelData({ grouping });

    if (!rows || rows.length === 0) {
        showToast("Nessun dato valido da esportare per i progetti caricati.", 'warning');
        return;
    }

    const wb = XLSX.utils.book_new();
    const ws_data = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);

    // Auto-fit columns
    const cols = headers.map((header, i) => ({
        wch: rows.reduce((w, r) => Math.max(w, String(r[i] || '').length), String(header).length)
    }));
    ws['!cols'] = cols;

    XLSX.utils.book_append_sheet(wb, ws, 'Report Multi-progetto');
    XLSX.writeFile(wb, `Report_Multi_Progetto_${grouping}.xlsx`);
}

// Funzione helper per convertire i dati in formato tabella (usato da Excel)
// nel formato gerarchico richiesto dai generatori di report PDF e Word.
function convertExcelDataToReportData(excelData, grouping) {
    const reportData = {
        title: `Report Multi-Progetto`,
        subtitle: `Dati aggregati per ${loadedProjectsData.length} progetti`,
        groupedBy: grouping,
        groups: []
    };

    const group = {
        // Il titolo del gruppo principale nella pagina del report
        groupTitle: grouping === 'feature' ? "Tabella Comparativa per Caratteristica" : "Tabella Riassuntiva per Campione",
        items: [{
            // Il titolo della singola tabella
            itemTitle: `Dati raggruppati per: ${grouping}`,
            blocks: [{
                type: 'table',
                content: {
                    headers: excelData.headers,
                    rows: excelData.rows
                }
            }]
        }]
    };

    reportData.groups.push(group);
    return reportData;
}


function actionGenerateMultiProjectReport(format) {
    const grouping = document.querySelector('input[name="multireport-grouping"]:checked').value;

    if (loadedProjectsData.length === 0) {
        showToast("Nessun progetto caricato. Caricare i file di progetto prima di generare un report.", 'warning');
        return;
    }

    try {
        if (format === 'excel') {
            // Il percorso per Excel rimane invariato, dato che ha già la logica corretta.
            generateMultiProjectExcelReport({ grouping });
        } else {
            // PERCORSO UNIFICATO per PDF e WORD
            // 1. Raccogliamo i dati usando la stessa funzione dell'export Excel.
            const excelData = gatherMultiProjectExcelData({ grouping });

            if (!excelData || excelData.rows.length === 0) {
                 showToast("Nessun dato valido da esportare per i progetti caricati.", 'warning');
                 return;
            }

            // 2. Convertiamo i dati tabellari nel formato gerarchico atteso dai report.
            const reportData = convertExcelDataToReportData(excelData, grouping);

            // 3. Generiamo il report specifico.
            if (format === 'pdf') {
                generatePdfReport(reportData);
            } else if (format === 'word') {
                generateDocxReport(reportData).catch(e => { throw e; });
            }
        }
    } catch (e) {
        console.error(`Error generating multi-project ${format} report:`, e);
        showToast(`Si è verificato un errore durante la generazione del report ${format}. Controlla la console per i dettagli.`, 'error');
    }
}

function generatePdfReport(reportData) {
    const { jsPDF } = window.jspdf;

    // --- MODIFICA PER REPORT MULTIPROGETTO ---
    const isMultiProjectReport = reportData.title.includes('Multi-Progetto');
    const orientation = isMultiProjectReport ? 'l' : 'p'; // 'l' per landscape
    const doc = new jsPDF({ orientation: orientation, unit: 'mm', format: 'a4' });
    const tableFontSize = isMultiProjectReport ? 7 : 9; // Usa un font più piccolo per tabelle larghe
    const tableCellPadding = isMultiProjectReport ? 1 : 1.5;
    const pageHeight = orientation === 'l' ? 190 : 280; // Margini per landscape vs portrait
    const pageWidth = orientation === 'l' ? 277 : 180; // Larghezza testo per landscape vs portrait
    // --- FINE MODIFICA ---


    doc.setFontSize(18);
    doc.text(reportData.title, 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(reportData.subtitle, 14, 30);

    let yPos = 45;

    const checkNewPage = (neededHeight) => {
        if (yPos + neededHeight > pageHeight) { // Usa altezza pagina dinamica
            doc.addPage();
            yPos = 20;
        }
    };

    reportData.groups.forEach(group => {
        checkNewPage(20);
        doc.setFontSize(16);
        doc.setTextColor(0, 0, 0);
        doc.text(group.groupTitle, 14, yPos);
        yPos += 8;

        group.items.forEach(item => {
            checkNewPage(15);
            doc.setFontSize(13);
            doc.setTextColor(50, 50, 50);
            doc.text(item.itemTitle, 14, yPos);
            yPos += 7;

            item.blocks.forEach(block => {
                if (block.type === 'table' || block.type === 'keyValue') {
                    const headers = (block.type === 'table') ? [block.content.headers] : [['Parametro', 'Valore']];
                    const rows = (block.type === 'table') ? block.content.rows : block.content.map(kv => [kv.key, kv.value]);

                    if (rows.length > 0) {
                        checkNewPage(20); // Min height for a table
                        doc.autoTable({
                            startY: yPos,
                            head: headers,
                            body: rows,
                            theme: 'grid',
                            headStyles: { fillColor: [75, 75, 75] },
                            styles: { fontSize: tableFontSize, cellPadding: tableCellPadding }, // USA LE VARIABILI
                            margin: { left: 14, right: 14 }
                        });
                        yPos = doc.autoTable.previous.finalY + 8;
                    }
                } else if (block.type === 'summary') {
                    checkNewPage(15);
                    doc.setFontSize(10);
                    const summaryText = block.content.replace(/<br>/g, '\n').replace(/<[^>]*>?/gm, '');
                    const splitText = doc.splitTextToSize(summaryText, pageWidth); // Usa larghezza pagina dinamica
                    doc.text(splitText, 14, yPos);
                    yPos += (splitText.length * 4) + 5;
                } else if (block.type === 'log') {
                     checkNewPage(15);
                     doc.setFontSize(11);
                     doc.setTextColor(0, 0, 0);
                     doc.text(block.title, 14, yPos);
                     yPos += 5;
                     doc.setFontSize(9);
                     block.content.forEach(logItem => {
                         checkNewPage(5);
                         let color = [0,0,0]; // black
                         if(logItem.type === 'error') color = [200,0,0];
                         if(logItem.type === 'warning') color = [200, 100, 0];
                         doc.setTextColor(...color);
                         doc.text(`- ${logItem.message}`, 16, yPos, { maxWidth: pageWidth }); // Usa larghezza pagina dinamica
                         yPos += 5;
                     });
                     yPos += 5;
                }
            });
        });
    });

    doc.save(`Report_${reportData.title.replace(/[: ]/g, '_')}.pdf`);
}

function generateXlsxReport(reportData) {
    const wb = XLSX.utils.book_new();

    reportData.groups.forEach(group => {
        const ws_data = [];

        ws_data.push([reportData.title]);
        ws_data.push([reportData.subtitle]);
        ws_data.push([]); // Spacer

        group.items.forEach(item => {
            ws_data.push([item.itemTitle]);

            item.blocks.forEach(block => {
                if (block.type === 'table' || block.type === 'keyValue') {
                    const headers = (block.type === 'table') ? block.content.headers : ['Parametro', 'Valore'];
                    const rows = (block.type === 'table') ? block.content.rows : block.content.map(kv => [kv.key, kv.value]);
                    ws_data.push(headers);
                    rows.forEach(row => ws_data.push(row));
                } else if (block.type === 'summary') {
                    ws_data.push(['Riepilogo']);
                    ws_data.push([block.content.replace(/<br>/g, '\n').replace(/<[^>]*>?/gm, '')]);
                } else if (block.type === 'log') {
                    ws_data.push([block.title]);
                    block.content.forEach(logItem => ws_data.push([`[${logItem.type}]`, logItem.message]));
                }
                ws_data.push([]); // Spacer
            });
            ws_data.push([]);
        });

        const ws = XLSX.utils.aoa_to_sheet(ws_data);
        const safeSheetName = group.groupTitle.replace(/[\*\[\]\:\/\\?\']+/g, "").substring(0, 31);
        XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
    });

    XLSX.writeFile(wb, `Report_${reportData.title.replace(/[: ]/g, '_')}.xlsx`);
}

async function generateDocxReport(reportData) {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableCell, TableRow, WidthType } = docx;

    const children = [
        new Paragraph({ text: reportData.title, heading: HeadingLevel.TITLE }),
        new Paragraph({ text: reportData.subtitle, heading: HeadingLevel.HEADING_1 }),
        new Paragraph(""),
    ];

    reportData.groups.forEach(group => {
        children.push(new Paragraph({ text: group.groupTitle, heading: HeadingLevel.HEADING_2 }));

        group.items.forEach(item => {
            children.push(new Paragraph({ text: item.itemTitle, heading: HeadingLevel.HEADING_3 }));

            item.blocks.forEach(block => {
                if (block.type === 'table' || block.type === 'keyValue') {
                    const headers = (block.type === 'table') ? block.content.headers : ['Parametro', 'Valore'];
                    const dataRows = (block.type === 'table') ? block.content.rows : block.content.map(kv => [kv.key, kv.value]);

                    if (dataRows.length > 0) {
                        const tableRows = [
                            new TableRow({
                                children: headers.map(header => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: header, bold: true })] })] })),
                                tableHeader: true,
                            })
                        ];
                        dataRows.forEach(row => {
                            tableRows.push(new TableRow({
                                children: row.map(cell => new TableCell({ children: [new Paragraph(String(cell))] }))
                            }));
                        });
                        const table = new Table({ rows: tableRows, width: { size: 100, type: WidthType.PERCENTAGE } });
                        children.push(table);
                    }
                } else if (block.type === 'summary') {
                    const summaryLines = block.content.replace(/<br>/g, '\n').replace(/<[^>]*>?/gm, '').split('\n');
                    summaryLines.forEach(line => children.push(new Paragraph(line)));
                } else if (block.type === 'log') {
                     children.push(new Paragraph({children: [new TextRun({text: block.title, bold: true})]}));
                     block.content.forEach(logItem => {
                        children.push(new Paragraph(`- ${logItem.message}`));
                    });
                }
                 children.push(new Paragraph("")); // Spacer
            });
        });
    });

    const doc = new Document({ sections: [{ children }] });

    const blob = await Packer.toBlob(doc);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Report_${reportData.title.replace(/[: ]/g, '_')}.docx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Nota: il motore di validazione e l'esportazione Verbale PDF/Word sono in js/validation.js.

function actionGenerateReport(format) {
    const reportData = gatherReportData();
    if (!reportData || reportData.groups.length === 0) {
        showToast("Nessun dato da esportare. Selezionare almeno una voce per il report.", 'warning');
        return;
    }

    try {
        if (format === 'pdf') {
            generatePdfReport(reportData);
        } else if (format === 'excel') {
            generateXlsxReport(reportData);
        } else if (format === 'word') {
            generateDocxReport(reportData).catch(e => { throw e; }); // Propagate async errors
        }
    } catch (e) {
        console.error(`Error generating ${format} report:`, e);
        showToast(`Si è verificato un errore durante la generazione del report ${format}. Controlla la console per i dettagli.`, 'error');
    }
}

function ensureReportSelectionsCompatibility() {
    if (!appState.reportSettings) {
        appState.reportSettings = getInitialAppState().reportSettings;
        return;
    }
    const defaults = getInitialAppState().reportSettings;
    if (!appState.reportSettings.grouping) appState.reportSettings.grouping = defaults.grouping;
    if (!appState.reportSettings.representation) appState.reportSettings.representation = defaults.representation;
    const currentSel = appState.reportSettings.selections || {};
    const mergedSel = {};
    Object.keys(defaults.selections).forEach(secKey => {
        mergedSel[secKey] = {
            ...defaults.selections[secKey],
            ...(currentSel[secKey] || {})
        };
    });
    appState.reportSettings.selections = mergedSel;
}

function gatherReportData() {
    ensureReportSelectionsCompatibility();
    const settings = appState.reportSettings;
    const reportData = {
        title: `Report di Progetto: ${appState.project.projectName}`,
        subtitle: `Metodo: ${appState.project.method || 'N/D'}, Componente: ${appState.project.component || 'N/D'}`,
        groupedBy: settings.grouping,
        groups: []
    };

    const sanitizeReportText = (val) => {
        if (val === null || typeof val === 'undefined') return '';
        return String(val)
            .replace(/≤/g, '<=')
            .replace(/≥/g, '>=')
            .replace(/→/g, '->')
            .replace(/∞/g, 'inf')
            .replace(/–|—/g, '-')
            .replace(/·/g, '-')
            .replace(/≈/g, '~');
    };

    const activeMethodId = appState.project?.method;
    const activeMethodObj = activeMethodId ? appState.libraries?.methods?.[activeMethodId] : null;

    const getMethodCriteriaAndBudgetBlocks = () => {
        const blocks = [];
        if (!activeMethodObj || typeof evaluateMethodBudgetCorrelation !== 'function') return blocks;
        const analysis = evaluateMethodBudgetCorrelation(activeMethodId, activeMethodObj);
        if (!analysis) return blocks;

        const perf = analysis.perf;
        const scopeLabel = (typeof METHOD_PMC_SCOPES !== 'undefined' && METHOD_PMC_SCOPES[perf.pmcScope])
            ? METHOD_PMC_SCOPES[perf.pmcScope]
            : 'Acque sotterranee e di scarico (PMC)';
        const tierLabel = (typeof METHOD_CRITERIA_TIERS !== 'undefined' && METHOD_CRITERIA_TIERS[perf.sourceTier])
            ? METHOD_CRITERIA_TIERS[perf.sourceTier].label
            : 'Livello 3 - Metodo ufficiale';

        const formatOpt = (val, suffix = '') => (val !== null && typeof val !== 'undefined' && Number.isFinite(Number(val)))
            ? `${Number(val)}${suffix}`
            : 'N/D';

        let targetText = 'Non impostata';
        if (analysis.hasTargetPerc && analysis.thresholds) {
            targetText = `u_SNPA (k=1) <= ${analysis.thresholds.uTargetK1.toFixed(2)}% | U_target (k=2) <= ${analysis.thresholds.UTargetK2.toFixed(2)}%`;
        } else if (analysis.hasTargetAbsPh && Number.isFinite(perf.uTargetAbsPh)) {
            targetText = `+- ${(2 * perf.uTargetAbsPh).toFixed(2)} pH (k=2)`;
        }

        const criteriaKv = [
            { key: 'Metodo Applicato', value: sanitizeReportText(activeMethodObj.name || activeMethodId) },
            { key: 'Norma / Riferimento Ufficiale', value: sanitizeReportText(perf.standardRef || 'N/D') },
            { key: 'Ambito di Applicazione', value: sanitizeReportText(scopeLabel) },
            { key: 'Livello Gerarchia Criteri', value: sanitizeReportText(tierLabel) },
            { key: 'Valore Limite di Riferimento (VL)', value: Number.isFinite(perf.refLegalLimit) ? `${perf.refLegalLimit} ${perf.limitUnit || ''}`.trim() : 'N/D' },
            { key: 'LOQ Massimo (<= 30% VL)', value: Number.isFinite(perf.loqMax) ? `${perf.loqMax} ${perf.limitUnit || ''}${analysis.loqRatioPerc !== null ? ` (${analysis.loqRatioPerc.toFixed(1)}% VL)` : ''}` : 'N/D' },
            { key: 'Campo di Applicazione (Range)', value: (Number.isFinite(perf.rangeMin) || Number.isFinite(perf.rangeMax)) ? `${formatOpt(perf.rangeMin, '')} - ${formatOpt(perf.rangeMax, '')} ${perf.limitUnit || ''}`.trim() : 'N/D' },
            { key: 'Recupero Accettabile (%)', value: (Number.isFinite(perf.recoveryMin) && Number.isFinite(perf.recoveryMax)) ? `${perf.recoveryMin}% - ${perf.recoveryMax}%` : 'N/D' },
            { key: 'Precisione Ripetibilità Max (CV%)', value: Number.isFinite(perf.cvMax) ? `${perf.cvMax}%` : `${Number(activeMethodObj.cv_perc || 0)}%` },
            { key: 'Target Incertezza (SNPA / Norma)', value: sanitizeReportText(targetText) }
        ];
        if (perf.notes) {
            criteriaKv.push({ key: 'Note Applicative', value: sanitizeReportText(perf.notes) });
        }

        blocks.push({
            title: 'Criteri Generali del Metodo e Norma',
            type: 'keyValue',
            content: criteriaKv
        });

        if (analysis.hasTargetPerc && analysis.thresholds) {
            const th = analysis.thresholds;
            const budgetRows = [
                ['Ripetibilità (CV% metodo)', `${Number(activeMethodObj.cv_perc || 0).toFixed(2)}%`, `${analysis.uRepK1.toFixed(2)}%`, `Consigliato <= ${th.cvUpperSuggested.toFixed(2)}%`],
                ['Controllo Taratura (ICV rett.)', `+- ${Number(activeMethodObj.u_icv_perc || 0).toFixed(2)}%`, `${analysis.uIcvK1.toFixed(2)}%`, `<= 1/3 u_target (${th.icvUpperHalfWidth.toFixed(2)}% semiamp.)`],
                ['CRM / Riferimento (U k=2)', `${Number(activeMethodObj.u_rif_perc || 0).toFixed(2)}%`, `${analysis.uCrmK1.toFixed(2)}%`, `Trascurabile <= ${th.UNegligibleK2.toFixed(2)}% | Max <= ${th.UUpperK2.toFixed(2)}%`],
                ['Base Garantita (CV + ICV + CRM)', `U (k=2) = ${analysis.UBaseWithCrmK2.toFixed(2)}%`, `${analysis.uBaseWithCrmK1.toFixed(2)}%`, `Saturazione budget: ${analysis.saturationPerc.toFixed(1)}%`],
                ['Margine Residuo Preparazione', `U_prep max (k=2) <= ${analysis.UPrepMarginK2.toFixed(2)}%`, `u_prep <= ${analysis.uPrepMarginK1.toFixed(2)}%`, analysis.uPrepMarginK1 > 0 ? 'Margine disponibile per vetreria/pipette/bilance' : 'Margine azzerato (fuori budget)']
            ];
            blocks.push({
                title: 'Scomposizione Budget Incertezza (Soglie Metodo)',
                type: 'table',
                content: {
                    headers: ['Contributo / Voce', 'Criterio Impostato', 'u (k=1) %', 'Soglia / Stato Budget'],
                    rows: budgetRows.map(r => r.map(sanitizeReportText))
                }
            });
        }

        const summaryLines = [
            `Esito Budget Metodo: ${sanitizeReportText(analysis.statusLabel)}`,
            ...(analysis.findings || []).map(f => `- ${sanitizeReportText(f)}`)
        ];
        blocks.push({
            title: 'Sintesi Budget Incertezza',
            type: 'summary',
            content: summaryLines.join('<br>')
        });

        return blocks;
    };

    const getMethodSuitabilityBlocks = (sampleId, idoneitaSelections, stdUncResultOverride = null) => {
        const blocks = [];
        if (!idoneitaSelections?.congruenza_snpa) return blocks;
        if (!activeMethodObj || typeof evaluateMethodSampleAcceptability !== 'function') return blocks;
        const sample = appState.samples.find(s => s.id === sampleId);
        const result = appState.results[sampleId];
        if (!sample || !result) return blocks;

        const stdRes = stdUncResultOverride || calculateExpandedUncertainty(sampleId, appState);
        const guarRes = (appState.ui?.showGuaranteedUncertainty && typeof calculateGuaranteedExpandedUncertainty === 'function')
            ? calculateGuaranteedExpandedUncertainty(sampleId, appState)
            : null;

        const evalRes = evaluateMethodSampleAcceptability({
            sample,
            result,
            standardUncResult: stdRes,
            guaranteedUncResult: guarRes,
            methodId: activeMethodId,
            method: activeMethodObj
        });
        if (!evalRes || !Array.isArray(evalRes.checks) || evalRes.checks.length === 0) return blocks;

        const statusBadgeText = evalRes.overallStatus === 'ok'
            ? 'IDONEO ALLO SCOPO'
            : (evalRes.overallStatus === 'fail' ? 'NON CONFORME AI CRITERI' : 'IDONEITA PARZIALE / DA COMPLETARE');

        blocks.push({
            title: 'Sintesi Idoneità Campione',
            type: 'keyValue',
            content: [
                { key: 'Metodo / Norma', value: sanitizeReportText(`${evalRes.methodName} (${evalRes.perf.standardRef || 'N/D'})`) },
                { key: 'Giudizio Complessivo', value: sanitizeReportText(statusBadgeText) }
            ]
        });

        blocks.push({
            title: 'Verifiche Prestazionali e Congruenza SNPA',
            type: 'table',
            content: {
                headers: ['Requisito Verificato', 'Valore Rilevato', 'Criterio / Limite', 'Esito', 'Note'],
                rows: evalRes.checks.map(chk => {
                    const esitoText = chk.status === 'ok' ? 'OK' : (chk.status === 'fail' ? 'NON CONFORME' : 'ATTENZIONE');
                    return [
                        sanitizeReportText(chk.label),
                        sanitizeReportText(chk.actualText),
                        sanitizeReportText(chk.criterionText),
                        esitoText,
                        sanitizeReportText(chk.note)
                    ];
                })
            }
        });

        return blocks;
    };

    // Helper functions to generate data blocks for each section (for extended view)
    const getStatisticaBlocks = (sampleId, selections) => {
        const blocks = [];
        const result = appState.results[sampleId];
        if (!result) return blocks;

        if (selections.dati_grezzi && result.originalData && result.originalData.length > 0) {
            blocks.push({
                title: 'Dati Grezzi',
                type: 'table',
                content: {
                    headers: ['Valore'],
                    rows: result.originalData.map(d => [d])
                }
            });
        }
        if (selections.log_analisi && result.log && result.log.length > 0) {
             blocks.push({
                title: 'Log di Analisi',
                type: 'log',
                content: result.log
            });
        }
        if (selections.statistiche_descrittive && result.statistics) {
            const stats = result.statistics;
            const format = (value) => formatNumberWithRules(value);
            const formatPercent = (value) => {
                const formatted = formatNumberWithRules(value);
                return formatted === 'N/A' ? 'N/A' : `${formatted} %`;
            };
            blocks.push({
                title: 'Statistiche Descrittive',
                type: 'keyValue',
                content: [
                    { key: 'Valore Nominale', value: format(stats.nominalValue) },
                    { key: 'N. Punti', value: stats.n }, // n is an integer, no formatting needed
                    { key: 'Media', value: format(stats.mean) },
                    { key: 'Minimo', value: format(stats.min) },
                    { key: 'Massimo', value: format(stats.max) },
                    { key: 'Deviazione Standard', value: format(stats.stdDev) },
                    { key: 'CV %', value: formatPercent(stats.cv_percent) },
                    { key: 'Limite Ripetibilità (r)', value: format(stats.repeatability_limit_r) },
                    { key: 'r %', value: formatPercent(stats.repeatability_limit_r_percent) },
                    { key: 'Recupero %', value: formatPercent(stats.recovery) }
                ].filter(item => item.value !== 'N/A')
            });
        }
        return blocks;
    };

    const getPreparazioneBlocks = (sampleId, selections) => {
        const blocks = [];
        const sample = appState.samples.find(s => s.id === sampleId);
        if (!sample) return blocks;

        if (selections.matrix_spike) {
            const spikeData = appState.spikeUncertainty[sampleId];
            if (spikeData && spikeData.results) {
                const useCommon = appState.spikeUncertainty.useCommonReferenceMaterial;
                const refMaterial = useCommon
                    ? appState.spikeUncertainty.commonReferenceMaterial
                    : spikeData;

                blocks.push({
                    title: 'Preparazione Matrix Spike',
                    type: 'summary',
                    content: spikeData.results.summary || 'Nessun riepilogo disponibile.'
                });

                const content = [
                    { key: 'Materiale di Riferimento - Codice Prodotto', value: refMaterial.productCode || 'N/D' },
                    { key: 'Materiale di Riferimento - Lotto', value: refMaterial.lot || 'N/D' },
                    { key: 'Concentrazione Finale Calcolata', value: `${formatNumberWithRules(spikeData.results.finalConcentration)} ${sample.unit || 'µg/L'}` },
                    { key: 'Incertezza tipo composta (u_c %)', value: `${formatNumberWithRules(spikeData.results.u_comp_rel_perc)} %` }
                ];

                blocks.push({
                    title: 'Risultati Matrix Spike',
                    type: 'keyValue',
                    content: content
                });
            }
        }
        if (selections.trattamenti) {
             const treatmentData = appState.treatments.find(t => t.sampleId === sampleId);
             if (treatmentData && treatmentData.results) {
                 blocks.push({
                    title: 'Trattamenti di Campioni e Estratti',
                    type: 'summary',
                    content: treatmentData.results.summary || 'Nessun riepilogo disponibile.'
                 });
                 blocks.push({
                    title: 'Risultati Trattamento',
                    type: 'keyValue',
                    content: [
                        { key: 'Concentrazione Finale Calcolata', value: `${formatNumberWithRules(treatmentData.results.finalConcentration)} ${sample.unit || 'µg/L'}` },
                        { key: 'Incertezza tipo composta (u_c %)', value: `${formatNumberWithRules(treatmentData.results.u_comp_rel_perc)} %` }
                    ]
                });
             }
        }
        return blocks;
    };

    const getTaraturaRettaBlocks = (sampleId, selections) => {
        const blocks = [];
        const cal = appState.calibration.results;
        if (!cal || cal.error) return blocks;

        if (selections.dati && cal.line) {
            blocks.push({
                title: 'Dati della Retta di Taratura',
                type: 'table',
                content: {
                    headers: ['Conc. (X)', 'Unità', 'Segnale (Y)'],
                    rows: appState.calibration.points.map(p => [p.x, p.unit, p.y])
                }
            });
        }
        if (selections.risultati && cal.line) {
            blocks.push({
                title: 'Risultati del Calcolo (Retta)',
                type: 'keyValue',
                content: [
                    { key: 'Equazione', value: `y = ${formatNumberWithRules(cal.line.b)}x + ${formatNumberWithRules(cal.line.a)}`},
                    { key: 'R²', value: formatNumberWithRules(cal.line.r2) },
                    { key: 's_yx', value: formatNumberWithRules(cal.line.s_yx) }
                ]
            });
        }
        if (selections.incertezza_livello && cal.samples) {
            const sampleName = appState.samples.find(s => s.id === sampleId)?.name;
            const sampleResult = cal.samples.find(s => s.sampleName === sampleName);
            if (sampleResult) {
                blocks.push({
                    title: 'Incertezza per Livello di Concentrazione (Retta)',
                    type: 'table',
                    content: {
                        headers: ['Conc. Nominale', 'u_taratura', 'u_ICV', 'u_finale', 'u_finale (%)', 'Fonte'],
                        rows: [[
                            formatNumberWithRules(sampleResult.nominalConc),
                            formatNumberWithRules(sampleResult.ux_calib_orig),
                            sampleResult.ux_icv !== null ? formatNumberWithRules(sampleResult.ux_icv) : 'N/A',
                            formatNumberWithRules(sampleResult.ux),
                            `${formatNumberWithRules(sampleResult.ux_rel_perc)} %`,
                            sampleResult.source
                        ]]
                    }
                });
            }
        }
        return blocks;
    };

    const getTaraturaFrBlocks = (sampleId, selections) => {
        const blocks = [];
        const cal = appState.rfCalibration.results;
        if (!cal || cal.error) return blocks;

        if (selections.criterio && appState.rfCalibration.acceptabilityCriterion) {
            blocks.push({
                title: 'Criterio di Accettabilità (FR)',
                type: 'keyValue',
                content: [{ key: 'Criterio di accettabilità', value: `${appState.rfCalibration.acceptabilityCriterion} %` }]
            });
        }
        if (selections.risultati && cal.utaratura_perc) {
            blocks.push({
                title: 'Risultati del Calcolo (FR)',
                type: 'keyValue',
                content: [{ key: 'Incertezza tipo relativa di taratura (u_taratura%)', value: `${formatNumberWithRules(cal.utaratura_perc)} %` }]
            });
        }
        if (selections.incertezza_livello && cal.samples) {
            const sampleName = appState.samples.find(s => s.id === sampleId)?.name;
            const sampleResult = cal.samples.find(s => s.sampleName === sampleName);
            if (sampleResult) {
                blocks.push({
                    title: 'Incertezza per Livello di Concentrazione (FR)',
                    type: 'table',
                    content: {
                        headers: ['Conc. Nominale', 'u_taratura', 'u_ICV', 'u_finale', 'u_finale (%)', 'Fonte'],
                        rows: [[
                            formatNumberWithRules(sampleResult.nominalConc),
                            formatNumberWithRules(sampleResult.ux_calib_orig),
                            sampleResult.ux_icv !== null ? formatNumberWithRules(sampleResult.ux_icv) : 'N/A',
                            formatNumberWithRules(sampleResult.ux),
                            `${formatNumberWithRules(sampleResult.ux_rel_perc)} %`,
                            sampleResult.source
                        ]]
                    }
                });
            }
        }
        return blocks;
    };

    const getEstesaBlocks = (sampleId, selections) => {
        const blocks = [];
        const result = calculateExpandedUncertainty(sampleId, appState);
        if (!result || result.error) return blocks;

        if (selections.riepilogo && result.contributions) {
            blocks.push({
                title: 'Riepilogo Contributi Incertezza Estesa',
                type: 'table',
                content: {
                    headers: ['Fonte di Incertezza', 'u_rel (%)', 'Gradi di Libertà (v)'],
                    rows: result.contributions.map(c => [
                        c.name,
                        formatNumberWithRules(c.value * 100),
                        c.dof === Infinity ? '∞' : formatNumberWithRules(c.dof)
                    ])
                }
            });
        }
        if (selections.risultati) {
            const sampleUnit = appState.samples.find(s => s.id === sampleId)?.unit || 'µg/L';
            blocks.push({
                title: 'Risultati Finali Incertezza Estesa',
                type: 'keyValue',
                content: [
                    { key: 'Gradi di Libertà Effettivi (ν_eff)', value: result.v_eff === Infinity ? '∞' : formatNumberWithRules(result.v_eff) },
                    { key: 'Fattore di Copertura (k)', value: formatNumberWithRules(result.k) },
                    { key: 'Incertezza Estesa Assoluta (U)', value: `${formatNumberWithRules(result.U_abs)} ${sampleUnit}` },
                    { key: 'Incertezza Estesa Relativa (U%)', value: `${formatNumberWithRules(result.U_rel_perc)} %` }
                ]
            });
        }
        return blocks;
    };

    if (settings.representation === 'compact') {
        const componentName = appState.project.component || 'N/D';

        // Memoization map for calculateExpandedUncertainty to avoid double calls per sample
        const expandedUncertaintyCache = new Map();
        const getMemoizedExpandedUncertainty = (id) => {
            if (!expandedUncertaintyCache.has(id)) {
                expandedUncertaintyCache.set(id, calculateExpandedUncertainty(id, appState));
            }
            return expandedUncertaintyCache.get(id);
        };

        // Definizione di tutti i parametri possibili come specificato dall'utente
        const paramDefinitions = {
            'Nome campione': {
                section: 'statistica',
                selection: 'dati_grezzi',
                getValue: (sample, id) => sample.name,
            },
            'Unità di misura': {
                section: 'statistica',
                selection: 'dati_grezzi',
                getValue: (sample, id) => sample.unit,
            },
            'Valore nominale': {
                section: 'statistica',
                selection: 'dati_grezzi',
                getValue: (sample, id) => sample.expectedValue,
            },
            'Media': {
                section: 'statistica',
                selection: 'statistiche_descrittive',
                getValue: (sample, id) => appState.results[id]?.statistics?.mean,
            },
            'Scarto tipo': {
                section: 'statistica',
                selection: 'statistiche_descrittive',
                getValue: (sample, id) => appState.results[id]?.statistics?.stdDev,
            },
            'CV%': {
                section: 'statistica',
                selection: 'statistiche_descrittive',
                getValue: (sample, id) => appState.results[id]?.statistics?.cv_percent,
            },
            'r': {
                section: 'statistica',
                selection: 'statistiche_descrittive',
                getValue: (sample, id) => appState.results[id]?.statistics?.repeatability_limit_r,
            },
            'r%': {
                section: 'statistica',
                selection: 'statistiche_descrittive',
                getValue: (sample, id) => appState.results[id]?.statistics?.repeatability_limit_r_percent,
            },
             'R%': {
                section: 'statistica',
                selection: 'statistiche_descrittive',
                getValue: (sample, id) => appState.results[id]?.statistics?.recovery,
            },
            'U': {
                section: 'estesa',
                selection: 'risultati',
                getValue: (sample, id) => getMemoizedExpandedUncertainty(id)?.U_abs,
            },
            'U%': {
                section: 'estesa',
                selection: 'risultati',
                getValue: (sample, id) => getMemoizedExpandedUncertainty(id)?.U_rel_perc,
            },
            'Giudizio Metodo': {
                section: 'idoneita',
                selection: 'congruenza_snpa',
                getValue: (sample, id) => {
                    const ev = getMemoizedMethodSuitability(sample, id);
                    if (!ev) return '-';
                    return ev.overallStatus === 'ok' ? 'IDONEO' : (ev.overallStatus === 'fail' ? 'NON CONFORME' : 'PARZIALE');
                }
            },
            'Congruenza SNPA': {
                section: 'idoneita',
                selection: 'congruenza_snpa',
                getValue: (sample, id) => {
                    const ev = getMemoizedMethodSuitability(sample, id);
                    const chk = ev?.checks?.find(c => c.key === 'snpa_uncertainty' || c.key === 'ph_uncertainty');
                    if (!chk) return '-';
                    const tag = chk.status === 'ok' ? 'OK' : (chk.status === 'fail' ? 'NO' : 'ATT.');
                    return sanitizeReportText(`${tag} - ${chk.actualText}`);
                }
            },
            'u_SNPA Target (%)': {
                section: 'idoneita',
                selection: 'congruenza_snpa',
                getValue: (sample, id) => {
                    const ev = getMemoizedMethodSuitability(sample, id);
                    if (!ev?.perf) return '-';
                    if (Number.isFinite(ev.perf.uTargetSnpaPerc) && ev.perf.uTargetSnpaPerc > 0) {
                        return `${ev.perf.uTargetSnpaPerc.toFixed(2)}% (k=1)`;
                    }
                    if (Number.isFinite(ev.perf.uTargetAbsPh) && ev.perf.uTargetAbsPh > 0) {
                        return `+-${(2 * ev.perf.uTargetAbsPh).toFixed(2)} pH (k=2)`;
                    }
                    return '-';
                }
            },
            'Sensibilità LOQ': {
                section: 'idoneita',
                selection: 'congruenza_snpa',
                getValue: (sample, id) => {
                    const ev = getMemoizedMethodSuitability(sample, id);
                    const chk = ev?.checks?.find(c => c.key === 'loq');
                    if (!chk) return '-';
                    const tag = chk.status === 'ok' ? 'OK' : (chk.status === 'fail' ? 'NO' : 'ATT.');
                    return sanitizeReportText(`${tag} - ${chk.actualText}`);
                }
            },
        };

        const methodSuitabilityCache = new Map();
        const getMemoizedMethodSuitability = (sample, id) => {
            if (!methodSuitabilityCache.has(id)) {
                if (!activeMethodObj || typeof evaluateMethodSampleAcceptability !== 'function') {
                    methodSuitabilityCache.set(id, null);
                } else {
                    const stdRes = getMemoizedExpandedUncertainty(id);
                    const guarRes = (appState.ui?.showGuaranteedUncertainty && typeof calculateGuaranteedExpandedUncertainty === 'function')
                        ? calculateGuaranteedExpandedUncertainty(id, appState)
                        : null;
                    methodSuitabilityCache.set(id, evaluateMethodSampleAcceptability({
                        sample,
                        result: appState.results[id],
                        standardUncResult: stdRes,
                        guaranteedUncResult: guarRes,
                        methodId: activeMethodId,
                        method: activeMethodObj
                    }));
                }
            }
            return methodSuitabilityCache.get(id);
        };

        const orderedParamNames = [
            'Nome campione', 'Unità di misura', 'Valore nominale', 'Media',
            'Scarto tipo', 'CV%', 'r', 'r%', 'R%', 'U', 'U%',
            'Giudizio Metodo', 'Congruenza SNPA', 'u_SNPA Target (%)', 'Sensibilità LOQ'
        ];

        const activeParams = orderedParamNames.filter(name => {
            const param = paramDefinitions[name];
            return settings.selections[param.section]?.[param.selection];
        });

        const methodBudgetBlocks = settings.selections.idoneita?.criteri_budget ? getMethodCriteriaAndBudgetBlocks() : [];

        if (activeParams.length === 0 && methodBudgetBlocks.length === 0) {
            showToast("Per il report compatto, selezionare almeno una voce dalle sezioni indicate (es. 'Dati grezzi', 'Statistiche descrittive', 'Risultati finali' o 'Idoneità del metodo').", 'warning');
            return null;
        }

        const formatValue = (value) => {
            if (value === null || typeof value === 'undefined') return '-';
            // Use the new formatting rule for numbers
            if (typeof value === 'number') {
                 return formatNumberWithRules(value);
            }
            return value;
        };

        if (methodBudgetBlocks.length > 0 && activeMethodObj) {
            reportData.groups.push({
                groupTitle: 'Criteri e Budget Metodo',
                items: [{
                    itemTitle: sanitizeReportText(activeMethodObj.name || activeMethodId),
                    blocks: methodBudgetBlocks
                }]
            });
        }

        if (activeParams.length > 0) {
            if (settings.grouping === 'sample') {
                const headers = ['Componente', ...activeParams];
                const rows = appState.samples.map(sample => {
                    const row = [componentName];
                    activeParams.forEach(paramName => {
                        const paramDef = paramDefinitions[paramName];
                        const value = paramDef.getValue(sample, sample.id);
                        row.push(formatValue(value));
                    });
                    return row;
                });
                reportData.groups.push({
                    groupTitle: 'Report Compatto per Campione',
                    items: [{ itemTitle: 'Tabella Riassuntiva', blocks: [{ type: 'table', content: { headers, rows } }] }]
                });
            } else { // grouping by feature
                const headers = ['Componente', 'Caratteristica', ...appState.samples.map(s => s.name)];
                const rows = activeParams.map(paramName => {
                    const row = [componentName, paramName];
                    appState.samples.forEach(sample => {
                        const paramDef = paramDefinitions[paramName];
                        const value = paramDef.getValue(sample, sample.id);
                        row.push(formatValue(value));
                    });
                    return row;
                });
                reportData.groups.push({
                    groupTitle: 'Report Compatto per Caratteristica',
                    items: [{ itemTitle: 'Tabella Riassuntiva', blocks: [{ type: 'table', content: { headers, rows } }] }]
                });
            }
        }

    } else { // 'extended' representation (original logic)
        if (settings.selections.idoneita?.criteri_budget) {
            const methodBudgetBlocks = getMethodCriteriaAndBudgetBlocks();
            if (methodBudgetBlocks.length > 0 && activeMethodObj) {
                reportData.groups.push({
                    groupTitle: 'Criteri e Budget Metodo',
                    items: [{
                        itemTitle: sanitizeReportText(activeMethodObj.name || activeMethodId),
                        blocks: methodBudgetBlocks
                    }]
                });
            }
        }

        const featureMap = {
            'Analisi Statistica': (sampleId) => getStatisticaBlocks(sampleId, settings.selections.statistica),
            'Incertezza di Preparazione': (sampleId) => getPreparazioneBlocks(sampleId, settings.selections.preparazione),
            'Incertezza di Taratura da Retta': (sampleId) => getTaraturaRettaBlocks(sampleId, settings.selections['taratura-retta']),
            'Incertezza di Taratura da FR': (sampleId) => getTaraturaFrBlocks(sampleId, settings.selections['taratura-fr']),
            'Incertezza Estesa': (sampleId) => getEstesaBlocks(sampleId, settings.selections.estesa),
            'Idoneità Metodo e SNPA': (sampleId) => getMethodSuitabilityBlocks(sampleId, settings.selections.idoneita)
        };
        const featureNames = Object.keys(featureMap);

        if (settings.grouping === 'sample') {
            appState.samples.forEach(sample => {
                const items = [];
                featureNames.forEach(featureName => {
                    const blocks = featureMap[featureName](sample.id);
                    if (blocks.length > 0) {
                        items.push({ itemTitle: featureName, blocks: blocks });
                    }
                });

                if (items.length > 0) {
                    reportData.groups.push({
                        groupTitle: sample.name,
                        items: items
                    });
                }
            });
        } else { // grouping by feature
            featureNames.forEach(featureName => {
                const items = [];
                appState.samples.forEach(sample => {
                    const blocks = featureMap[featureName](sample.id);
                    if (blocks.length > 0) {
                        items.push({ itemTitle: sample.name, blocks: blocks });
                    }
                });

                if (items.length > 0) {
                     reportData.groups.push({
                        groupTitle: featureName,
                        items: items
                    });
                }
            });
        }
    }

    return reportData;
}

function setupReportEventListeners() {
    const reportContainer = document.getElementById('content-report-progetto');
    if (!reportContainer) return;

    const allItemCheckboxes = Array.from(reportContainer.querySelectorAll('.report-item-checkbox:not(:disabled)'));
    const allSectionCheckboxes = reportContainer.querySelectorAll('.report-section-checkbox');
    const masterCheckbox = document.getElementById('report-select-all-complete');

    // Pre-group item checkboxes by section for performance
    const itemsBySection = {};
    allItemCheckboxes.forEach(cb => {
        const section = cb.dataset.section;
        if (!itemsBySection[section]) itemsBySection[section] = [];
        itemsBySection[section].push(cb);
    });

    const updateMasterCheckboxes = () => {
        const allChecked = allItemCheckboxes.every(cb => cb.checked);
        masterCheckbox.checked = allChecked;

        allSectionCheckboxes.forEach(sectionCb => {
            const section = sectionCb.dataset.section;
            const allSectionItems = itemsBySection[section] || [];
            if (allSectionItems.length > 0) {
                const allSectionChecked = allSectionItems.every(cb => cb.checked);
                sectionCb.checked = allSectionChecked;
            }
        });
    };

    reportContainer.addEventListener('change', e => {
        ensureReportSelectionsCompatibility();
        const target = e.target;
        const id = target.id;

        if (target.name === 'report-grouping') {
            appState.reportSettings.grouping = target.value;
            return;
        }

        if (target.name === 'report-representation') {
            appState.reportSettings.representation = target.value;
            return;
        }

        if (target.type === 'checkbox') {
            const isChecked = target.checked;
            if (id === 'report-select-all-complete') {
                allItemCheckboxes.forEach(cb => cb.checked = isChecked);
                allSectionCheckboxes.forEach(cb => cb.checked = isChecked);

                for (const section in appState.reportSettings.selections) {
                    for (const item in appState.reportSettings.selections[section]) {
                        appState.reportSettings.selections[section][item] = isChecked;
                    }
                }
            } else if (target.classList.contains('report-section-checkbox')) {
                const section = target.dataset.section;
                (itemsBySection[section] || []).forEach(cb => {
                    cb.checked = isChecked;
                });
                 for (const item in appState.reportSettings.selections[section]) {
                    appState.reportSettings.selections[section][item] = isChecked;
                }
                updateMasterCheckboxes();
            } else if (target.classList.contains('report-item-checkbox')) {
                const section = target.dataset.section;
                const key = id.replace(`report-item-${section}-`, '').replace(/-/g, '_');
                 if (appState.reportSettings.selections[section] && typeof appState.reportSettings.selections[section][key] !== 'undefined') {
                    appState.reportSettings.selections[section][key] = isChecked;
                }
                updateMasterCheckboxes();
            }
        }
    });

    const tabButton = document.getElementById('tab-report-progetto');
    if (tabButton) {
        new MutationObserver((mutations) => {
            if (mutations[0].target.classList.contains('active')) {
                ensureReportSelectionsCompatibility();
                const grpRadio = document.querySelector(`input[name="report-grouping"][value="${appState.reportSettings.grouping}"]`);
                if (grpRadio) grpRadio.checked = true;
                const reprRadio = document.querySelector(`input[name="report-representation"][value="${appState.reportSettings.representation}"]`);
                if (reprRadio) reprRadio.checked = true;
                for (const section in appState.reportSettings.selections) {
                    for (const item in appState.reportSettings.selections[section]) {
                        const itemKey = item.replace(/_/g, '-');
                        const cb = document.getElementById(`report-item-${section}-${itemKey}`);
                        if (cb) {
                            cb.checked = appState.reportSettings.selections[section][item];
                        }
                    }
                }
                updateMasterCheckboxes();
            }
        }).observe(tabButton, { attributes: true, attributeFilter: ['class'] });
    }
}
