// =================================================================================
// MOTORE STATISTICO E COSTANTI DI RIFERIMENTO
// (Shapiro-Wilk, Huber, Dixon, Grubbs, Statistiche descrittive, Regressione, t di Student)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E1)
// =================================================================================

// --- STATISTICAL CONSTANTS & BUSINESS LOGIC ---
const a_coeffs_table = { 3:[0.7071],4:[0.6872,0.1677],5:[0.6646,0.2413],6:[0.6431,0.2806,0.0875],7:[0.6233,0.3031,0.1401],8:[0.6052,0.3164,0.1743,0.0561],9:[0.5888,0.3244,0.1976,0.0947],10:[0.5739,0.3291,0.2141,0.1224,0.0399],11:[0.5601,0.3315,0.2260,0.1429,0.0695],12:[0.5475,0.3325,0.2347,0.1586,0.0922,0.0303],13:[0.5359,0.3325,0.2412,0.1707,0.1099,0.0539],14:[0.5251,0.3318,0.2460,0.1802,0.1240,0.0727,0.0240],15:[0.5150,0.3306,0.2495,0.1878,0.1353,0.0880,0.0433],16:[0.5056,0.3290,0.2521,0.1939,0.1447,0.1005,0.0593,0.0196],17:[0.4968,0.3273,0.2540,0.1988,0.1524,0.1109,0.0725,0.0359],18:[0.4886,0.3253,0.2553,0.2027,0.1587,0.1197,0.0837,0.0496,0.0153],19:[0.4808,0.3232,0.2561,0.2059,0.1641,0.1271,0.0932,0.0612,0.0303],20:[0.4734,0.3211,0.2565,0.2085,0.1686,0.1334,0.1013,0.0711,0.0422,0.0140],21:[0.4643,0.3185,0.2578,0.2119,0.1736,0.1399,0.1092,0.0804,0.0530,0.0263],22:[0.4590,0.3156,0.2571,0.2131,0.1764,0.1443,0.1150,0.0878,0.0618,0.0368,0.0122],23:[0.4542,0.3126,0.2563,0.2139,0.1787,0.1480,0.1201,0.0941,0.0696,0.0459,0.0228],24:[0.4493,0.3098,0.2554,0.2145,0.1807,0.1512,0.1245,0.0997,0.0764,0.0539,0.0321,0.0107],25:[0.4450,0.3069,0.2543,0.2148,0.1822,0.1539,0.1283,0.1046,0.0823,0.0610,0.0403,0.0200],26:[0.4407,0.3043,0.2533,0.2151,0.1836,0.1563,0.1316,0.1089,0.0876,0.0672,0.0476,0.0284,0.0094]};
const kp_coeffs_table = { 3:{g:-0.625,e:0.386,f:0.75},4:{g:-1.107,e:0.714,f:0.6297},5:{g:-1.53,e:0.935,f:0.5521},6:{g:-2.01,e:1.138,f:0.4963},7:{g:-2.356,e:1.245,f:0.4533},8:{g:-2.696,e:1.333,f:0.4186},9:{g:-2.968,e:1.4,f:0.39},10:{g:-3.262,e:1.471,f:0.366},11:{g:-3.485,e:1.515,f:0.3451},12:{g:-3.731,e:1.571,f:0.327},13:{g:-3.936,e:1.613,f:0.3111},14:{g:-4.155,e:1.655,f:0.2969},15:{g:-4.373,e:1.695,f:0.2842},16:{g:-4.567,e:1.724,f:0.2727},17:{g:-4.713,e:1.739,f:0.2622},18:{g:-4.885,e:1.77,f:0.2528},19:{g:-5.018,e:1.786,f:0.244},20:{g:-5.153,e:1.802,f:0.2359},21:{g:-5.291,e:1.818,f:0.2284},22:{g:-5.413,e:1.835,f:0.2207},23:{g:-5.508,e:1.848,f:0.2157},24:{g:-5.605,e:1.862,f:0.2106},25:{g:-5.704,e:1.876,f:0.2063},26:{g:-5.803,e:1.89,f:0.202}};
const STUDENT_T_95_TWO_TAILED = { 1:12.706,2:4.303,3:3.182,4:2.776,5:2.571,6:2.447,7:2.365,8:2.306,9:2.262,10:2.228,11:2.201,12:2.179,13:2.16,14:2.145,15:2.131,16:2.12,17:2.11,18:2.101,19:2.093,20:2.086,21:2.08,22:2.074,23:2.069,24:2.064,25:2.06,26:2.056,27:2.052,28:2.048,29:2.045,30:2.042,infinity:1.96};
function getTValue(n){if(n<=1)return NaN;const df=n-1;if(df>30)return STUDENT_T_95_TWO_TAILED.infinity;return STUDENT_T_95_TWO_TAILED[df]||NaN}
const GRUBBS_CRITICAL_VALUES_0_05 = { 3:1.155,4:1.481,5:1.715,6:1.887,7:2.02,8:2.126,9:2.215,10:2.29,11:2.355,12:2.412,13:2.462,14:2.507,15:2.549,16:2.585,17:2.62,18:2.651,19:2.681,20:2.709,21:2.733,22:2.758,23:2.781,24:2.802,25:2.822,26:2.841 };

