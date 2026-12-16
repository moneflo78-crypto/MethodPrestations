// =================================================================================
// GESTIONE ARCHIVI (Vetreria, Pipette, Bilance, Metodi) E PROGETTI (Salva/Apri/Recenti)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E2)
// =================================================================================

async function actionAddGlassware() {
    const confirmed = await formModal.show({
        title: 'Aggiungi Nuova Vetreria',
        bodyHTML: `
            <div class="space-y-4">
                <div>
                    <label for="form-field-name" class="block text-sm font-medium text-gray-700">Nome Vetreria</label>
                    <input type="text" id="form-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: Matraccio 250 mL">
                </div>
                <div>
                    <label for="form-field-volume" class="block text-sm font-medium text-gray-700">Volume (mL)</label>
                    <input type="number" id="form-field-volume" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 250">
                </div>
                <div>
                    <label for="form-field-uncertainty" class="block text-sm font-medium text-gray-700">Tolleranza (± mL)</label>
                    <input type="number" id="form-field-uncertainty" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 0.15">
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const name = modalBody.querySelector('#form-field-name').value.trim();
        const volume = parseFloat(modalBody.querySelector('#form-field-volume').value);
        const uncertainty = parseFloat(modalBody.querySelector('#form-field-uncertainty').value);

        if (!name) {
            showToast("Il nome non può essere vuoto.", 'warning');
            return;
        }
        if (appState.libraries.glassware[name]) {
            showToast("Esiste già un elemento di vetreria con questo nome.", 'warning');
            return;
        }
        if (isNaN(volume) || isNaN(uncertainty) || volume <= 0 || uncertainty < 0) {
            showToast("Volume e Tolleranza devono essere numeri positivi (la tolleranza può essere zero).", 'warning');
            return;
        }

        appState.libraries.glassware[name] = { volume, uncertainty };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

function actionExportLibraries() {
    try {
        const librariesString = JSON.stringify(appState.libraries, null, 2);
        const blob = new Blob([librariesString], { type: 'application/json' });
        const now = new Date();
        const fileName = `unccalib_librerie_${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}.json`;

        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    } catch (e) {
        console.error('Failed to export libraries:', e);
        showToast('Esportazione fallita. Controlla la console per i dettagli.', 'error');
    }
}

function actionImportLibraries(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const loadedLibraries = JSON.parse(e.target.result);

            // Basic validation and Merge Logic
            if (loadedLibraries && loadedLibraries.glassware && loadedLibraries.pipettes) {
                // Preserva le sezioni mancanti nel file importato (es. bilance o metodi da vecchi export)
                // fondendole con i dati correnti.

                // Sezioni che vogliamo garantire esistano
                const ensureSection = (key, defaultVal) => {
                    if (!loadedLibraries[key]) {
                        console.warn(`Sezione '${key}' mancante nell'importazione. Mantengo i dati correnti.`);
                        return appState.libraries[key] || defaultVal;
                    }
                    return loadedLibraries[key];
                };

                const mergedLibraries = {
                    ...loadedLibraries,
                    glassware: loadedLibraries.glassware, // Sempre presente (validato sopra)
                    pipettes: loadedLibraries.pipettes,   // Sempre presente (validato sopra)
                    balances: ensureSection('balances', deepCopy(DEFAULT_BALANCES_LIBRARY)),
                    methods: ensureSection('methods', deepCopy(DEFAULT_METHODS_LIBRARY)),
                    calibrationAtlas: ensureSection('calibrationAtlas', deepCopy(DEFAULT_CALIBRATION_ATLAS)),
                    // Mantieni la revisione del file importato se esiste, altrimenti aggiornala
                    revision: loadedLibraries.revision || new Date().toISOString()
                };
                if (!mergedLibraries.calibrationAtlas || !Array.isArray(mergedLibraries.calibrationAtlas.assets)) {
                    mergedLibraries.calibrationAtlas = deepCopy(DEFAULT_CALIBRATION_ATLAS);
                }

                appState.libraries = mergedLibraries;
                setDirty();

                // Aggiorna anche la revisione corrente per riflettere l'operazione di merge
                updateLibraryRevision();

                render();
                showToast('Librerie importate con successo!', 'success');
            } else {
                throw new Error("Il file JSON non ha la struttura corretta. Deve contenere almeno gli oggetti 'glassware' e 'pipettes'.");
            }
        } catch (error) {
            console.error(error);
            showToast(`Errore nell'importazione: ${error.message}`, 'error');
        } finally {
            // Reset the file input so the same file can be loaded again
            event.target.value = null;
        }
    };
    reader.readAsText(file);
}

function actionSaveLibraries() {
    try {
        const librariesString = JSON.stringify(appState.libraries);
        localStorage.setItem('unccalib_libraries', librariesString);
        console.log('Libraries saved to localStorage.');
    } catch (e) {
        console.error('Failed to save libraries to localStorage:', e);
    }
}

/**
 * Aggiorna il timestamp di revisione delle librerie e le salva.
 * Va chiamato dopo ogni modifica a una qualsiasi libreria.
 */
function updateLibraryRevision() {
    appState.libraries.revision = new Date().toISOString();
    actionSaveLibraries();
    // Non è necessario chiamare render() qui perché le funzioni chiamanti lo fanno già.
}

function actionLoadLibraries() {
    try {
        const librariesString = localStorage.getItem('unccalib_libraries');
        if (librariesString) {
            const loadedLibraries = JSON.parse(librariesString);
            // Validazione robusta e retrocompatibilità
            if (loadedLibraries && loadedLibraries.glassware && loadedLibraries.pipettes) {
                // Se la libreria dei metodi non esiste nei dati salvati, la inizializza.
                if (!loadedLibraries.methods) {
                    loadedLibraries.methods = deepCopy(DEFAULT_METHODS_LIBRARY);
                }
                if (!loadedLibraries.balances) {
                    loadedLibraries.balances = deepCopy(DEFAULT_BALANCES_LIBRARY);
                }
                if (!loadedLibraries.calibrationAtlas || !Array.isArray(loadedLibraries.calibrationAtlas.assets)) {
                    loadedLibraries.calibrationAtlas = deepCopy(DEFAULT_CALIBRATION_ATLAS);
                }

                // Merge missing default items (e.g. Class A Cylinders)
                for (const key in DEFAULT_GLASSWARE_LIBRARY) {
                    if (!loadedLibraries.glassware[key]) {
                        loadedLibraries.glassware[key] = deepCopy(DEFAULT_GLASSWARE_LIBRARY[key]);
                    }
                }

                appState.libraries = loadedLibraries;
                console.log('Libraries loaded from localStorage.');
            }
        }
    } catch (e) {
        console.error('Failed to load libraries from localStorage:', e);
    }
}

