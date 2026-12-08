import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import { ModalConfirmar } from '../../components/Modal';
import PageHeader from '../../components/PageHeader';

const claseOrden = (estado) =>
    estado === 'Atendida'
        ? 'badge-ok'
        : estado === 'Confirmada' || estado === 'En Proceso'
            ? 'badge-info'
            : 'badge-warn';

export default function Estetica() {
    const [ordenesEstetica, setOrdenesEstetica] = useState([]);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    const [accionPendiente, setAccionPendiente] = useState(null); // { orden, nuevoEstado }
    const [errorModal, setErrorModal] = useState('');
    const [guardando, setGuardando] = useState(false);

    const cargarOrdenes = async () => {
        try {
            const { data } = await axiosClient.get('/logistica/estetica');
            setOrdenesEstetica(data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    useEffect(() => {
        cargarOrdenes();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const abrirModalEstado = (orden, nuevoEstado) => {
        setErrorModal('');
        setAccionPendiente({ orden, nuevoEstado });
    };

    const confirmarCambioEstado = async () => {
        if (!accionPendiente) return;
        const { orden, nuevoEstado } = accionPendiente;

        setGuardando(true);
        setErrorModal('');
        try {
            await axiosClient.patch(`/logistica/estetica/${orden.idCita}/estado`, null, {
                params: { estado: nuevoEstado },
            });
            setAccionPendiente(null);
            ok(`Orden #${orden.idCita} actualizada: ${nuevoEstado}.`);
            cargarOrdenes();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    const contarOrdenes = (estado) => ordenesEstetica.filter((o) => o.estado === estado).length;

    return (
        <div>
            <PageHeader
                titulo="Estética y spa animal"
                descripcion="Seguimiento de órdenes de baño, peluquería y arreglo estético."
            >
                <span className="badge badge-info">
                    <span className="material-symbols-outlined" aria-hidden="true">content_cut</span>
                    Grooming
                </span>
            </PageHeader>

            <div className="kpi-strip">
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Órdenes totales</div>
                        <div className="kpi-value">{ordenesEstetica.length}</div>
                        <div className="kpi-note">
                            {contarOrdenes('Confirmada')} en sede · {contarOrdenes('Programada')} por llegar
                        </div>
                    </div>
                    <div className="kpi-badge kpi-badge-purple">
                        <span className="material-symbols-outlined" aria-hidden="true">content_cut</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">En baño / corte</div>
                        <div className="kpi-value is-primary">{contarOrdenes('En Proceso')}</div>
                        <div className="kpi-note">En atención actual</div>
                    </div>
                    <div className="kpi-badge kpi-badge-purple">
                        <span className="material-symbols-outlined" aria-hidden="true">bathtub</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Finalizadas</div>
                        <div className="kpi-value is-ok">{contarOrdenes('Atendida')}</div>
                        <div className="kpi-note">Listas para entrega</div>
                    </div>
                    <div className="kpi-badge kpi-badge-mint">
                        <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
                    </div>
                </div>
            </div>

            <Alerta msg={msg} onCerrar={limpiar} />

            <section className="card" aria-labelledby="titulo-ordenes">
                <div className="card-header">
                    <h2 className="card-title" id="titulo-ordenes">
                        <span className="card-title-dot" />
                        Órdenes de baño, peluquería y spa
                    </h2>
                    <span className="card-hint">Confirmación previa al cambio</span>
                </div>

                <div className="table-wrap">
                    <table>
                        <thead>
                        <tr>
                            <th>Turno</th>
                            <th>Paciente</th>
                            <th>Fecha y hora</th>
                            <th>Estado</th>
                            <th>Actualizar estado</th>
                        </tr>
                        </thead>
                        <tbody>
                        {ordenesEstetica.length === 0 ? (
                            <tr className="is-empty">
                                <td colSpan={5}>No hay órdenes de estética pendientes.</td>
                            </tr>
                        ) : (
                            ordenesEstetica.map((o) => (
                                <tr key={o.idCita}>
                                    <td className="cell-code">#{o.idCita}</td>
                                    <td>
                                        <span className="cell-main">{o.mascota?.nombre || `Mascota #${o.idMascota}`}</span>
                                        {o.mascota?.especie && (
                                            <span className="cell-sub">
                                                {o.mascota.especie}
                                                {o.mascota.raza ? ` (${o.mascota.raza})` : ''}
                                            </span>
                                        )}
                                    </td>
                                    <td className="cell-num">{o.fechaHora?.replace('T', ' ').slice(0, 16)}</td>
                                    <td>
                                        <span className={`badge ${claseOrden(o.estado)}`}>{o.estado}</span>
                                    </td>
                                    <td>
                                        {o.estado === 'Programada' ? (
                                            <span className="card-hint">En espera del cliente</span>
                                        ) : o.estado === 'Atendida' ? (
                                            <span className="card-hint">Listo para entrega</span>
                                        ) : (
                                            <div className="btn-group">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    disabled={o.estado === 'En Proceso'}
                                                    onClick={() => abrirModalEstado(o, 'En Proceso')}
                                                >
                                                    En baño / corte
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-accent btn-sm"
                                                    onClick={() => abrirModalEstado(o, 'Atendida')}
                                                >
                                                    Finalizar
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

            {/* Modal: Confirmar cambio de estado en Estética */}
            {accionPendiente && (
                <ModalConfirmar
                    titulo={
                        accionPendiente.nuevoEstado === 'Atendida'
                            ? `Finalizar orden #${accionPendiente.orden.idCita}`
                            : `Iniciar atención · Orden #${accionPendiente.orden.idCita}`
                    }
                    mensaje={`¿Confirmas cambiar el estado de la orden de ${
                        accionPendiente.orden.mascota?.nombre || `Mascota #${accionPendiente.orden.idMascota}`
                    } a "${accionPendiente.nuevoEstado}"?`}
                    textoConfirmar={
                        guardando
                            ? 'Actualizando...'
                            : accionPendiente.nuevoEstado === 'Atendida'
                                ? 'Sí, finalizar orden'
                                : 'Sí, pasar a baño / corte'
                    }
                    error={errorModal}
                    onConfirmar={confirmarCambioEstado}
                    onCerrar={() => !guardando && setAccionPendiente(null)}
                />
            )}
        </div>
    );
}