/**
 * Custom error class for handling incomplete user input without treating it as a critical failure.
 */
class IncompleteDataError extends Error {
    constructor(message) {
        super(message);
        this.name = "IncompleteDataError";
    }
}

class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = "ValidationError";
    }
}

function shapiroWilk(data) {
    const sorted = data.slice().sort((a, b) => a - b);
    const n = sorted.length;
    if (n < 3 || n > 26) return { W: NaN, kp: NaN, error: "Calcolo supportato per campioni da 3 a 26 dati." };
    const mean = data.reduce((a, b) => a + b, 0) / n;
    const S2 = data.reduce((acc, val) => acc + (val - mean) * (val - mean), 0);
    if (S2 < 1e-19) return { W: 1, kp: Infinity, isNormal: true, mean, S2, b: 0, sorted, coeffs: kp_coeffs_table[n] };
    const a_half = a_coeffs_table[n];
    const a = new Array(n);
    for(let i=0; i < Math.ceil(n/2); i++) { a[i] = -a_half[i]; a[n-1-i] = a_half[i]; }
    if (n % 2 === 1) a[Math.floor(n/2)] = 0;
    const term = sorted.reduce((sum, val, i) => sum + a[i] * val, 0);
    const W = (term * term) / S2;
    const W_prime = Math.min(W, 1.0);
    const {g, e, f} = kp_coeffs_table[n];
    const kp = g + e * Math.log((W_prime - f) / (1 - W_prime));
    return {
        W: W_prime,
        kp: isNaN(kp) ? Infinity : kp,
        isNormal: kp > -1.645,
        mean,
        S2,
        b: term,
        sorted,
        coeffs: { g, e, f }
    };
}

