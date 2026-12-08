import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import ColaPacientes from '../../components/ColaPacientes';
import ConstantesVitales from '../../components/ConstantesVitales';
import PageHeader from '../../components/PageHeader';
import { evaluarVitales } from '../../utils/vitales';

const TRIAJE_VACIO = { idCita: '', peso: '', temperatura: '', frecuenciaCardiaca: '', observaciones: '' };
const esEstetica = (c) => /est[eé]tica|baño|grooming/i.test(c.tipoServicio || '');

const TABLA_REFERENCIA = [
    { parametro: 'Temperatura rectal', canino: '37.5 – 39.2 °C', felino: '38.0 – 39.2 °C', otro: '37.5 – 39.5 °C' },
    { parametro: 'Frecuencia cardíaca', canino: '60 – 140 lpm', felino: '120 – 240 lpm', otro: '60 – 180 lpm' },
];

export default function Triaje({ triajes = {}, onTriajeRegistrado }) {
    const [citas, setCitas] = useState([]);
    const [mascotas, setMascotas] = useState([]);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();
    const [triajeForm, setTriajeForm] = useState(TRIAJE_VACIO);

    const cargarDatos = async () => {
        try {
            const [resC, resM] = await Promise.all([
                axiosClient.get('/recepcion/citas'),
                axiosClient.get('/recepcion/mascotas'),
            ]);
            setCitas(resC.data);
            setMascotas(resM.data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const mascotaDe = (c) => c.mascota || mascotas.find((m) => m.idMascota === c.idMascota);
    const citasPendientes = citas.filter((c) => c.estado !== 'Atendida' && c.estado !== 'Cancelada' && !esEstetica(c));

    const citaSeleccionada = citas.find((c) => String(c.idCita) === String(triajeForm.idCita));
    const mascotaSeleccionada = citaSeleccionada ? mascotaDe(citaSeleccionada) : undefined;
    const especie = mascotaSeleccionada?.especie;
    const alertas = evaluarVitales(triajeForm, especie);
    const listosIds = Object.keys(triajes).map((id) => Number(id));

    const registrarTriaje = async (e) => {
        e.preventDefault();
        const payload = {
            idCita: Number(triajeForm.idCita),
            peso: Number(triajeForm.peso),
            temperatura: Number(triajeForm.temperatura),
            frecuenciaCardiaca: triajeForm.frecuenciaCardiaca ? Number(triajeForm.frecuenciaCardiaca) : null,
            observaciones: triajeForm.observaciones,
        };
        try {
            await axiosClient.post('/clinica/triaje', payload);
            onTriajeRegistrado?.(triajeForm.idCita, { ...triajeForm });
            ok('Constantes vitales registradas. Paciente habilitado para consulta médica.');
            setTriajeForm((f) => ({ ...TRIAJE_VACIO, idCita: f.idCita }));
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    const triajeRegistrado = triajes[triajeForm.idCita];

    return (
        <div>
            <PageHeader
                titulo="Evaluación de triaje"
                descripcion="Toma de constantes vitales previas a la atención del médico veterinario."
            >
                <span className="badge badge-ok">
                    <span className="material-symbols-outlined" aria-hidden="true">monitor_heart</span>
                    Pre-consulta
                </span>
            </PageHeader>

            <Alerta msg={msg} onCerrar={limpiar} />

            <ColaPacientes
                citas={citasPendientes}
                mascotaDe={mascotaDe}
                seleccionadoId={triajeForm.idCita}
                onSelect={(c) => setTriajeForm((f) => ({ ...f, idCita: String(c.idCita) }))}
                listos={listosIds}
                etiquetaListo="Triaje listo"
            />

            <div className="layout layout-7-5">
                <section className="card" aria-labelledby="titulo-triaje">
                    <div className="card-header">
                        <h2 className="card-title" id="titulo-triaje">
                            <span className="card-title-dot" />
                            Signos vitales del paciente
                        </h2>
                        {triajeForm.idCita && <span className="cell-code">Turno #{triajeForm.idCita}</span>}
                    </div>

                    <form onSubmit={registrarTriaje}>
                        <div className="form-group">
                            <label htmlFor="tri-cita">Cita programada</label>
                            <select
                                id="tri-cita"
                                value={triajeForm.idCita}
                                onChange={(e) => setTriajeForm({ ...triajeForm, idCita: e.target.value })}
                                required
                            >
                                <option value="">-- Seleccione cita en espera --</option>
                                {citasPendientes.map((c) => (
                                    <option key={c.idCita} value={c.idCita}>
                                        Turno #{c.idCita} - {mascotaDe(c)?.nombre || `Mascota #${c.idMascota}`} ({c.tipoServicio})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid-form-3">
                            <div className="form-group">
                                <label htmlFor="tri-peso">Peso (kg)</label>
                                <input
                                    id="tri-peso"
                                    className="is-mono"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    placeholder="12.50"
                                    value={triajeForm.peso}
                                    onChange={(e) => setTriajeForm({ ...triajeForm, peso: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="tri-temp">Temp. (°C)</label>
                                <input
                                    id="tri-temp"
                                    className="is-mono"
                                    type="number"
                                    step="0.1"
                                    placeholder="38.5"
                                    value={triajeForm.temperatura}
                                    onChange={(e) => setTriajeForm({ ...triajeForm, temperatura: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="tri-fc">FC (lpm)</label>
                                <input
                                    id="tri-fc"
                                    className="is-mono"
                                    type="number"
                                    min="0"
                                    placeholder="95"
                                    value={triajeForm.frecuenciaCardiaca}
                                    onChange={(e) => setTriajeForm({ ...triajeForm, frecuenciaCardiaca: e.target.value })}
                                />
                            </div>
                        </div>

                        {(alertas.temperatura || alertas.frecuenciaCardiaca) && (
                            <div className="hint hint-warn" role="status">
                                <span className="material-symbols-outlined" aria-hidden="true">warning</span>
                                Valores fuera del rango habitual:{' '}
                                {[alertas.temperatura, alertas.frecuenciaCardiaca].filter(Boolean).join(' y ').toLowerCase()}.
                                Informa al médico veterinario.
                            </div>
                        )}

                        <div className="form-group">
                            <label htmlFor="tri-obs">Observaciones clínicas</label>
                            <input
                                id="tri-obs"
                                placeholder="Estado general, mucosas, hidratación..."
                                value={triajeForm.observaciones}
                                onChange={(e) => setTriajeForm({ ...triajeForm, observaciones: e.target.value })}
                            />
                        </div>

                        <button type="submit" className="btn btn-primary btn-block">
                            <span className="material-symbols-outlined" aria-hidden="true">monitor_heart</span>
                            Guardar triaje
                        </button>
                    </form>
                </section>

                <section className="card" aria-labelledby="titulo-referencia">
                    <div className="card-header">
                        <h2 className="card-title" id="titulo-referencia">
                            <span className="card-title-dot is-accent" />
                            Ficha y rangos de referencia
                        </h2>
                        <span className={`badge ${especie ? 'badge-info' : 'badge-warn'}`}>
                            {especie || 'Sin paciente'}
                        </span>
                    </div>

                    {mascotaSeleccionada ? (
                        <div className="sub-box">
                            <div className="sub-box-title">
                                <span>{mascotaSeleccionada.nombre}</span>
                                <span className="mono">{mascotaSeleccionada.codigoFicha || `Turno #${citaSeleccionada.idCita}`}</span>
                            </div>
                            <div className="grid-form-2">
                                <div>
                                    <span className="cell-sub">Especie / Raza</span>
                                    <span className="cell-main">
                                        {mascotaSeleccionada.especie}
                                        {mascotaSeleccionada.raza ? ` · ${mascotaSeleccionada.raza}` : ''}
                                    </span>
                                </div>
                                <div>
                                    <span className="cell-sub">Sexo / Motivo</span>
                                    <span className="cell-main">
                                        {mascotaSeleccionada.sexo === 'H' ? 'Hembra' : 'Macho'} · {citaSeleccionada.tipoServicio}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="hint" role="status">
                            <span className="material-symbols-outlined" aria-hidden="true">info</span>
                            Selecciona un paciente en espera para ver su ficha y validar sus constantes según especie.
                        </div>
                    )}

                    {triajeRegistrado && (
                        <div style={{ marginBottom: '1rem' }}>
                            <div className="sub-box-title">
                                <span>Último registro del turno</span>
                                <span className="badge badge-ok">Guardado</span>
                            </div>
                            <ConstantesVitales triaje={triajeRegistrado} especie={especie} />
                        </div>
                    )}

                    <div className="table-wrap">
                        <table>
                            <thead>
                            <tr>
                                <th>Parámetro</th>
                                <th>Canino</th>
                                <th>Felino</th>
                            </tr>
                            </thead>
                            <tbody>
                            {TABLA_REFERENCIA.map((fila) => (
                                <tr key={fila.parametro}>
                                    <td>
                                        <span className="cell-main">{fila.parametro}</span>
                                        {especie && especie !== 'Canino' && especie !== 'Felino' && (
                                            <span className="cell-sub">Otras especies: {fila.otro}</span>
                                        )}
                                    </td>
                                    <td className="cell-num">
                                        {especie === 'Canino' ? (
                                            <span className="badge badge-info">{fila.canino}</span>
                                        ) : (
                                            fila.canino
                                        )}
                                    </td>
                                    <td className="cell-num">
                                        {especie === 'Felino' ? (
                                            <span className="badge badge-info">{fila.felino}</span>
                                        ) : (
                                            fila.felino
                                        )}
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </div>
    );
}