import { evaluarVitales } from '../utils/Vitales.js';

export default function ConstantesVitales({ triaje, especie }) {
    if (!triaje) return null;
    const alertas = evaluarVitales(triaje, especie);
    return (
        <>
            <div className="vitals-strip" aria-label="Constantes vitales del triaje">
                <div className="vital">
                    <div className="vital-label">Peso</div>
                    <div className="vital-value">{triaje.peso} kg</div>
                </div>
                <div className={`vital ${alertas.temperatura ? 'is-alert' : ''}`}>
                    <div className="vital-label">Temperatura</div>
                    <div className="vital-value">{triaje.temperatura} °C</div>
                    {alertas.temperatura && <div className="vital-note">{alertas.temperatura}</div>}
                </div>
                <div className={`vital ${alertas.frecuenciaCardiaca ? 'is-alert' : ''}`}>
                    <div className="vital-label">Frec. cardíaca</div>
                    <div className="vital-value">{triaje.frecuenciaCardiaca || '—'} lpm</div>
                    {alertas.frecuenciaCardiaca && <div className="vital-note">{alertas.frecuenciaCardiaca}</div>}
                </div>
            </div>
            {triaje.observaciones && <p className="card-hint">Observaciones: {triaje.observaciones}</p>}
        </>
    );
}