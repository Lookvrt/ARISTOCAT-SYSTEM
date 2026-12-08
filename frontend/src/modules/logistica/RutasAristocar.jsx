import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import Modal, { ModalConfirmar } from '../../components/Modal';
import PageHeader from '../../components/PageHeader';

const DESTINO_SEDE = 'Av. Universitaria / Antúnez de Mayolo - Los Olivos';
const RUTA_VACIA = { idCita: '', direccionOrigen: '', direccionDestino: DESTINO_SEDE, horaProgramada: '' };

const claseRuta = (estado) =>
    estado === 'Completado' ? 'badge-ok' : estado === 'En Camino' ? 'badge-warn' : 'badge-info';

export default function RutasAristocar() {
    const [rutas, setRutas] = useState([]);
    const [citas, setCitas] = useState([]);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    const [modalRuta, setModalRuta] = useState(false);
    const [errorModal, setErrorModal] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [rutaForm, setRutaForm] = useState(RUTA_VACIA);

    const [accionRuta, setAccionRuta] = useState(null); // { ruta, nuevoEstado }
    const [errorModalEstado, setErrorModalEstado] = useState('');
    const [actualizandoEstado, setActualizandoEstado] = useState(false);

    const cargarTodo = async () => {
        try {
            const [resRut, resCit] = await Promise.all([
                axiosClient.get('/logistica/rutas'),
                axiosClient.get('/recepcion/citas'),
            ]);
            setRutas(resRut.data);
            setCitas(resCit.data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    useEffect(() => {
        cargarTodo();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const abrirModalRuta = () => {
        setErrorModal('');
        setRutaForm(RUTA_VACIA);
        setModalRuta(true);
    };

    const programarRuta = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setErrorModal('');
        try {
            await axiosClient.post('/logistica/rutas', {
                ...rutaForm,
                idCita: Number(rutaForm.idCita),
            });
            setModalRuta(false);
            setRutaForm(RUTA_VACIA);
            ok('Hoja de ruta Aristocar Deluxe programada correctamente.');
            cargarTodo();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    const abrirModalEstadoRuta = (ruta, nuevoEstado) => {
        setErrorModalEstado('');
        setAccionRuta({ ruta, nuevoEstado });
    };

    const confirmarEstadoRuta = async () => {
        if (!accionRuta) return;
        const { ruta, nuevoEstado } = accionRuta;

        setActualizandoEstado(true);
        setErrorModalEstado('');
        try {
            await axiosClient.patch(`/logistica/rutas/${ruta.idHojaRuta}/estado`, null, {
                params: { estadoTraslado: nuevoEstado },
            });
            setAccionRuta(null);
            ok(`Ruta #${ruta.idHojaRuta} actualizada: ${nuevoEstado}.`);
            cargarTodo();
        } catch (err) {
            setErrorModalEstado(extractError(err));
        } finally {
            setActualizandoEstado(false);
        }
    };

    const rutasActivas = rutas.filter((r) => r.estadoTraslado !== 'Completado').length;
    const rutasEnCamino = rutas.filter((r) => r.estadoTraslado === 'En Camino').length;
    const rutasCompletadas = rutas.filter((r) => r.estadoTraslado === 'Completado').length;
    const citasDisponibles = citas.filter((c) => c.estado !== 'Cancelada');

    return (
        <div>
            <PageHeader
                titulo="Rutas Aristocar Deluxe"
                descripcion="Coordinación de recojo y retorno puerta a puerta para pacientes de la sede."
            >
                <button type="button" className="btn btn-primary btn-sm" onClick={abrirModalRuta}>
                    <span className="material-symbols-outlined" aria-hidden="true">add_road</span>
                    Programar traslado
                </button>
            </PageHeader>

            <div className="kpi-strip">
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Rutas pendientes o en curso</div>
                        <div className="kpi-value is-primary">{rutasActivas}</div>
                        <div className="kpi-note">{rutasEnCamino} {rutasEnCamino === 1 ? 'unidad en camino' : 'unidades en camino'}</div>
                    </div>
                    <div className="kpi-badge kpi-badge-purple">
                        <span className="material-symbols-outlined" aria-hidden="true">directions_car</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Traslados completados</div>
                        <div className="kpi-value is-ok">{rutasCompletadas}</div>
                        <div className="kpi-note">Entregados sin incidencia</div>
                    </div>
                    <div className="kpi-badge kpi-badge-mint">
                        <span className="material-symbols-outlined" aria-hidden="true">task_alt</span>
                    </div>
                </div>
            </div>

            <Alerta msg={msg} onCerrar={limpiar} />

            <section className="card" aria-labelledby="titulo-rutas">
                <div className="card-header">
                    <h2 className="card-title" id="titulo-rutas">
                        <span className="card-title-dot is-accent" />
                        Hojas de ruta programadas
                    </h2>
                    <span className="card-hint">Control de conductor</span>
                </div>

                <div className="table-wrap">
                    <table>
                        <thead>
                        <tr>
                            <th>Ruta</th>
                            <th>Origen</th>
                            <th>Destino</th>
                            <th>Hora</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                        </thead>
                        <tbody>
                        {rutas.length === 0 ? (
                            <tr className="is-empty">
                                <td colSpan={6}>
                                    No hay hojas de ruta programadas. Haz clic en "Programar traslado" para crear la primera.
                                </td>
                            </tr>
                        ) : (
                            rutas.map((r) => (
                                <tr key={r.idHojaRuta}>
                                    <td className="cell-code">#{r.idHojaRuta}</td>
                                    <td>{r.direccionOrigen}</td>
                                    <td>{r.direccionDestino}</td>
                                    <td className="cell-num">{r.horaProgramada?.replace('T', ' ').slice(0, 16)}</td>
                                    <td>
                                        <span className={`badge ${claseRuta(r.estadoTraslado)}`}>{r.estadoTraslado}</span>
                                    </td>
                                    <td className="cell-actions">
                                        {r.estadoTraslado === 'Completado' ? (
                                            <span className="card-hint">Entregado</span>
                                        ) : (
                                            <div className="btn-group">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    disabled={r.estadoTraslado === 'En Camino'}
                                                    onClick={() => abrirModalEstadoRuta(r, 'En Camino')}
                                                >
                                                    En camino
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-accent btn-sm"
                                                    onClick={() => abrirModalEstadoRuta(r, 'Completado')}
                                                >
                                                    Entregado
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Modal: Programar traslado */}
            {modalRuta && (
                <Modal
                    titulo="Programar traslado"
                    onCerrar={() => !guardando && setModalRuta(false)}
                    error={errorModal}
                >
                    <form onSubmit={programarRuta}>
                        <div className="form-group">
                            <label htmlFor="ruta-cita">Cita asociada</label>
                            <select
                                id="ruta-cita"
                                value={rutaForm.idCita}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setRutaForm({ ...rutaForm, idCita: e.target.value });
                                }}
                                required
                                autoFocus
                            >
                                <option value="">-- Seleccione turno --</option>
                                {citasDisponibles.map((c) => (
                                    <option key={c.idCita} value={c.idCita}>
                                        Turno #{c.idCita} - {c.mascota?.nombre ? `${c.mascota.nombre} · ` : ''}
                                        {c.tipoServicio}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="form-group">
                            <label htmlFor="ruta-origen">Dirección de recojo (origen)</label>
                            <input
                                id="ruta-origen"
                                placeholder="Dirección del domicilio"
                                value={rutaForm.direccionOrigen}
                                onChange={(e) => setRutaForm({ ...rutaForm, direccionOrigen: e.target.value })}
                                required
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="ruta-destino">Dirección de destino</label>
                            <input
                                id="ruta-destino"
                                value={rutaForm.direccionDestino}
                                onChange={(e) => setRutaForm({ ...rutaForm, direccionDestino: e.target.value })}
                                required
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="ruta-hora">Hora programada</label>
                            <input
                                id="ruta-hora"
                                type="datetime-local"
                                value={rutaForm.horaProgramada}
                                onChange={(e) => setRutaForm({ ...rutaForm, horaProgramada: e.target.value })}
                                required
                            />
                        </div>
                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={guardando}
                                onClick={() => setModalRuta(false)}
                            >
                                Cancelar
                            </button>
                            <button type="submit" className="btn btn-primary" disabled={guardando}>
                                <span className="material-symbols-outlined" aria-hidden="true">add_road</span>
                                {guardando ? 'Programando...' : 'Programar ruta'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal: Confirmar cambio de estado de traslado */}
            {accionRuta && (
                <ModalConfirmar
                    titulo={
                        accionRuta.nuevoEstado === 'Completado'
                            ? `Confirmar entrega · Ruta #${accionRuta.ruta.idHojaRuta}`
                            : `Iniciar traslado · Ruta #${accionRuta.ruta.idHojaRuta}`
                    }
                    mensaje={`¿Confirmas actualizar el traslado hacia "${accionRuta.ruta.direccionDestino}" al estado "${accionRuta.nuevoEstado}"?`}
                    textoConfirmar={
                        actualizandoEstado
                            ? 'Actualizando...'
                            : accionRuta.nuevoEstado === 'Completado'
                                ? 'Sí, marcar entregado'
                                : 'Sí, marcar en camino'
                    }
                    error={errorModalEstado}
                    onConfirmar={confirmarEstadoRuta}
                    onCerrar={() => !actualizandoEstado && setAccionRuta(null)}
                />
            )}
        </div>
    );
}