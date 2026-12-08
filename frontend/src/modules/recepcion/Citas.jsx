import { useState, useEffect, useMemo } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import Modal, { ModalConfirmar } from '../../components/Modal';
import PageHeader from '../../components/PageHeader';

const FILTROS = ['Todas', 'Programada', 'Confirmada', 'En Atención', 'Atendida', 'Cancelada'];
const CITA_VACIA = { idMascota: '', fechaHora: '', tipoServicio: 'Consulta Médica' };

const claseEstado = (estado) =>
    estado === 'Atendida'
        ? 'badge-ok'
        : estado === 'Cancelada'
            ? 'badge-danger'
            : estado === 'Confirmada' || estado === 'En Atención'
                ? 'badge-info'
                : 'badge-warn';

const hoyLocal = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const formatearFechaHora = (fechaHora) => {
    if (!fechaHora) return '—';
    const [fecha, hora] = fechaHora.split('T');
    const [anio, mes, dia] = fecha.split('-');
    return `${dia}/${mes}/${anio} · ${hora?.slice(0, 5) || ''}`;
};

export default function Citas({ mascotaInicial = '', onLimpiarMascotaInicial, onIrAClientes, onIrAComprobante }) {
    const [clientes, setClientes] = useState([]);
    const [mascotas, setMascotas] = useState([]);
    const [citas, setCitas] = useState([]);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    const [filtro, setFiltro] = useState('Todas');
    const [busqueda, setBusqueda] = useState('');
    const [citaForm, setCitaForm] = useState(CITA_VACIA);

    // Estados de modales
    const [modalNueva, setModalNueva] = useState(false);
    const [modalReprog, setModalReprog] = useState(null); // { cita, fechaHora }
    const [modalConfirmar, setModalConfirmar] = useState(null); // cita
    const [modalCancelar, setModalCancelar] = useState(null); // cita
    const [errorModal, setErrorModal] = useState('');
    const [guardandoModal, setGuardandoModal] = useState(false);

    const cargarDatos = async () => {
        try {
            const [resCli, resMas, resCit] = await Promise.all([
                axiosClient.get('/recepcion/clientes'),
                axiosClient.get('/recepcion/mascotas'),
                axiosClient.get('/recepcion/citas'),
            ]);
            setClientes(resCli.data);
            setMascotas(resMas.data);
            setCitas(resCit.data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!mascotaInicial) return;
        setErrorModal('');
        setCitaForm({ ...CITA_VACIA, idMascota: mascotaInicial });
        setModalNueva(true);
        onLimpiarMascotaInicial?.();
    }, [mascotaInicial, onLimpiarMascotaInicial]);

    const mascotaDeCita = (c) => c.mascota || mascotas.find((m) => m.idMascota === c.idMascota);
    const propietarioDe = (m) => m?.cliente || clientes.find((x) => x.idCliente === m?.idCliente);

    const slotOcupado = (fechaHora, idIgnorar = null) =>
        Boolean(fechaHora) &&
        citas.some(
            (c) =>
                c.idCita !== idIgnorar &&
                c.estado !== 'Cancelada' &&
                c.fechaHora?.slice(0, 16) === fechaHora.slice(0, 16)
        );

    const horarioOcupado = slotOcupado(citaForm.fechaHora);

    const abrirModalNueva = () => {
        setErrorModal('');
        setCitaForm(CITA_VACIA);
        setModalNueva(true);
    };

    const agendarCita = async (e) => {
        e.preventDefault();
        if (horarioOcupado) return;

        setGuardandoModal(true);
        setErrorModal('');
        try {
            await axiosClient.post('/recepcion/citas', {
                ...citaForm,
                idMascota: Number(citaForm.idMascota),
            });
            setCitaForm(CITA_VACIA);
            setModalNueva(false);
            ok('Cita agendada correctamente.');
            cargarDatos();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardandoModal(false);
        }
    };

    const abrirModalConfirmar = (cita) => {
        setErrorModal('');
        setModalConfirmar(cita);
    };

    const ejecutarConfirmacion = async () => {
        if (!modalConfirmar) return;
        setGuardandoModal(true);
        setErrorModal('');
        try {
            await axiosClient.patch(`/recepcion/citas/${modalConfirmar.idCita}/estado`, null, {
                params: { estado: 'Confirmada' },
            });
            const id = modalConfirmar.idCita;
            setModalConfirmar(null);
            ok(`Turno #${id} confirmado.`);
            cargarDatos();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardandoModal(false);
        }
    };

    const abrirModalReprogramar = (cita) => {
        setErrorModal('');
        setModalReprog({ cita, fechaHora: cita.fechaHora?.slice(0, 16) || '' });
    };

    const guardarReprogramacion = async (e) => {
        e.preventDefault();
        if (!modalReprog) return;
        const { cita, fechaHora } = modalReprog;

        if (!fechaHora) {
            setErrorModal('Selecciona la nueva fecha y hora del turno.');
            return;
        }
        if (slotOcupado(fechaHora, cita.idCita)) {
            setErrorModal('El horario elegido ya está ocupado por otra cita vigente.');
            return;
        }

        setGuardandoModal(true);
        setErrorModal('');
        try {
            await axiosClient.patch(`/recepcion/citas/${cita.idCita}/reprogramar`, { fechaHora });
            setModalReprog(null);
            ok(`Turno #${cita.idCita} reprogramado. Queda como programado hasta confirmarlo.`);
            cargarDatos();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardandoModal(false);
        }
    };

    const abrirModalCancelar = (cita) => {
        setErrorModal('');
        setModalCancelar(cita);
    };

    const ejecutarCancelacion = async () => {
        if (!modalCancelar) return;
        setGuardandoModal(true);
        setErrorModal('');
        try {
            await axiosClient.patch(`/recepcion/citas/${modalCancelar.idCita}/estado`, null, {
                params: { estado: 'Cancelada' },
            });
            const id = modalCancelar.idCita;
            setModalCancelar(null);
            ok(`Turno #${id} cancelado correctamente.`);
            cargarDatos();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardandoModal(false);
        }
    };

    const hoy = hoyLocal();
    const citasProgramadas = citas.filter((c) => ['Programada', 'Confirmada', 'En Atención'].includes(c.estado)).length;
    const citasHoy = citas.filter((c) => c.fechaHora?.startsWith(hoy) && c.estado !== 'Cancelada').length;
    const citasAtendidas = citas.filter((c) => c.estado === 'Atendida').length;

    const citasFiltradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return citas.filter((c) => {
            if (filtro !== 'Todas' && c.estado !== filtro) return false;
            if (!q) return true;
            const m = mascotaDeCita(c);
            const p = propietarioDe(m);
            const texto = [m?.nombre, m?.codigoFicha, p?.dni, p?.nombres, p?.apellidos, c.tipoServicio]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return texto.includes(q);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [citas, mascotas, clientes, filtro, busqueda]);

    const contar = (f) => (f === 'Todas' ? citas.length : citas.filter((c) => c.estado === f).length);
    const reprogOcupado = modalReprog ? slotOcupado(modalReprog.fechaHora, modalReprog.cita.idCita) : false;

    return (
        <div>
            <PageHeader
                titulo="Agenda de citas"
                descripcion="Programación de turnos médicos, vacunación y servicios de estética de la sede."
            >
                {onIrAClientes && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={onIrAClientes}>
                        <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
                        Registrar cliente / mascota
                    </button>
                )}
                <button type="button" className="btn btn-accent btn-sm" onClick={abrirModalNueva}>
                    <span className="material-symbols-outlined" aria-hidden="true">event_available</span>
                    Nueva cita
                </button>
            </PageHeader>

            <div className="kpi-strip">
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Citas activas</div>
                        <div className="kpi-value is-primary">{citasProgramadas}</div>
                        <div className="kpi-note">Programadas y confirmadas</div>
                    </div>
                    <div className="kpi-badge kpi-badge-purple">
                        <span className="material-symbols-outlined" aria-hidden="true">event_available</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Turnos de hoy</div>
                        <div className="kpi-value">{citasHoy}</div>
                        <div className="kpi-note">Agenda del día</div>
                    </div>
                    <div className="kpi-badge kpi-badge-mint">
                        <span className="material-symbols-outlined" aria-hidden="true">today</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Atenciones completadas</div>
                        <div className="kpi-value is-ok">{citasAtendidas}</div>
                        <div className="kpi-note">Listas para facturación</div>
                    </div>
                    <div className="kpi-badge kpi-badge-mint">
                        <span className="material-symbols-outlined" aria-hidden="true">task_alt</span>
                    </div>
                </div>
            </div>

            <Alerta msg={msg} onCerrar={limpiar} />

            <section className="card" aria-labelledby="titulo-agenda">
                <div className="card-header">
                    <h2 className="card-title" id="titulo-agenda">
                        <span className="card-title-dot" />
                        Turnos registrados
                    </h2>
                    <div className="pill-filters" role="group" aria-label="Filtrar por estado">
                        {FILTROS.map((f) => (
                            <button
                                key={f}
                                type="button"
                                className={`pill ${filtro === f ? 'active' : ''}`}
                                aria-pressed={filtro === f}
                                onClick={() => setFiltro(f)}
                            >
                                {f} ({contar(f)})
                            </button>
                        ))}
                    </div>
                </div>

                <div className="toolbar">
                    <div className="input-icon">
                        <span className="material-symbols-outlined" aria-hidden="true">search</span>
                        <input
                            type="search"
                            aria-label="Buscar en la agenda"
                            placeholder="Buscar por DNI, código de ficha, mascota o propietario..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-wrap">
                    <table>
                        <thead>
                        <tr>
                            <th>Turno</th>
                            <th>Paciente</th>
                            <th>Fecha y hora</th>
                            <th>Servicio</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                        </thead>
                        <tbody>
                        {citasFiltradas.length === 0 ? (
                            <tr className="is-empty">
                                <td colSpan={6}>
                                    {citas.length === 0
                                        ? 'Aún no hay citas registradas. Haz clic en "Nueva cita" para programar la primera.'
                                        : 'Ninguna cita coincide con la búsqueda o el filtro aplicado.'}
                                </td>
                            </tr>
                        ) : (
                            citasFiltradas.map((c) => {
                                const m = mascotaDeCita(c);
                                const p = propietarioDe(m);
                                return (
                                    <tr key={c.idCita}>
                                        <td className="cell-code">#{c.idCita}</td>
                                        <td>
                                            <span className="cell-main">
                                                {m?.nombre || `Mascota #${c.idMascota}`}
                                                {m?.especie ? ` · ${m.especie}` : ''}
                                            </span>
                                            <span className="cell-sub">
                                                {p ? `${p.nombres} ${p.apellidos}` : '—'}
                                                {m?.codigoFicha ? ` · ${m.codigoFicha}` : ''}
                                            </span>
                                        </td>
                                        <td className="cell-num">{c.fechaHora?.replace('T', ' ').slice(0, 16)}</td>
                                        <td>{c.tipoServicio}</td>
                                        <td>
                                            <span className={`badge ${claseEstado(c.estado)}`}>{c.estado}</span>
                                        </td>
                                        <td className="cell-actions">
                                            {(c.estado === 'Programada' || c.estado === 'Confirmada') && (
                                                <div className="btn-group">
                                                    {c.estado === 'Programada' && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-accent btn-sm"
                                                            onClick={() => abrirModalConfirmar(c)}
                                                        >
                                                            Confirmar
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="btn btn-outline btn-sm"
                                                        onClick={() => abrirModalReprogramar(c)}
                                                    >
                                                        Reprogramar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-danger-outline btn-sm"
                                                        onClick={() => abrirModalCancelar(c)}
                                                    >
                                                        Cancelar
                                                    </button>
                                                </div>
                                            )}
                                            {c.estado === 'Atendida' && onIrAComprobante && (
                                                <button type="button" className="btn btn-outline btn-sm" onClick={onIrAComprobante}>
                                                    <span className="material-symbols-outlined" aria-hidden="true">receipt_long</span>
                                                    Cobrar
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Modal: Nueva cita */}
            {modalNueva && (
                <Modal
                    titulo="Nueva cita"
                    onCerrar={() => !guardandoModal && setModalNueva(false)}
                    error={errorModal}
                >
                    <form onSubmit={agendarCita}>
                        <div className="form-group">
                            <label htmlFor="cita-paciente">Paciente</label>
                            <select
                                id="cita-paciente"
                                value={citaForm.idMascota}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setCitaForm({ ...citaForm, idMascota: e.target.value });
                                }}
                                required
                                autoFocus
                            >
                                <option value="">-- Seleccione paciente --</option>
                                {mascotas.map((m) => (
                                    <option key={m.idMascota} value={m.idMascota}>
                                        [{m.codigoFicha}] {m.nombre} ({m.especie})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label htmlFor="cita-fecha">Fecha y hora</label>
                            <input
                                id="cita-fecha"
                                type="datetime-local"
                                value={citaForm.fechaHora}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setCitaForm({ ...citaForm, fechaHora: e.target.value });
                                }}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="cita-servicio">Tipo de servicio</label>
                            <select
                                id="cita-servicio"
                                value={citaForm.tipoServicio}
                                onChange={(e) => setCitaForm({ ...citaForm, tipoServicio: e.target.value })}
                            >
                                <option value="Consulta Médica">Consulta Médica</option>
                                <option value="Vacunación">Vacunación</option>
                                <option value="Estética">Estética / Baño</option>
                            </select>
                        </div>

                        {citaForm.fechaHora && (
                            <div className={`hint ${horarioOcupado ? 'hint-danger' : 'hint-ok'}`} role="status">
                                <span className="material-symbols-outlined" aria-hidden="true">
                                    {horarioOcupado ? 'event_busy' : 'event_available'}
                                </span>
                                {horarioOcupado
                                    ? 'Ya existe una cita en esa fecha y hora. Prueba con otro horario.'
                                    : 'Horario disponible.'}
                            </div>
                        )}

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={guardandoModal}
                                onClick={() => setModalNueva(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-accent"
                                disabled={guardandoModal || horarioOcupado}
                            >
                                <span className="material-symbols-outlined" aria-hidden="true">event_available</span>
                                {guardandoModal ? 'Agendando...' : 'Agendar cita'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal: Confirmar asistencia */}
            {modalConfirmar && (
                <ModalConfirmar
                    titulo={`Confirmar turno #${modalConfirmar.idCita}`}
                    mensaje={
                        <>
                            ¿Confirmar la asistencia de{' '}
                            <strong>
                                {mascotaDeCita(modalConfirmar)?.nombre || `Mascota #${modalConfirmar.idMascota}`}
                            </strong>{' '}
                            ({modalConfirmar.tipoServicio}) para el{' '}
                            <strong style={{ whiteSpace: 'nowrap' }}>
                                {formatearFechaHora(modalConfirmar.fechaHora)}
                            </strong>
                            ?
                        </>
                    }
                    textoConfirmar={guardandoModal ? 'Confirmando...' : 'Sí, confirmar cita'}
                    error={errorModal}
                    onConfirmar={ejecutarConfirmacion}
                    onCerrar={() => !guardandoModal && setModalConfirmar(null)}
                />
            )}

            {/* Modal: Reprogramar cita */}
            {modalReprog && (
                <Modal
                    titulo={`Reprogramar turno #${modalReprog.cita.idCita}`}
                    onCerrar={() => setModalReprog(null)}
                    error={errorModal}
                >
                    <form onSubmit={guardarReprogramacion}>
                        <p className="card-hint" style={{ marginBottom: '0.9rem' }}>
                            Paciente:{' '}
                            <strong>
                                {mascotaDeCita(modalReprog.cita)?.nombre || `Mascota #${modalReprog.cita.idMascota}`}
                            </strong>{' '}
                            · Horario actual:{' '}
                            <span className="mono">{modalReprog.cita.fechaHora?.replace('T', ' ').slice(0, 16)}</span>
                        </p>

                        <div className="form-group">
                            <label htmlFor="modal-reprog-fecha">Nueva fecha y hora</label>
                            <input
                                id="modal-reprog-fecha"
                                type="datetime-local"
                                value={modalReprog.fechaHora}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setModalReprog({ ...modalReprog, fechaHora: e.target.value });
                                }}
                                required
                                autoFocus
                            />
                        </div>

                        {modalReprog.fechaHora && (
                            <div className={`hint ${reprogOcupado ? 'hint-danger' : 'hint-ok'}`} role="status">
                                <span className="material-symbols-outlined" aria-hidden="true">
                                    {reprogOcupado ? 'event_busy' : 'event_available'}
                                </span>
                                {reprogOcupado
                                    ? 'Horario ocupado por otra cita. Selecciona una hora distinta.'
                                    : 'Horario disponible para reprogramar.'}
                            </div>
                        )}

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={guardandoModal}
                                onClick={() => setModalReprog(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-accent"
                                disabled={guardandoModal || !modalReprog.fechaHora || reprogOcupado}
                            >
                                {guardandoModal ? 'Guardando...' : 'Guardar nuevo horario'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal: Confirmar cancelación */}
            {modalCancelar && (
                <ModalConfirmar
                    titulo={`Cancelar turno #${modalCancelar.idCita}`}
                    mensaje={
                        <>
                            ¿Seguro que deseas cancelar la cita de{' '}
                            <strong>
                                {mascotaDeCita(modalCancelar)?.nombre || `Mascota #${modalCancelar.idMascota}`}
                            </strong>{' '}
                            ({modalCancelar.tipoServicio}) programada para el{' '}
                            <strong style={{ whiteSpace: 'nowrap' }}>
                                {formatearFechaHora(modalCancelar.fechaHora)}
                            </strong>
                            ?
                        </>
                    }
                    textoConfirmar={guardandoModal ? 'Cancelando...' : 'Sí, cancelar cita'}
                    peligro
                    error={errorModal}
                    onConfirmar={ejecutarCancelacion}
                    onCerrar={() => !guardandoModal && setModalCancelar(null)}
                />
            )}
        </div>
    );
}