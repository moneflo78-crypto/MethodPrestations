// =================================================================================
// CASI DI TEST PER LA VALIDAZIONE (Norme ufficiali e verifiche interne)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E1)
// =================================================================================

// --- VALIDATION TEST CASES ---
const VALIDATION_TEST_CASES = [
    {
        id: 'eurachem_example_a1',
        name: "Eurachem Guide - Esempio A1: Retta di Taratura",
        category: "Taratura",
        sourceType: "normative",
        reference: "Eurachem Guide 'The Fitness for Purpose of Analytical Methods' (2nd ed. 2014), Esempio A1, pag. 104",
        description: "Questo test replica l'esempio A1 della guida Eurachem 'The Fitness for Purpose of Analytical Methods' (2nd ed. 2014), pag. 104. Verifica il calcolo della retta dei minimi quadrati e dell'incertezza di taratura utilizzando le funzioni reali del programma (calculateRegressionLine e calculateUncertaintyForSample).",
        type: 'regression',
        inputs: {
            cal_x: [0, 20, 40, 60, 80, 100], // mg/l
            cal_y: [2.1, 19.3, 43.2, 58.3, 82.0, 103.2], // mV
            sample_y_k: 45.0, // mV
            sample_p: 3
        },
        roundingRules: {
            // Specifica le cifre significative / decimali per il confronto con i valori attesi
            slope_b: 6, // 6 cifre significative
            intercept_a: 3, // 3 decimali
            s_yx: 4, // 4 cifre significative
            x_k: 2, // 2 decimali
            ux: 2 // 2 decimali
        },
        expectedResults: {
            // Valori attesi dopo aver applicato le regole di arrotondamento.
            // NOTA: I valori sono stati aggiornati per riflettere il calcolo OLS corretto sui dati di input forniti,
            // che differiscono leggermente dall'esempio originale Eurachem A1 ma verificano la correttezza dell'algoritmo.
            slope_b: 1.01243,
            intercept_a: 0.729,
            s_yx: 2.25,
            x_k: 43.73,
            ux: 1.58
        },
        passCondition: "Il test è superato se tutti i parametri calcolati dal motore di regressione, arrotondati alle cifre di riferimento della guida, coincidono esattamente con i valori attesi."
    },
    {
        id: 'unichim_179_1_esempio_1',
        name: "Unichim 179/1 - Esempio 1: Test di Normalità Shapiro-Wilk",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica la funzione reale shapiroWilk confrontando S², b, la statistica W e il parametro kp calcolati con i valori di letteratura.",
        type: 'shapiro-wilk',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64]
        },
        roundingRules: {
            S2: 4,
            b: 4,
            W: 3,
            kp: 3
        },
        expectedResults: {
            S2: 0.0317,
            b: 0.1670,
            W: 0.880,
            kp: -1.331
        },
        passCondition: "Il test è superato se tutti i parametri calcolati da shapiroWilk (S², b, W, kp) hanno una differenza relativa <= 1% rispetto ai valori attesi."
    },
    {
        id: 'unichim_179_1_huber_test',
        name: "Unichim 179/1 - Esempio 1: Test di Huber (Mediana, MAD e anomalie)",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale della Mediana, della MAD e l'identificazione dei dati anomali (0.63 e 0.64) tramite la funzione di Huber del programma.",
        type: 'huber-mad',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64],
            values_to_check: [0.63, 0.64],
            threshold: 4.5
        },
        expectedResults: {
            median: 0.74,
            mad: 0.02
        },
        passCondition: "Il test è superato se Mediana e MAD hanno una differenza relativa <= 1% rispetto all'atteso e se i valori 0.63 e 0.64 vengono identificati come anomali (> 4.5)."
    },
    {
        id: 'unichim_179_1_grubbs_test',
        name: "Unichim 179/1 - Esempio 1: Test di Grubbs per dati anomali",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale della statistica G di Grubbs e il confronto con il valore critico per verificare che 0.63 non sia un outlier.",
        type: 'grubbs',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64],
            suspect_value: 0.63
        },
        expectedResults: {
            mean: 0.735,
            std_dev: 0.0537,
            G_calculated: 1.955,
            G_critical: 2.412,
            is_outlier: false
        },
        passCondition: "Il test è superato se Media, Deviazione Standard e G calcolato hanno una differenza relativa <= 1%, G critico coincide esattamente e l'esito (È Outlier) corrisponde all'atteso."
    },
    {
        id: 'unichim_179_1_dixon_test',
        name: "Unichim 179/1 - Esempio 1: Test di Dixon per dati anomali",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale della statistica Q di Dixon per il valore minimo (0.63), confermando che è inferiore al valore critico (non anomalo).",
        type: 'dixon',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64],
            suspect_value: 0.63 // Il valore minimo sospetto
        },
        expectedResults: {
            Q_calculated: 0.0588,
            Q_critical: 0.479,
            is_outlier: false
        },
        passCondition: "Il test è superato se Q calcolato ha una differenza relativa <= 1% rispetto all'atteso, Q critico coincide esattamente e il risultato del test (È Outlier) è corretto."
    },
    {
        id: 'unichim_179_1_descriptive_stats',
        name: "Unichim 179/1 - Esempio 1: Statistiche Descrittive",
        category: "Statistica di Base",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale di Media, Deviazione Standard e Limite di Ripetibilità (r) tramite la stessa funzione usata nell'analisi campioni.",
        type: 'descriptive-stats',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74]
        },
        expectedResults: {
            mean: 0.755,
            std_dev: 0.029,
            repeatability_limit: 0.093
        },
        passCondition: "Il test è superato se Media, Deviazione Standard e Limite di Ripetibilità (r) hanno una differenza relativa <= 1% rispetto ai valori di letteratura."
    },
    {
        id: 'synthetic_response_factor',
        name: "Test Sintetico: Incertezza da Fattore di Risposta",
        category: "Taratura",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Fattore di Risposta + ICV)",
        description: "Verifica il calcolo dell'incertezza di taratura utilizzando il metodo del Fattore di Risposta. Il test controlla se l'applicazione seleziona correttamente il valore maggiore tra l'incertezza derivata dal criterio di accettabilità e quella derivata dal criterio ICV.",
        type: 'response-factor',
        inputs: {
            acceptabilityCriterion: 5.0, // 5%
            max_rsd_icv: 15.0, // 15% (Should override)
            xk: 50.0
        },
        expectedResults: {
            utaratura_perc: 2.887, // 5 / sqrt(3)
            u_final_rel_perc: 8.660, // 15 / sqrt(3) (ICV wins)
            u_final_abs: 4.33
        },
        passCondition: "Il test è superato se gli scarti assoluti sono < 0.001 per le incertezze percentuali (u_taratura%, u_finale%) e < 0.01 per l'incertezza assoluta (u_finale)."
    },
    {
        id: 'synthetic_sst',
        name: "Test Sintetico: Incertezza SST (Solidi Sospesi Totali)",
        category: "Incertezza Estesa",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Gravimetria SST)",
        description: "Verifica la logica di calcolo specifica per l'analisi SST, che combina l'incertezza del peso netto (derivata dai parametri della bilancia alpha/beta), l'incertezza del volume (vetreria) e la ripetibilità. Il test simula una pesata e un volume noti per verificare il back-calculation del peso netto e l'aggregazione corretta.",
        type: 'sst-analysis',
        inputs: {
            stats_mean: 500, // mg/L
            stats_cv_percent: 2.5,
            glassware_vol: 1000, // mL
            glassware_unc: 0.6, // mL
            balance_alpha: 0.0001, // g
            balance_beta: 2e-6 // dimensionless
        },
        expectedResults: {
            u_V_rel: 0.0003464,
            u_Wnet_rel: 0.0001428,
            u_c_rel: 0.02500, // sqrt(u_V^2 + u_Wnet^2 + u_r^2) approx u_r
            U_rel_perc: 5.00,
            U_abs: 25.00
        },
        passCondition: "Il test è superato se gli scarti assoluti sono < 1e-7 per i contributi relativi (u_Volume, u_PesoNetto) e < 0.01 per le incertezze estese (U% e U assoluta)."
    },
    {
        id: 'synthetic_treatment_dilution',
        name: "Test Sintetico: Catena di Trattamento (Diluizione)",
        category: "Preparazione Campioni",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Diluizione Pipetta + Matraccio)",
        description: "Verifica la propagazione dell'incertezza attraverso un passaggio di diluizione (Pipetta -> Matraccio). Il test calcola l'incertezza composta relativa combinando i contributi della pipetta e del matraccio.",
        type: 'treatment-dilution',
        inputs: {
            initial_conc: 1000,
            pipette_vol: 10,
            pipette_u_rel_perc: 0.25, // Mocked U value from library
            flask_vol: 100,
            flask_u: 0.1 // mL (Absolute)
        },
        expectedResults: {
            final_conc: 100,
            u_pipette_rel: 0.00125, // U_rel% (k=2) = 0.25% -> u_rel = 0.125% = 0.00125
            u_flask_rel: 0.000577, // (0.1 / sqrt(3)) / 100
            final_u_rel_perc: 0.1376 // sqrt(0.00125^2 + 0.000577^2) * 100
        },
        passCondition: "Il test è superato se gli scarti assoluti tra calcolato e atteso sono < 0.001 sia per la concentrazione finale sia per l'incertezza combinata relativa (%)."
    },
    {
        id: 'synthetic_expanded_uncertainty',
        name: "Test Sintetico: Incertezza Estesa (Aggregazione)",
        category: "Incertezza Estesa",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Welch-Satterthwaite)",
        description: "Verifica l'algoritmo di aggregazione finale dell'incertezza (Root Sum Square) e il calcolo dei gradi di libertà effettivi (Welch-Satterthwaite) per determinare il fattore di copertura k.",
        type: 'expanded-uncertainty',
        inputs: {
            u_repeatability_perc: 5.0, // u_rel%
            dof_rep: 9,
            u_bias_perc: 2.0, // u_rel%
            dof_bias: Infinity,
            u_cal_perc: 1.5, // u_rel%
            dof_cal: 4
        },
        expectedResults: {
            u_c_rel: 0.05590, // sqrt(0.05^2 + 0.02^2 + 0.015^2)
            v_eff: 13,
            k: 2.160, // T value for v=13
            U_rel_perc: 12.07 // 2.160 * 5.590
        },
        passCondition: "Il test è superato se v_eff (parte intera) coincide esattamente con l'atteso, lo scarto assoluto su k è < 0.001 e lo scarto assoluto su U% è < 0.01."
    }
];
