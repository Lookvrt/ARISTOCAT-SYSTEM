// src/utils/vitales.js
const RANGOS_ESPECIE = {
    Canino: { tempMin: 37.5, tempMax: 39.2, fcMin: 60, fcMax: 140 },
    Felino: { tempMin: 38.0, tempMax: 39.2, fcMin: 120, fcMax: 240 },
    DEFAULT: { tempMin: 37.5, tempMax: 39.5, fcMin: 60, fcMax: 180 },
};

export function evaluarVitales(triaje, especie) {
    const alertas = { temperatura: '', frecuenciaCardiaca: '' };
    if (!triaje) return alertas;

    const rango = RANGOS_ESPECIE[especie] || RANGOS_ESPECIE.DEFAULT;

    if (triaje.temperatura !== '' && triaje.temperatura != null) {
        const temp = Number(triaje.temperatura);
        if (!Number.isNaN(temp) && temp > 0) {
            if (temp < rango.tempMin) alertas.temperatura = 'Temperatura baja';
            else if (temp > rango.tempMax) alertas.temperatura = 'Temperatura alta';
        }
    }

    if (triaje.frecuenciaCardiaca !== '' && triaje.frecuenciaCardiaca != null) {
        const fc = Number(triaje.frecuenciaCardiaca);
        if (!Number.isNaN(fc) && fc > 0) {
            if (fc < rango.fcMin) alertas.frecuenciaCardiaca = 'Frecuencia cardíaca baja';
            else if (fc > rango.fcMax) alertas.frecuenciaCardiaca = 'Frecuencia cardíaca alta';
        }
    }

    return alertas;
}