function median(data) {
    if (data.length === 0) return 0;
    const sorted = data.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function calculateHubersTestDetails(data, threshold = 4.5) {
    if (data.length < 3) {
        return { median: NaN, mad: NaN, deviations: [], threshold, outliers: [] };
    }
    const med = median(data);
    const deviations = data.map(d => Math.abs(d - med));
    const mad = median(deviations);
    if (mad < 1e-9) {
        return { median: med, mad, deviations, threshold, outliers: [] };
    }
    const outliers = [];
    data.forEach((value, index) => {
        const statistic = Math.abs(value - med) / mad;
        if (statistic > threshold) {
            outliers.push({ value, index, statistic });
        }
    });
    return { median: med, mad, deviations, threshold, outliers };
}

function hubersTest(data) {
    return calculateHubersTestDetails(data, 4.5).outliers.map(({ value, index }) => ({ value, index }));
}

const DIXON_CRITICAL_VALUES = {
    // N: { '0.05': value, '0.01': value } -- Source: Unichim 179/1 (2011) Prospetto 5
    3: { '0.05': 0.970, '0.01': 0.994 },
    4: { '0.05': 0.829, '0.01': 0.926 },
    5: { '0.05': 0.710, '0.01': 0.821 },
    6: { '0.05': 0.628, '0.01': 0.740 },
    7: { '0.05': 0.569, '0.01': 0.680 },
    8: { '0.05': 0.608, '0.01': 0.717 },
    9: { '0.05': 0.564, '0.01': 0.672 },
    10: { '0.05': 0.530, '0.01': 0.635 },
    11: { '0.05': 0.502, '0.01': 0.605 },
    12: { '0.05': 0.479, '0.01': 0.579 },
    13: { '0.05': 0.611, '0.01': 0.697 },
    14: { '0.05': 0.586, '0.01': 0.670 },
    15: { '0.05': 0.565, '0.01': 0.647 },
    16: { '0.05': 0.546, '0.01': 0.627 },
    17: { '0.05': 0.529, '0.01': 0.610 },
    18: { '0.05': 0.514, '0.01': 0.594 },
    19: { '0.05': 0.501, '0.01': 0.580 },
    20: { '0.05': 0.489, '0.01': 0.567 },
    21: { '0.05': 0.478, '0.01': 0.555 },
    22: { '0.05': 0.468, '0.01': 0.544 },
    23: { '0.05': 0.459, '0.01': 0.535 },
    24: { '0.05': 0.451, '0.01': 0.526 },
    25: { '0.05': 0.443, '0.01': 0.517 },
    26: { '0.05': 0.436, '0.01': 0.510 },
};

function calculateDixonsTestDetails(data) {
    const n = data.length;
    if (n < 3 || n > 26) {
        return { error: `Il test di Dixon non è applicabile per n=${n}.`, outliers: [] };
    }

    const sortedData = data
        .map((value, index) => ({ value, index }))
        .sort((a, b) => a.value - b.value);

    const x = sortedData.map(d => d.value);

    const criticalValues = DIXON_CRITICAL_VALUES[n];
    if (!criticalValues) {
        return { error: `Valori critici di Dixon non disponibili per n=${n}.`, outliers: [] };
    }

    const q_crit_001 = criticalValues['0.01'];
    const q_crit_005 = criticalValues['0.05'];

    let q_min, q_max, formulaType;

    if (n >= 3 && n <= 7) { // r10
        formulaType = 'r10';
        q_min = (x[1] - x[0]) / (x[n - 1] - x[0]);
        q_max = (x[n - 1] - x[n - 2]) / (x[n - 1] - x[0]);
    } else if (n >= 8 && n <= 12) { // r11
        formulaType = 'r11';
        q_min = (x[1] - x[0]) / (x[n - 2] - x[0]);
        q_max = (x[n - 1] - x[n - 2]) / (x[n - 1] - x[1]);
    } else { // n >= 13 && n <= 26 -> r22
        formulaType = 'r22';
        q_min = (x[2] - x[0]) / (x[n - 3] - x[0]);
        q_max = (x[n - 1] - x[n - 3]) / (x[n - 1] - x[2]);
    }

    const results = [];

    if (q_min > q_crit_001) {
        results.push({ value: sortedData[0].value, index: sortedData[0].index, status: 'anomalo' });
    } else if (q_min > q_crit_005) {
        results.push({ value: sortedData[0].value, index: sortedData[0].index, status: 'disperso' });
    }

    if (q_max > q_crit_001) {
        results.push({ value: sortedData[n-1].value, index: sortedData[n-1].index, status: 'anomalo' });
    } else if (q_max > q_crit_005) {
        results.push({ value: sortedData[n-1].value, index: sortedData[n-1].index, status: 'disperso' });
    }

    const outliers = results.filter((v,i,a)=>a.findIndex(t=>(t.index === v.index))===i);
    return {
        n,
        sortedValues: x,
        q_min,
        q_max,
        q_crit_005,
        q_crit_001,
        formulaType,
        outliers,
        error: null
    };
}

function dixonsTest(data) {
    return calculateDixonsTestDetails(data).outliers;
}

function calculateGrubbsTestDetails(data) {
    const n = data.length;
    if (n < 3 || n > 26) {
        return { error: `Il test di Grubbs non è applicabile per n=${n}.`, outliers: [] };
    }

    const mean = ss.mean(data);
    const stdDev = ss.sampleStandardDeviation(data);
    const criticalValue = GRUBBS_CRITICAL_VALUES_0_05[n];

    if (stdDev < 1e-9) {
        return {
            n,
            mean,
            stdDev,
            gStat: 0,
            criticalValue,
            suspectValue: data[0],
            suspectIndex: 0,
            outliers: [],
            error: null
        };
    }

    let maxDev = 0;
    let outlierIndex = -1;
    let outlierValue = null;

    data.forEach((value, index) => {
        const dev = Math.abs(value - mean);
        if (dev > maxDev) {
            maxDev = dev;
            outlierIndex = index;
            outlierValue = value;
        }
    });

    const gStat = maxDev / stdDev;
    const outliers = (gStat > criticalValue) ? [{ value: outlierValue, index: outlierIndex }] : [];

    return {
        n,
        mean,
        stdDev,
        gStat,
        criticalValue,
        suspectValue: outlierValue,
        suspectIndex: outlierIndex,
        outliers,
        error: null
    };
}

function grubbsTest(data) {
    return calculateGrubbsTestDetails(data).outliers;
}

function calculateDescriptiveStatistics(data, nominalValue = null) {
    const n = data.length;
    const mean = n > 0 ? ss.mean(data) : 0;
    const stdDev = n > 1 ? ss.sampleStandardDeviation(data) : 0;
    const t_value = getTValue(n);
    const repeatability_limit_r = n > 1 && t_value ? t_value * stdDev * Math.sqrt(2) : 0;

    return {
        n: n,
        mean: mean,
        max: n > 0 ? ss.max(data) : 0,
        min: n > 0 ? ss.min(data) : 0,
        stdDev: stdDev,
        cv_percent: (mean !== 0 && n > 1) ? (stdDev / Math.abs(mean)) * 100 : 0,
        t_value: t_value,
        repeatability_limit_r: repeatability_limit_r,
        repeatability_limit_r_percent: (mean !== 0 && n > 1) ? (repeatability_limit_r / Math.abs(mean)) * 100 : 0,
        nominalValue: nominalValue,
        recovery: (nominalValue !== null && nominalValue !== 0) ? (mean / nominalValue) * 100 : null
    };
}

/**
 * Calcola la retta di taratura con i minimi quadrati e l'incertezza di un campione incognito.
 * @param {number[]} cal_x - Array delle concentrazioni (asse x) della retta di taratura.
 * @param {number[]} cal_y - Array dei segnali (asse y) della retta di taratura.
 * @param {number} y_k - Segnale del campione incognito.
 * @param {number} [p=1] - Numero di repliche per la misurazione del campione incognito.
 * @returns {object} Un oggetto contenente i risultati del calcolo.
 */
function calculateRegressionLine(cal_x, cal_y) {
    if (cal_x.length !== cal_y.length || cal_x.length < 3) {
        throw new Error("Sono necessari almeno 3 punti di taratura con valori x e y validi.");
    }
    const n = cal_x.length;
    const calibrationData = cal_x.map((val, i) => [val, cal_y[i]]);

    const regression = ss.linearRegression(calibrationData);
    const slope = regression.m;
    const intercept = regression.b;

    if (Math.abs(slope) < 1e-12) {
        throw new Error("La pendenza della retta è zero. Impossibile procedere.");
    }

    const y_calcolato = cal_x.map(xi => slope * xi + intercept);
    const sum_sq_err = cal_y.reduce((acc, yi, i) => {
        const diff = yi - y_calcolato[i];
        return acc + diff * diff;
    }, 0);
    const s_yx = Math.sqrt(sum_sq_err / (n - 2));
    const y_medio = ss.mean(cal_y);
    const x_medio = ss.mean(cal_x);
    const sum_sq_diff_x = cal_x.reduce((acc, xi) => {
        const diff = xi - x_medio;
        return acc + diff * diff;
    }, 0);

    if (sum_sq_diff_x < 1e-12) {
         throw new Error("La deviazione dei punti x di taratura è zero (tutti i punti x sono uguali). Impossibile procedere.");
    }

    return {
        a: intercept,
        b: slope,
        s_yx: s_yx,
        r2: ss.rSquared(calibrationData, (x) => slope * x + intercept),
        n_cal: n,
        x_medio_cal: x_medio,
        y_medio_cal: y_medio,
        sum_sq_diff_x_cal: sum_sq_diff_x
    };
}

function calculateUncertaintyForSample(lineParams, y_k, p = 1) {
    const { a, b, s_yx, n_cal, y_medio_cal, sum_sq_diff_x_cal } = lineParams;

    if (b === 0) { // Should be caught by calculateRegressionLine, but as a safeguard
        throw new Error("La pendenza della retta è zero.");
    }
    const x_k = (y_k - a) / b;

    const term1 = 1 / p;
    const term2 = 1 / n_cal;
    const diff_y = y_k - y_medio_cal;
    const term3 = (diff_y * diff_y) / ((b * b) * sum_sq_diff_x_cal);
    const rootTerm = Math.sqrt(term1 + term2 + term3);
    const ux = (s_yx / Math.abs(b)) * rootTerm;

    const ux_rel_perc = (x_k !== 0) ? (ux / Math.abs(x_k)) * 100 : 0;

    return {
        x_k: x_k,
        ux: ux,
        ux_rel_perc: ux_rel_perc
    };
}

/**
 * Trova il valore t di Student per un dato numero di gradi di libertà (dof).
 * Per dof non interi, usa il valore del dof intero immediatamente inferiore (approccio conservativo).
 * @param {number} dof - Gradi di libertà (può essere un numero con virgola).
 * @returns {number} Il valore t di Student per un'intervallo di confidenza del 95%.
 */
function getStudentTValue(dof) {
    if (isNaN(dof) || dof < 1) {
        return NaN; // Non definito per dof < 1
    }
    if (dof === Infinity) {
        return STUDENT_T_95_TWO_TAILED.infinity;
    }
    // Approccio conservativo: arrotonda per difetto all'intero più vicino.
    const effectiveDof = Math.floor(dof);

    if (effectiveDof >= 30) {
        return STUDENT_T_95_TWO_TAILED.infinity; // Usa 1.96 per dof >= 30
    }
    return STUDENT_T_95_TWO_TAILED[effectiveDof] || STUDENT_T_95_TWO_TAILED.infinity; // Fallback per sicurezza
}

/**
 * Calcola l'incertezza tipo composta (u_c), i gradi di libertà effettivi (v_eff)
 * tramite la formula di Welch-Satterthwaite (JCGM 100:2008 / GUM G.4.1),
 * il fattore di copertura k (t di Student al 95%, GUM Tabella G.2) e l'incertezza estesa U.
 * @param {Array<{name?: string, value: number, dof: number}>} contributions - Lista dei contributi di incertezza e relativi gradi di libertà.
 * @returns {{ u_c: number, v_eff: number, v_eff_truncated: number, k: number, U: number }}
 */
function calculateWelchSatterthwaite(contributions) {
    const u_c = Math.sqrt(contributions.reduce((sum, c) => sum + (c.value * c.value), 0));
    const numerator = Math.pow(u_c, 4);
    const denominator = contributions.reduce((sum, c) => {
        if (c.dof === Infinity || c.dof === 0 || !isFinite(c.dof)) return sum;
        return sum + (Math.pow(c.value, 4) / c.dof);
    }, 0);

    const v_eff = (denominator > 0) ? (numerator / denominator) : Infinity;
    const v_eff_truncated = isFinite(v_eff) ? Math.floor(v_eff) : Infinity;
    const k = getStudentTValue(v_eff);
    const U = k * u_c;

    return {
        u_c,
        v_eff,
        v_eff_truncated,
        k,
        U
    };
}