async function actionEditPipette(id) {
    const item = appState.libraries.pipettes[id];
    if (!item) return;

    const createPointRowHTML = (point = { volume: '', U_rel_percent: '' }) => {
        return `
            <div class="pipette-point-row flex items-center space-x-2 p-2 bg-gray-50 rounded-md">
                <input type="number" class="w-full p-1 border-gray-300 rounded-md text-sm pipette-point-volume" value="${point.volume}" placeholder="Volume (mL)">
                <input type="number" class="w-full p-1 border-gray-300 rounded-md text-sm pipette-point-u" value="${point.U_rel_percent}" placeholder="U rel %">
                <button type="button" class="btn-remove-pipette-point text-red-500 hover:text-red-700 font-bold px-2" title="Rimuovi punto">&times;</button>
            </div>
        `;
    };

    const pointsHTML = item.calibrationPoints.map(createPointRowHTML).join('');

    const container = document.createElement('div');
    container.innerHTML = `
        <div class="space-y-4">
            <div>
                <label for="form-field-id" class="block text-sm font-medium text-gray-700">ID Pipetta</label>
                <input type="text" id="form-field-id" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${id}">
            </div>
            <div>
                <label class="block text-sm font-medium text-gray-700">Punti di Taratura</label>
                <div id="pipette-points-container" class="mt-1 space-y-2 border p-2 rounded-md max-h-60 overflow-y-auto">
                    ${pointsHTML}
                </div>
                <button type="button" id="btn-add-pipette-point" class="mt-2 text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">+ Aggiungi Punto</button>
            </div>
        </div>
    `;

    const confirmed = await formModal.show({
        title: 'Modifica Pipetta',
        bodyHTML: container.innerHTML,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva Modifiche', isConfirm: true, class: primaryBtnClass }
        ]
    });

    // This is a bit of a hack to re-attach events to the new modal content
    const modalBody = document.getElementById('form-modal-body');
    const addPointBtn = modalBody.querySelector('#btn-add-pipette-point');
    const pointsContainer = modalBody.querySelector('#pipette-points-container');

    if (addPointBtn && pointsContainer) {
        addPointBtn.addEventListener('click', () => {
            pointsContainer.insertAdjacentHTML('beforeend', createPointRowHTML());
        });

        pointsContainer.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-remove-pipette-point')) {
                e.target.closest('.pipette-point-row').remove();
            }
        });
    }

    if (confirmed) {
        const newId = modalBody.querySelector('#form-field-id').value.trim();

        if (!newId) {
            showToast("L'ID della pipetta non può essere vuoto.", 'warning');
            return;
        }
        if (newId !== id && appState.libraries.pipettes[newId]) {
            showToast("Esiste già una pipetta con questo ID.", 'warning');
            return;
        }

        const calibrationPoints = [];
        const pointRows = modalBody.querySelectorAll('.pipette-point-row');
        for (const row of pointRows) {
            const volume = parseFloat(row.querySelector('.pipette-point-volume').value);
            const U_rel_percent = parseFloat(row.querySelector('.pipette-point-u').value);

            if (!isNaN(volume) && !isNaN(U_rel_percent) && volume > 0 && U_rel_percent > 0) {
                calibrationPoints.push({ volume, U_rel_percent });
            }
        }

        if (calibrationPoints.length === 0) {
            showToast("Inserire almeno un punto di taratura valido. Tutti i valori devono essere numeri positivi.", 'warning');
            return;
        }

        calibrationPoints.sort((a, b) => a.volume - b.volume);

        if (id !== newId) {
            delete appState.libraries.pipettes[id];
        }
        appState.libraries.pipettes[newId] = { calibrationPoints };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

// --- AZIONI PER LA LIBRERIA BILANCE ---
async function actionAddBalance() {
    if (!appState.libraries.balances) appState.libraries.balances = {};
    const confirmed = await formModal.show({
        title: 'Aggiungi Nuova Bilancia',
        bodyHTML: `
            <div class="space-y-4">
                <div>
                    <label for="form-field-id" class="block text-sm font-medium text-gray-700">ID Bilancia</label>
                    <input type="text" id="form-field-id" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: Bilancia_Analitica_01">
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label for="form-field-min-weight" class="block text-sm font-medium text-gray-700">Pesata Minima (g)</label>
                        <input type="number" id="form-field-min-weight" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 0.01">
                    </div>
                    <div>
                        <label for="form-field-capacity" class="block text-sm font-medium text-gray-700">Portata (g)</label>
                        <input type="number" id="form-field-capacity" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 220">
                    </div>
                    <div>
                        <label for="form-field-alpha" class="block text-sm font-medium text-gray-700">Coefficiente &alpha;<sub>gl</sub> (g)</label>
                        <input type="number" id="form-field-alpha" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 0.0001">
                    </div>
                    <div>
                        <label for="form-field-beta" class="block text-sm font-medium text-gray-700">Coefficiente &beta;<sub>gl</sub> (adimensionale)</label>
                        <input type="number" id="form-field-beta" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 1e-6">
                    </div>
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const id = modalBody.querySelector('#form-field-id').value.trim();

        const getValue = (selector) => {
            const val = modalBody.querySelector(selector).value.trim();
            return val === '' ? null : parseFloat(val);
        };

        const minWeight = getValue('#form-field-min-weight');
        const capacity = getValue('#form-field-capacity');
        const alpha = getValue('#form-field-alpha');
        const beta = getValue('#form-field-beta');

        if (!id) {
            showToast("L'ID della bilancia è obbligatorio.", 'warning');
            return;
        }
        if (appState.libraries.balances[id]) {
            showToast("Esiste già una bilancia con questo ID.", 'warning');
            return;
        }
        if ((minWeight !== null && isNaN(minWeight)) || (capacity !== null && isNaN(capacity)) || (alpha !== null && isNaN(alpha)) || (beta !== null && isNaN(beta))) {
            showToast("I campi numerici devono contenere valori validi (o essere lasciati vuoti).", 'warning');
            return;
        }

        appState.libraries.balances[id] = { minWeight, capacity, alpha, beta };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionEditBalance(id) {
    if (!appState.libraries.balances) appState.libraries.balances = {};
    const item = appState.libraries.balances[id];
    if (!item) return;

    const confirmed = await formModal.show({
        title: 'Modifica Bilancia',
        bodyHTML: `
            <div class="space-y-4">
                <div>
                    <label for="form-field-id" class="block text-sm font-medium text-gray-700">ID Bilancia (non modificabile)</label>
                    <input type="text" id="form-field-id" class="mt-1 w-full p-2 border bg-gray-100 border-gray-300 rounded-md" value="${id}" readonly>
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label for="form-field-min-weight" class="block text-sm font-medium text-gray-700">Pesata Minima (g)</label>
                        <input type="number" id="form-field-min-weight" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.minWeight !== null ? item.minWeight : ''}">
                    </div>
                    <div>
                        <label for="form-field-capacity" class="block text-sm font-medium text-gray-700">Portata (g)</label>
                        <input type="number" id="form-field-capacity" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.capacity !== null ? item.capacity : ''}">
                    </div>
                    <div>
                        <label for="form-field-alpha" class="block text-sm font-medium text-gray-700">Coefficiente &alpha;<sub>gl</sub> (g)</label>
                        <input type="number" id="form-field-alpha" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.alpha !== null ? item.alpha : ''}">
                    </div>
                    <div>
                        <label for="form-field-beta" class="block text-sm font-medium text-gray-700">Coefficiente &beta;<sub>gl</sub> (adimensionale)</label>
                        <input type="number" id="form-field-beta" step="any" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.beta !== null ? item.beta : ''}">
                    </div>
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva Modifiche', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');

        const getValue = (selector) => {
            const val = modalBody.querySelector(selector).value.trim();
            return val === '' ? null : parseFloat(val);
        };

        const minWeight = getValue('#form-field-min-weight');
        const capacity = getValue('#form-field-capacity');
        const alpha = getValue('#form-field-alpha');
        const beta = getValue('#form-field-beta');

        if ((minWeight !== null && isNaN(minWeight)) || (capacity !== null && isNaN(capacity)) || (alpha !== null && isNaN(alpha)) || (beta !== null && isNaN(beta))) {
            showToast("I campi numerici devono contenere valori validi (o essere lasciati vuoti).", 'warning');
            return;
        }

        appState.libraries.balances[id] = { minWeight, capacity, alpha, beta };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionRemoveBalance(id) {
    if (!appState.libraries.balances) return;
    const confirm = await choiceModal.show({
        title: 'Conferma Rimozione',
        bodyContent: `Sei sicuro di voler rimuovere la bilancia "<strong>${id}</strong>"?`,
        buttons: [
            { text: 'Annulla', value: false, class: secondaryBtnClass },
            { text: 'Rimuovi', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
        ]
    });

    if (confirm) {
        delete appState.libraries.balances[id];
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionDuplicateBalance(id) {
    if (!appState.libraries.balances) appState.libraries.balances = {};
    const item = appState.libraries.balances[id];
    if (!item) return;

    let newId = id + "_copy";
    let counter = 1;
    while (appState.libraries.balances[newId]) {
        newId = id + `_copy${counter}`;
        counter++;
    }

    const confirmed = await formModal.show({
        title: 'Duplica Bilancia',
        bodyHTML: `
            <div class="space-y-4">
                <p class="text-sm text-gray-600">Inserisci un nuovo ID per la copia della bilancia.</p>
                <div>
                    <label for="form-field-new-id" class="block text-sm font-medium text-gray-700">Nuovo ID Bilancia</label>
                    <input type="text" id="form-field-new-id" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${newId}">
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Duplica', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const finalId = modalBody.querySelector('#form-field-new-id').value.trim();

        if (!finalId) {
            showToast("L'ID non può essere vuoto.", 'warning');
            return;
        }
        if (appState.libraries.balances[finalId]) {
            showToast("Esiste già una bilancia con questo ID.", 'warning');
            return;
        }

        appState.libraries.balances[finalId] = deepCopy(item);
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionDuplicatePipette(id) {
    const itemToCopy = appState.libraries.pipettes[id];
    if (!itemToCopy) return;

    const confirmed = await formModal.show({
        title: 'Duplica Pipetta',
        bodyHTML: `
            <p>Stai duplicando "<strong>${id}</strong>". Inserisci un nuovo ID per la copia.</p>
            <div class="mt-4">
                <label for="form-field-id" class="block text-sm font-medium text-gray-700">Nuovo ID</label>
                <input type="text" id="form-field-id" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${id} (copia)">
            </div>
        `,
        buttons: [
             { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Crea Duplicato', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const newId = modalBody.querySelector('#form-field-id').value.trim();
         if (!newId) {
            showToast("L'ID non può essere vuoto.", 'warning');
            return;
        }
        if (appState.libraries.pipettes[newId]) {
            showToast("Esiste già una pipetta con questo ID.", 'warning');
            return;
        }
        appState.libraries.pipettes[newId] = deepCopy(itemToCopy);
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionRemovePipette(id) {
    const confirm = await choiceModal.show({
        title: 'Conferma Rimozione',
        bodyContent: `Sei sicuro di voler rimuovere la pipetta "<strong>${id}</strong>" dalla libreria? L'azione è irreversibile.`,
        buttons: [
            { text: 'Annulla', value: false, class: secondaryBtnClass },
            { text: 'Rimuovi', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
        ]
    });

    if (confirm) {
        delete appState.libraries.pipettes[id];
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionEditGlassware(name) {
    const item = appState.libraries.glassware[name];
    if (!item) return;

    const confirmed = await formModal.show({
        title: 'Modifica Vetreria',
        bodyHTML: `
            <div class="space-y-4">
                <div>
                    <label for="form-field-name" class="block text-sm font-medium text-gray-700">Nome Vetreria</label>
                    <input type="text" id="form-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${name}">
                </div>
                <div>
                    <label for="form-field-volume" class="block text-sm font-medium text-gray-700">Volume (mL)</label>
                    <input type="number" id="form-field-volume" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.volume}">
                </div>
                <div>
                    <label for="form-field-uncertainty" class="block text-sm font-medium text-gray-700">Tolleranza (± mL)</label>
                    <input type="number" id="form-field-uncertainty" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.uncertainty}">
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva Modifiche', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const newName = modalBody.querySelector('#form-field-name').value.trim();
        const volume = parseFloat(modalBody.querySelector('#form-field-volume').value);
        const uncertainty = parseFloat(modalBody.querySelector('#form-field-uncertainty').value);

        if (!newName) {
            showToast("Il nome non può essere vuoto.", 'warning');
            return;
        }
        if (newName !== name && appState.libraries.glassware[newName]) {
            showToast("Esiste già un elemento di vetreria con questo nome.", 'warning');
            return;
        }
        if (isNaN(volume) || isNaN(uncertainty) || volume <= 0 || uncertainty < 0) {
            showToast("Volume e Tolleranza devono essere numeri positivi (la tolleranza può essere zero).", 'warning');
            return;
        }

        if (name !== newName) {
            delete appState.libraries.glassware[name];
        }
        appState.libraries.glassware[newName] = { volume, uncertainty };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionRemoveGlassware(name) {
    const confirm = await choiceModal.show({
        title: 'Conferma Rimozione',
        bodyContent: `Sei sicuro di voler rimuovere "<strong>${name}</strong>" dalla libreria? L'azione è irreversibile.`,
        buttons: [
            { text: 'Annulla', value: false, class: secondaryBtnClass },
            { text: 'Rimuovi', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
        ]
    });

    if (confirm) {
        delete appState.libraries.glassware[name];
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionDuplicateGlassware(name) {
    const itemToCopy = appState.libraries.glassware[name];
    if (!itemToCopy) return;

    const confirmed = await formModal.show({
        title: 'Duplica Vetreria',
        bodyHTML: `
            <p>Stai duplicando "<strong>${name}</strong>". Inserisci un nuovo nome per la copia.</p>
            <div class="mt-4">
                <label for="form-field-name" class="block text-sm font-medium text-gray-700">Nuovo Nome</label>
                <input type="text" id="form-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${name} (copia)">
            </div>
        `,
        buttons: [
             { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Crea Duplicato', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const newName = modalBody.querySelector('#form-field-name').value.trim();
         if (!newName) {
            showToast("Il nome non può essere vuoto.", 'warning');
            return;
        }
        if (appState.libraries.glassware[newName]) {
            showToast("Esiste già un elemento di vetreria con questo nome.", 'warning');
            return;
        }
        appState.libraries.glassware[newName] = deepCopy(itemToCopy);
        setDirty();
        updateLibraryRevision();
        render();
    }
}




async function actionAddPipette() {
    const container = document.createElement('div');

    const createPointRowHTML = (point = { volume: '', U_rel_percent: '' }) => {
        const pointId = `point-${Date.now()}-${Math.random()}`;
        return `
            <div class="pipette-point-row flex items-center space-x-2 p-2 bg-gray-50 rounded-md" data-point-id="${pointId}">
                <input type="number" class="w-full p-1 border-gray-300 rounded-md text-sm pipette-point-volume" value="${point.volume}" placeholder="Volume (mL)">
                <input type="number" class="w-full p-1 border-gray-300 rounded-md text-sm pipette-point-u" value="${point.U_rel_percent}" placeholder="U rel %">
                <button type="button" class="btn-remove-pipette-point text-red-500 hover:text-red-700 font-bold px-2" title="Rimuovi punto">&times;</button>
            </div>
        `;
    };

    container.innerHTML = `
        <div class="space-y-4">
            <div>
                <label for="form-field-id" class="block text-sm font-medium text-gray-700">ID Pipetta</label>
                <input type="text" id="form-field-id" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 042CHR">
            </div>
            <div>
                <label class="block text-sm font-medium text-gray-700">Punti di Taratura</label>
                <div id="pipette-points-container" class="mt-1 space-y-2 border p-2 rounded-md max-h-60 overflow-y-auto">
                    ${createPointRowHTML()}
                    ${createPointRowHTML()}
                    ${createPointRowHTML()}
                </div>
                <button type="button" id="btn-add-pipette-point" class="mt-2 text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">+ Aggiungi Punto</button>
            </div>
        </div>
    `;

    const confirmed = await formModal.show({
        title: 'Aggiungi Nuova Pipetta',
        bodyHTML: container.innerHTML,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    // Attach event listeners after the modal is shown and its content is in the DOM
    const modalBody = document.getElementById('form-modal-body');
    const addPointBtn = modalBody.querySelector('#btn-add-pipette-point');
    const pointsContainer = modalBody.querySelector('#pipette-points-container');

    if (addPointBtn && pointsContainer) {
        addPointBtn.addEventListener('click', () => {
            pointsContainer.insertAdjacentHTML('beforeend', createPointRowHTML());
        });

        pointsContainer.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-remove-pipette-point')) {
                e.target.closest('.pipette-point-row').remove();
            }
        });
    }

    if (confirmed) {
        const id = modalBody.querySelector('#form-field-id').value.trim();

        if (!id) {
            showToast("L'ID della pipetta non può essere vuoto.", 'warning');
            return;
        }
        if (appState.libraries.pipettes[id]) {
            showToast("Esiste già una pipetta con questo ID.", 'warning');
            return;
        }

        const calibrationPoints = [];
        const pointRows = modalBody.querySelectorAll('.pipette-point-row');
        for (const row of pointRows) {
            const volume = parseFloat(row.querySelector('.pipette-point-volume').value);
            const U_rel_percent = parseFloat(row.querySelector('.pipette-point-u').value);

            if (!isNaN(volume) && !isNaN(U_rel_percent) && volume > 0 && U_rel_percent > 0) {
                calibrationPoints.push({ volume, U_rel_percent });
            }
        }

        if (calibrationPoints.length === 0) {
            showToast("Inserire almeno un punto di taratura valido. Tutti i valori devono essere numeri positivi.", 'warning');
            return;
        }

        calibrationPoints.sort((a, b) => a.volume - b.volume);

        appState.libraries.pipettes[id] = { calibrationPoints };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

// --- AZIONI PER LA LIBRERIA METODI ---
async function actionAddMethod() {
    const confirmed = await formModal.show({
        title: 'Aggiungi Nuovo Metodo e Criteri',
        bodyHTML: `
            <div class="space-y-4">
                <div>
                    <label for="form-field-id" class="block text-sm font-medium text-gray-700">ID Metodo</label>
                    <input type="text" id="form-field-id" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: metodo_IPA">
                </div>
                <div>
                    <label for="form-field-name" class="block text-sm font-medium text-gray-700">Nome Descrittivo</label>
                    <input type="text" id="form-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: Idrocarburi Policiclici Aromatici (GC-MS)">
                </div>
                <div class="grid grid-cols-3 gap-4 pt-4 border-t">
                     <div>
                        <label for="form-field-u-rif" class="block text-sm font-medium text-gray-700" title="Incertezza massima del materiale di riferimento (%)">U rif. (%)</label>
                        <input type="number" id="form-field-u-rif" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 15.0">
                    </div>
                    <div>
                        <label for="form-field-u-icv" class="block text-sm font-medium text-gray-700" title="Incertezza massima del controllo di taratura (ICV, %)">U ICV (%)</label>
                        <input type="number" id="form-field-u-icv" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 20.0">
                    </div>
                    <div>
                        <label for="form-field-cv" class="block text-sm font-medium text-gray-700" title="Coefficiente di variazione massimo (%)">CV max (%)</label>
                        <input type="number" id="form-field-cv" class="mt-1 w-full p-2 border border-gray-300 rounded-md" placeholder="Es: 15.0">
                    </div>
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const id = modalBody.querySelector('#form-field-id').value.trim();
        const name = modalBody.querySelector('#form-field-name').value.trim();
        const u_rif_perc = parseFloat(modalBody.querySelector('#form-field-u-rif').value);
        const u_icv_perc = parseFloat(modalBody.querySelector('#form-field-u-icv').value);
        const cv_perc = parseFloat(modalBody.querySelector('#form-field-cv').value);

        if (!id || !name) {
            showToast("ID e Nome non possono essere vuoti.", 'warning');
            return;
        }
        if (isNaN(u_rif_perc) || isNaN(u_icv_perc) || isNaN(cv_perc)) {
            showToast("Tutti i campi dei criteri devono essere numeri validi.", 'warning');
            return;
        }
        if (appState.libraries.methods[id]) {
            showToast("Esiste già un metodo con questo ID.", 'warning');
            return;
        }

        appState.libraries.methods[id] = { name, u_rif_perc, u_icv_perc, cv_perc };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionEditMethod(id) {
    const item = appState.libraries.methods[id];
    if (!item) return;

    const confirmed = await formModal.show({
        title: 'Modifica Metodo e Criteri',
        bodyHTML: `
            <div class="space-y-4">
                <div>
                    <label for="form-field-id" class="block text-sm font-medium text-gray-700">ID Metodo (non modificabile)</label>
                    <input type="text" id="form-field-id" class="mt-1 w-full p-2 border bg-gray-100 border-gray-300 rounded-md" value="${id}" readonly>
                </div>
                <div>
                    <label for="form-field-name" class="block text-sm font-medium text-gray-700">Nome Descrittivo</label>
                    <input type="text" id="form-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.name}">
                </div>
                 <div class="grid grid-cols-3 gap-4 pt-4 border-t">
                     <div>
                        <label for="form-field-u-rif" class="block text-sm font-medium text-gray-700" title="Incertezza massima del materiale di riferimento (%)">U rif. (%)</label>
                        <input type="number" id="form-field-u-rif" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.u_rif_perc}">
                    </div>
                    <div>
                        <label for="form-field-u-icv" class="block text-sm font-medium text-gray-700" title="Incertezza massima del controllo di taratura (ICV, %)">U ICV (%)</label>
                        <input type="number" id="form-field-u-icv" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.u_icv_perc}">
                    </div>
                    <div>
                        <label for="form-field-cv" class="block text-sm font-medium text-gray-700" title="Coefficiente di variazione massimo (%)">CV max (%)</label>
                        <input type="number" id="form-field-cv" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${item.cv_perc}">
                    </div>
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva Modifiche', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const newName = modalBody.querySelector('#form-field-name').value.trim();
        const u_rif_perc = parseFloat(modalBody.querySelector('#form-field-u-rif').value);
        const u_icv_perc = parseFloat(modalBody.querySelector('#form-field-u-icv').value);
        const cv_perc = parseFloat(modalBody.querySelector('#form-field-cv').value);

        if (!newName) {
            showToast("Il nome non può essere vuoto.", 'warning');
            return;
        }
        if (isNaN(u_rif_perc) || isNaN(u_icv_perc) || isNaN(cv_perc)) {
            showToast("Tutti i campi dei criteri devono essere numeri validi.", 'warning');
            return;
        }
        appState.libraries.methods[id] = { name: newName, u_rif_perc, u_icv_perc, cv_perc };
        setDirty();
        updateLibraryRevision();
        render();
    }
}

async function actionRemoveMethod(id) {
    const confirm = await choiceModal.show({
        title: 'Conferma Rimozione',
        bodyContent: `Sei sicuro di voler rimuovere il metodo "<strong>${appState.libraries.methods[id].name}</strong>"? L'azione è irreversibile.`,
        buttons: [
            { text: 'Annulla', value: false, class: secondaryBtnClass },
            { text: 'Rimuovi', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
        ]
    });

    if (confirm) {
        delete appState.libraries.methods[id];
        // Controlla se il metodo era in uso nel progetto corrente e, in caso, lo resetta
        if (appState.project.method === id) {
            appState.project.method = null;
        }
        setDirty();
        updateLibraryRevision();
        render();
    }
}

// --- PROJECT LIFECYCLE ACTIONS (NEW) ---
async function actionNewProject() {
    if (isDirty) {
        const confirmed = await choiceModal.show({
            title: 'Creare un Nuovo Progetto?',
            bodyContent: 'Ci sono modifiche non salvate che andranno perse. Sei sicuro di voler continuare?',
            buttons: [
                { text: 'Annulla', value: false, class: secondaryBtnClass },
                { text: 'Crea Nuovo senza Salvare', value: true, class: 'bg-red-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-red-700' }
            ]
        });
        if (!confirmed) return; // User cancelled
    }
    appState = getInitialAppState();
    appState.ui.currentFileName = null; // Ensure no filename is associated
    actionAddSample(); // Create a blank sample to start with
    setDirty(false);   // A new project is not dirty
    render();
}

async function actionOpenProject() {
    if (isDirty) {
        const confirmed = await choiceModal.show({
            title: 'Aprire un Progetto?',
            bodyContent: 'Ci sono modifiche non salvate che andranno perse. Sei sicuro di voler continuare?',
            buttons: [
                { text: 'Annulla', value: false, class: secondaryBtnClass },
                { text: 'Apri senza Salvare', value: true, class: 'bg-red-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-red-700' }
            ]
        });
        if (!confirmed) return; // User cancelled
    }
    // This function just triggers the hidden file input.
    document.getElementById('load-data-input').click();
}

function actionSaveProject() {
    if (!appState.ui.currentFileName) {
        actionSaveProjectAs();
        return;
    }
    const stateString = JSON.stringify(appState, null, 2);
    const blob = new Blob([stateString], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = appState.ui.currentFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);

    setDirty(false);
    renderFileStatus(); // Update UI immediately
    addProjectToRecents(appState);
    showToast(`Progetto salvato: ${appState.ui.currentFileName}`, 'success');
}

async function actionSaveProjectAs() {
    const sanitizedProjectName = (appState.project.projectName || 'progetto_senza_nome').replace(/[^a-z0-9_-\s.]/gi, '').trim();
    const defaultFileName = `${sanitizedProjectName.replace(/\s/g, '_')}.json`;

    const confirmed = await formModal.show({
        title: 'Salva Progetto con Nome',
        bodyHTML: `
            <div>
                <label for="form-field-filename" class="block text-sm font-medium text-gray-700">Nome del File</label>
                <input type="text" id="form-field-filename" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${defaultFileName}">
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const fileName = modalBody.querySelector('#form-field-filename').value.trim();

        if (fileName) {
            if (!fileName.toLowerCase().endsWith('.json')) {
                showToast("Il nome del file deve terminare con '.json'", 'warning');
                return;
            }
            appState.ui.currentFileName = fileName;
            actionSaveProject(); // Now call the main save function
        } else {
            showToast("Il nome del file non può essere vuoto.", 'warning');
        }
    }
}

const RECENT_PROJECTS_KEY = 'unccalib_recent_projects';
const MAX_RECENT_PROJECTS = 5;

function getRecentProjects() {
    try {
        const recent = localStorage.getItem(RECENT_PROJECTS_KEY);
        return recent ? JSON.parse(recent) : [];
    } catch (e) {
        console.error("Failed to get recent projects from localStorage", e);
        return [];
    }
}

function addProjectToRecents(stateToSave) {
    try {
        let recentProjects = getRecentProjects();
        // Create a new entry for the project
        const newEntry = {
            name: stateToSave.project.projectName || 'Progetto senza nome',
            fileName: stateToSave.ui.currentFileName,
            timestamp: new Date().getTime(),
            state: stateToSave // Store the entire state
        };

        // Remove any existing entry with the same filename to avoid duplicates
        recentProjects = recentProjects.filter(p => p.fileName !== newEntry.fileName);

        // Add the new entry to the top of the list
        recentProjects.unshift(newEntry);

        // Trim the list to the maximum allowed size
        if (recentProjects.length > MAX_RECENT_PROJECTS) {
            recentProjects = recentProjects.slice(0, MAX_RECENT_PROJECTS);
        }

        localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(recentProjects));
        renderRecentFiles(); // Update the UI
    } catch (e) {
        console.error("Failed to add project to recents", e);
    }
}

function renderRecentFiles() {
    const recentProjects = getRecentProjects();
    const listElement = document.getElementById('recent-files-list');
    if (!listElement) return;

    listElement.innerHTML = ''; // Clear existing list

    if (recentProjects.length === 0) {
        listElement.innerHTML = '<span class="text-gray-400 block px-4 py-2 text-sm">Nessun file recente</span>';
        return;
    }

    recentProjects.forEach((project, index) => {
        const link = document.createElement('a');
        link.href = '#';
        link.className = 'text-gray-700 block px-4 py-2 text-sm hover:bg-gray-100';
        link.textContent = project.name;
        link.title = `${project.fileName}\nSalvato: ${new Date(project.timestamp).toLocaleString()}`;
        link.dataset.projectIndex = index;
        link.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isDirty) {
                const confirmed = await choiceModal.show({
                    title: 'Aprire un Progetto Recente?',
                    bodyContent: 'Ci sono modifiche non salvate che andranno perse. Sei sicuro di voler continuare?',
                    buttons: [
                        { text: 'Annulla', value: false, class: secondaryBtnClass },
                        { text: 'Apri senza Salvare', value: true, class: 'bg-red-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-red-700' }
                    ]
                });
                if (!confirmed) return;
            }
            loadRecentProject(index);
            // Hide the dropdowns
            document.getElementById('file-menu-dropdown').classList.add('hidden');
            document.getElementById('recent-files-dropdown').classList.add('hidden');
        });
        listElement.appendChild(link);
    });
}

function loadRecentProject(index) {
    try {
        const recentProjects = getRecentProjects();
        const projectToLoad = recentProjects[index];
        if (projectToLoad && projectToLoad.state) {
            appState = projectToLoad.state;
            // Ensure the filename from the recent entry is restored to the state
            if (projectToLoad.fileName) {
                appState.ui.currentFileName = projectToLoad.fileName;
            }
            setDirty(false);
            render();
        } else {
            throw new Error("Progetto recente non trovato o corrotto.");
        }
    } catch (e) {
        console.error("Failed to load recent project", e);
        showToast(`Errore nel caricamento del progetto recente: ${e.message}`, 'error');
    }
}


async function actionDuplicateProject() {
    // Create a deep copy of the state to avoid modifying the current one.
    const duplicatedState = deepCopy(appState);

    // Modify the duplicated state to mark it as a copy.
    duplicatedState.project.projectName = `${duplicatedState.project.projectName} (copia)`;
    duplicatedState.ui.currentFileName = null; // This is a new, unsaved project.

    // Suggest a filename for the duplicated project.
    const sanitizedProjectName = (duplicatedState.project.projectName).replace(/[^a-z0-9_-\s.]/gi, '').trim();
    const suggestedFileName = `${sanitizedProjectName.replace(/\s/g, '_')}.json`;

    const confirmed = await formModal.show({
        title: 'Duplica e Salva Progetto',
        bodyHTML: `
            <p>Verrà creata una copia del progetto attuale. Inserisci un nome per il nuovo file.</p>
            <div class="mt-4">
                <label for="form-field-filename" class="block text-sm font-medium text-gray-700">Nome del File Duplicato</label>
                <input type="text" id="form-field-filename" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${suggestedFileName}">
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Duplica e Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const fileName = modalBody.querySelector('#form-field-filename').value.trim();

        if (fileName) {
             if (!fileName.toLowerCase().endsWith('.json')) {
                showToast("Il nome del file deve terminare con '.json'", 'warning');
                return;
            }
            const stateString = JSON.stringify(duplicatedState, null, 2);
            const blob = new Blob([stateString], { type: 'application/json' });

            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            // Importantly, we do NOT change the current appState.
        } else {
            showToast("Il nome del file non può essere vuoto.", 'warning');
        }
    }
}

async function actionRenameProject() {
    const confirmed = await formModal.show({
        title: 'Rinomina Progetto',
        bodyHTML: `
            <div>
                <label for="form-field-new-name" class="block text-sm font-medium text-gray-700">Nuovo Nome del Progetto</label>
                <input type="text" id="form-field-new-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md" value="${appState.project.projectName}">
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (confirmed) {
        const modalBody = document.getElementById('form-modal-body');
        const newName = modalBody.querySelector('#form-field-new-name').value.trim();
        if (newName) {
            appState.project.projectName = newName;
            setDirty();
            render(); // Re-render to show the new name in the input
        } else {
            showToast("Il nome del progetto non può essere vuoto.", 'warning');
        }
    }
}

async function actionLoadMultipleProjects(event) {
    const files = event.target.files;
    if (!files || files.length === 0) {
        return; // No files selected
    }

    loadedProjectsData = []; // Reset the array
    const filePromises = [];

    for (const file of files) {
        const promise = new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const loadedState = JSON.parse(e.target.result);
                    if (!loadedState.version || !loadedState.project) {
                        reject(new Error(`File ${file.name} non è un file di progetto valido.`));
                        return;
                    }
                    // Add filename for reference
                    loadedState.fileName = file.name;
                    resolve(loadedState);
                } catch (error) {
                    reject(new Error(`Errore nel parsing del file ${file.name}: ${error.message}`));
                }
            };
            reader.onerror = () => {
                reject(new Error(`Errore nella lettura del file ${file.name}.`));
            };
            reader.readAsText(file);
        });
        filePromises.push(promise);
    }

    try {
        const allProjectStates = await Promise.all(filePromises);
        loadedProjectsData = allProjectStates;

        // Update UI to show loaded projects
        const loadedFilesP = document.getElementById('multi-project-loaded-files');
        if (loadedFilesP) {
            if (loadedProjectsData.length > 0) {
                const projectNames = loadedProjectsData.map(p => p.project.projectName || p.fileName).join(', ');
                loadedFilesP.textContent = `Progetti caricati: ${loadedProjectsData.length}. (${projectNames})`;
                loadedFilesP.classList.remove('italic', 'text-gray-600');
                loadedFilesP.classList.add('font-semibold', 'text-green-700');
            } else {
                loadedFilesP.textContent = 'Nessun progetto caricato.';
                loadedFilesP.classList.remove('font-semibold', 'text-green-700');
                loadedFilesP.classList.add('italic', 'text-gray-600');
            }
        }
        showToast(`${loadedProjectsData.length} progetti caricati con successo!`, 'success');
    } catch (error) {
        showToast(`Errore durante il caricamento dei progetti: ${error.message}`, 'error');
        // Reset in case of error
        loadedProjectsData = [];
        const loadedFilesP = document.getElementById('multi-project-loaded-files');
         if (loadedFilesP) {
            loadedFilesP.textContent = 'Errore nel caricamento. Riprova.';
            loadedFilesP.classList.remove('font-semibold', 'text-green-700');
            loadedFilesP.classList.add('italic', 'text-red-600');
        }
    } finally {
        // Reset the file input so the same files can be loaded again
        event.target.value = null;
    }
}

async function handleFileLoad(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => { // La funzione ora è async
        try {
            const loadedState = JSON.parse(e.target.result);
            if (!loadedState.project) throw new Error("File non valido o corrotto.");

            // Conserva le librerie e la versione correnti dell'utente
            const currentUserLibraries = deepCopy(appState.libraries);
            const currentVersion = appState.version;

            appState = loadedState;
            appState.libraries = currentUserLibraries; // Ripristina le librerie dell'utente
            appState.version = currentVersion; // Ripristina la versione dell'applicazione

            // Retrocompatibilità per progetti che non hanno lo stato UI
            if (!appState.ui) {
                appState.ui = getInitialAppState().ui;
            }
            appState.ui.currentFileName = file.name;

            // Retrocompatibilità per la struttura 'treatments' mancante
            if (!appState.treatments) {
                console.log("Vecchio formato di progetto rilevato. Creazione della struttura 'treatments' in corso...");
                appState.treatments = [];
                // Per ogni campione, crea una voce 'treatmentSample' vuota.
                // Questo permette a `calculateExpandedUncertainty` di procedere
                // e includere i contributi di spike e taratura.
                appState.samples.forEach(sample => {
                    appState.treatments.push({
                        id: `ts-${Date.now()}-${sample.id}`,
                        sampleId: sample.id,
                        treatments: [],
                        results: null
                    });
                });
            }

            // Retrocompatibilità per campioni SST (aggiunta campi mancanti)
            appState.samples.forEach(sample => {
                if (!sample.hasOwnProperty('mode')) sample.mode = 'standard';
                if (!sample.hasOwnProperty('sstData')) sample.sstData = [];
                // Assicura che i dati SST abbiano la struttura corretta se vuoti o parziali
                if (sample.mode === 'sst' && (!sample.sstData || sample.sstData.length === 0)) {
                     sample.sstData = [
                        { id: Date.now(), m1: null, m0: null },
                        { id: Date.now() + 1, m1: null, m0: null },
                        { id: Date.now() + 2, m1: null, m0: null }
                    ];
                }
            });

            // Compatibility checks
            if (!appState.reportSettings) appState.reportSettings = getInitialAppState().reportSettings;
            if (!appState.validation) appState.validation = getInitialAppState().validation;
            if (!appState.libraries.methods) appState.libraries.methods = deepCopy(DEFAULT_METHODS_LIBRARY);
            if (typeof appState.ui.showGuaranteedUncertainty === 'undefined') appState.ui.showGuaranteedUncertainty = false; // Aggiunge se non esiste

            // --- GESTIONE RETROCOMPATIBILITÀ CRITERI GARANTITI ---
            if (appState.guaranteedCriteria && appState.libraries.methods) {
                console.log("Rilevato vecchio formato di progetto. Migrazione dei criteri in corso...");
                for (const methodId in appState.libraries.methods) {
                    if (appState.libraries.methods.hasOwnProperty(methodId)) {
                        const method = appState.libraries.methods[methodId];
                        method.u_rif_perc = appState.guaranteedCriteria.materiale_riferimento?.[methodId] ?? 0;
                        method.u_icv_perc = appState.guaranteedCriteria.controllo_taratura?.[methodId] ?? 0;
                        method.cv_perc = appState.guaranteedCriteria.coefficiente_variazione?.[methodId] ?? 0;
                    }
                }
                delete appState.guaranteedCriteria; // Rimuove la vecchia struttura
                console.log("Migrazione completata.");
            }


            if (!appState.project.projectName) {
                const fileNameWithoutExt = file.name.endsWith('.json') ? file.name.slice(0, -5) : file.name;
                appState.project.projectName = fileNameWithoutExt.replace(/_/g, ' ');
            }

            // --- GESTIONE RETROCOMPATIBILITÀ METODI ---
            if (typeof appState.project.method === 'string' && appState.project.method.trim() !== '') {
                const oldMethodName = appState.project.method.trim();
                const matchingMethodId = Object.keys(appState.libraries.methods).find(id =>
                    appState.libraries.methods[id].name.toLowerCase() === oldMethodName.toLowerCase()
                );

                if (matchingMethodId) {
                    appState.project.method = matchingMethodId; // Trovata corrispondenza automatica
                } else {
                    // Se non viene trovata una corrispondenza, imposta il metodo a null per evitare errori.
                    // La logica del prompt/modal è instabile per i test automatici.
                    console.warn(`Metodo "${oldMethodName}" non trovato nella libreria. Impostato a null.`);
                    appState.project.method = null;
                }
            } else if (typeof appState.project.method !== 'string') {
                // Se il campo `method` non è una stringa (es. `null` o non definito), lo normalizziamo a `null`.
                // Questo copre i casi in cui il campo è assente o già nel nuovo formato (ma magari con un valore non valido).
                if (!appState.libraries.methods[appState.project.method]) {
                    appState.project.method = null;
                }
            }


            // --- Retro-compatibility for Spike Uncertainty ---
            if (typeof appState.spikeUncertainty.useCommonReferenceMaterial === 'undefined') {
                appState.spikeUncertainty.useCommonReferenceMaterial = false;
            }

            // --- NUOVA RETROCOMPATIBILITÀ (v3.1.0) per `dilutionType` ---
            // I file più vecchi non avevano la distinzione tra "Porta a Volume" e "Aggiungi Solvente".
            // Di default, tutti i vecchi trattamenti erano "Porta a Volume".
            console.log("Checking for backward compatibility on dilutionType...");

            // 1. Controlla in `treatments`
            if (appState.treatments && Array.isArray(appState.treatments)) {
                appState.treatments.forEach(ts => {
                    if (ts.treatments && Array.isArray(ts.treatments)) {
                        ts.treatments.forEach(treatment => {
                            if (treatment.type === 'diluizione' && typeof treatment.dilutionType === 'undefined') {
                                treatment.dilutionType = 'bringToVolume';
                                console.log(`Compatibility fix: Set dilutionType for treatment ${treatment.id}`);
                            }
                        });
                    }
                });
            }

            // 2. Controlla in `spikeUncertainty`
            if (appState.spikeUncertainty) {
                for (const sampleId in appState.spikeUncertainty) {
                    const sampleSpike = appState.spikeUncertainty[sampleId];
                    if (sampleSpike && sampleSpike.steps && Array.isArray(sampleSpike.steps)) {
                        sampleSpike.steps.forEach(step => {
                            // I vecchi step di spike erano solo diluizioni, quindi non serve controllare il tipo.
                            if (typeof step.dilutionType === 'undefined') {
                                step.dilutionType = 'bringToVolume';
                                console.log(`Compatibility fix: Set dilutionType for spike step ${step.id}`);
                            }
                        });
                    }
                }
            }
            if (typeof appState.spikeUncertainty.commonReferenceMaterial === 'undefined') {
                appState.spikeUncertainty.commonReferenceMaterial = getInitialAppState().spikeUncertainty.commonReferenceMaterial;
            }

            for (const key in appState.spikeUncertainty) {
                if (key !== 'useCommonReferenceMaterial' && key !== 'commonReferenceMaterial') {
                    const sampleSpike = appState.spikeUncertainty[key];
                    if (typeof sampleSpike === 'object' && sampleSpike !== null) {
                        if (!sampleSpike.hasOwnProperty('productCode')) {
                            sampleSpike.productCode = '';
                        }
                        if (!sampleSpike.hasOwnProperty('lot')) {
                            sampleSpike.lot = '';
                        }
                    }
                }
            }
            // --- End Retro-compatibility ---

            setDirty(true); // A newly loaded project is considered a modification.
            addProjectToRecents(appState);
            render(); // Render everything with the new state
            console.log("Project successfully loaded and rendered:", file.name);

        } catch (error) {
            console.error(`Errore nel caricamento: ${error.message}`);
        } finally {
            event.target.value = null;
        }
    };
    reader.readAsText(file);
}

// --- Automated Tests ---
const assert = (condition, message) => {
    const testResultsContainer = document.getElementById('test-results-container');
    if (!testResultsContainer) {
        console.error("Test results container not found!");
        return;
    }
    const pass = Boolean(condition);
    const li = document.createElement('li');
    li.className = `p-2 rounded-md ${pass ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`;
    li.textContent = `${pass ? '✅ PASS:' : '❌ FAIL:'} ${message}`;
    testResultsContainer.appendChild(li);
    if (!pass) {
        console.error(`Assertion failed: ${message}`);
        throw new Error(`Test failed: ${message}`);
    }
};

const testSuite = async (name, testFn) => {
    const testResultsContainer = document.getElementById('test-results-container');
    const h3 = document.createElement('h3');
    h3.className = 'text-lg font-semibold mt-4 mb-2';
    h3.textContent = `Suite: ${name}`;
    if (testResultsContainer) {
        testResultsContainer.appendChild(h3);
    }
    await testFn();
};

async function runGlasswareCrudTests() {
    await testSuite('Glassware CRUD', async () => {
        console.log('Starting Glassware CRUD tests...');
        const originalLibrary = deepCopy(appState.libraries.glassware);
        appState.libraries.glassware = {};

        // 1. Add
        appState.libraries.glassware['Test Flask'] = { volume: 100, uncertainty: 0.1 };
        render();
        assert(appState.libraries.glassware['Test Flask'], 'ADD: Item should exist in state');

        // 2. Edit
        const oldName = 'Test Flask';
        const newName = 'Test Flask Edited';
        const item = appState.libraries.glassware[oldName];
        item.volume = 150;
        delete appState.libraries.glassware[oldName];
        appState.libraries.glassware[newName] = item;
        render();
        assert(appState.libraries.glassware[newName] && appState.libraries.glassware[newName].volume === 150, 'EDIT: Item should be renamed and updated');
        assert(!appState.libraries.glassware[oldName], 'EDIT: Old item should be removed');

        // 3. Duplicate
        const duplicatedName = 'Test Flask Edited (copia)';
        appState.libraries.glassware[duplicatedName] = deepCopy(appState.libraries.glassware[newName]);
        render();
        assert(appState.libraries.glassware[duplicatedName], 'DUPLICATE: New item should exist');
        assert(appState.libraries.glassware[duplicatedName].volume === 150, 'DUPLICATE: New item should have same data');

        // 4. Remove
        delete appState.libraries.glassware[newName];
        render();
        assert(!appState.libraries.glassware[newName], 'REMOVE: Item should be removed from state');

        // Restore original library
        appState.libraries.glassware = originalLibrary;
        render();
    });
}

async function runPipetteCrudTests() {
    await testSuite('Pipette CRUD', async () => {
        console.log('Starting Pipette CRUD tests...');
        const originalLibrary = deepCopy(appState.libraries.pipettes);
        appState.libraries.pipettes = {};

        // 1. Add
        const newPipette = {
            calibrationPoints: [{ volume: 1, U_rel_percent: 1 }, { volume: 5, U_rel_percent: 0.5 }]
        };
        appState.libraries.pipettes['TestPipette'] = newPipette;
        render();
        assert(appState.libraries.pipettes['TestPipette'], 'ADD: Pipette should exist');
        assert(appState.libraries.pipettes['TestPipette'].calibrationPoints.length === 2, 'ADD: Pipette should have 2 calibration points');

        // 2. Edit
        const editedPipette = appState.libraries.pipettes['TestPipette'];
        editedPipette.calibrationPoints.push({ volume: 10, U_rel_percent: 0.2 });
        appState.libraries.pipettes['TestPipetteEdited'] = editedPipette;
        delete appState.libraries.pipettes['TestPipette'];
        render();
        assert(appState.libraries.pipettes['TestPipetteEdited'].calibrationPoints.length === 3, 'EDIT: Pipette should have 3 calibration points');
        assert(!appState.libraries.pipettes['TestPipette'], 'EDIT: Old pipette should be removed');

        // 3. Duplicate
        const duplicatedName = 'TestPipetteEdited (copia)';
        appState.libraries.pipettes[duplicatedName] = deepCopy(appState.libraries.pipettes['TestPipetteEdited']);
        render();
        assert(appState.libraries.pipettes[duplicatedName], 'DUPLICATE: Duplicated pipette should exist');
        assert(appState.libraries.pipettes[duplicatedName].calibrationPoints.length === 3, 'DUPLICATE: Duplicated pipette should have same data');

        // 4. Remove
        delete appState.libraries.pipettes['TestPipetteEdited'];
        render();
        assert(!appState.libraries.pipettes['TestPipetteEdited'], 'REMOVE: Pipette should be removed');

        // Restore original library
        appState.libraries.pipettes = originalLibrary;
        render();
    });
}

async function runCalculationTests() {
    await testSuite('Calculation Logic', async () => {
        console.log('Starting Calculation Logic tests...');

        // Test case for _get_pipette_uncertainty_contribution
        const pipetteId = '043CHR'; // From default library
        const volume = 0.7; // A volume between calibration points 0.5 and 1.0
        const expected_U_perc = 2.1; // Max of U% for 0.5 (0.57) and 1.0 (2.1)

        // U% (k=2) -> u_rel% = U% / 2
        const expected_correct_u_rel_perc = expected_U_perc / 2;

        const result = _get_pipette_uncertainty_contribution(pipetteId, volume, appState.libraries);

        assert(
            Math.abs(result.u_rel_perc - expected_correct_u_rel_perc) < 1e-9,
            `Pipette uncertainty (u_rel_perc) should be ~${expected_correct_u_rel_perc.toFixed(4)} (FIXED)`
        );
    });
}

async function runAllTests() {
    // Hide modals in case they are open from previous actions
    if (typeof choiceModal !== 'undefined' && choiceModal.backdrop && !choiceModal.backdrop.classList.contains('hidden')) await choiceModal.hide();
    if (typeof formModal !== 'undefined' && formModal.backdrop && !formModal.backdrop.classList.contains('hidden')) await formModal.hide();
    if (typeof multiChoiceModal !== 'undefined' && multiChoiceModal.backdrop && !multiChoiceModal.backdrop.classList.contains('hidden')) await multiChoiceModal.hide();

    // Clear previous results
    const resultsContainer = document.getElementById('test-results-container');
    if (resultsContainer) {
        resultsContainer.innerHTML = '';
    }

    console.log('Running all automated tests...');

    try {
        await runGlasswareCrudTests();
        await runPipetteCrudTests();
        await runCalculationTests();
        console.log('All tests completed successfully.');
        // Display success message in the UI
        if (resultsContainer) {
            const li = document.createElement('li');
            li.className = 'p-2 rounded-md bg-blue-100 text-blue-800 font-bold';
            li.textContent = '🎉 All tests completed successfully!';
            resultsContainer.appendChild(li);
        }
        return "All tests passed.";
    } catch(e) {
        console.error("Test run failed:", e);
        return `Test failed: ${e.message}`;
    }
}
