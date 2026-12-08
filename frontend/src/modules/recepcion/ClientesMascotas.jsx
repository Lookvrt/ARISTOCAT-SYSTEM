import { useState, useEffect, useMemo } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';

const CLIENTE_VACIO = { dni: '', nombres: '', apellidos: '', direccion: '', telefono: '', email: '' };
const MASCOTA_VACIA = {
    idCliente: '',
    codigoFicha: '',
    nombre: '',
    especie: 'Canino',
    raza: '',
    sexo: 'M',
    fechaNacimiento: '',
};

const hoyLocal = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function ClientesMascotas({ onAgendarParaMascota }) {
    const [clientes, setClientes] = useState([]);
    const [mascotas, setMascotas] = useState([]);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    const [modalAdmision, setModalAdmision] = useState(false);
    const [tab, setTab] = useState('propietario');
    const [avisoPaso2, setAvisoPaso2] = useState('');
    const [errorModal, setErrorModal] = useState('');
    const [guardando, setGuardando] = useState(false);

    const [busqueda, setBusqueda] = useState('');
    const [clienteForm, setClienteForm] = useState(CLIENTE_VACIO);
    const [mascotaForm, setMascotaForm] = useState(MASCOTA_VACIA);

    const cargarDatos = async () => {
        try {
            const [resCli, resMas] = await Promise.all([
                axiosClient.get('/recepcion/clientes'),
                axiosClient.get('/recepcion/mascotas'),
            ]);
            setClientes(resCli.data);
            setMascotas(resMas.data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const abrirModalAdmision = (pestanaInicial = 'propietario') => {
        setErrorModal('');
        setAvisoPaso2('');
        setTab(pestanaInicial);
        setModalAdmision(true);
    };

    const registrarCliente = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setErrorModal('');
        try {
            const { data } = await axiosClient.post('/recepcion/clientes', clienteForm);
            setClienteForm(CLIENTE_VACIO);
            ok('Propietario registrado correctamente. Completa ahora los datos de su mascota.');
            if (data?.idCliente) {
                setMascotaForm((f) => ({ ...f, idCliente: String(data.idCliente) }));
            }
            setAvisoPaso2('Propietario guardado. Ahora registra los datos de su mascota.');
            setTab('mascota');
            cargarDatos();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    const registrarMascota = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setErrorModal('');
        try {
            await axiosClient.post('/recepcion/mascotas', {
                ...mascotaForm,
                idCliente: Number(mascotaForm.idCliente),
                fechaNacimiento: mascotaForm.fechaNacimiento || null,
            });
            setMascotaForm(MASCOTA_VACIA);
            setAvisoPaso2('');
            setModalAdmision(false);
            ok('Paciente registrado y expediente clínico aperturado.');
            cargarDatos();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    const propietarioDe = (m) => m?.cliente || clientes.find((c) => c.idCliente === m?.idCliente);

    const mascotasFiltradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        if (!q) return mascotas;
        return mascotas.filter((m) => {
            const p = propietarioDe(m);
            const texto = [m.codigoFicha, m.nombre, m.especie, m.raza, p?.dni, p?.nombres, p?.apellidos]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return texto.includes(q);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mascotas, clientes, busqueda]);

    const hoy = hoyLocal();

    return (
        <div>
            <PageHeader
                titulo="Clientes y mascotas"
                descripcion="Padrón de propietarios y apertura de fichas clínicas de pacientes."
            >
                <button type="button" className="btn btn-accent btn-sm" onClick={() => abrirModalAdmision('propietario')}>
                    <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
                    Registrar admisión
                </button>
            </PageHeader>

            <div className="kpi-strip">
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Propietarios registrados</div>
                        <div className="kpi-value">{clientes.length}</div>
                        <div className="kpi-note">Padrón de la sede</div>
                    </div>
                    <div className="kpi-badge kpi-badge-purple">
                        <span className="material-symbols-outlined" aria-hidden="true">group</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Pacientes con ficha</div>
                        <div className="kpi-value is-ok">{mascotas.length}</div>
                        <div className="kpi-note">Expedientes clínicos activos</div>
                    </div>
                    <div className="kpi-badge kpi-badge-mint">
                        <span className="material-symbols-outlined" aria-hidden="true">pets</span>
                    </div>
                </div>
            </div>

            <Alerta msg={msg} onCerrar={limpiar} />

            <section className="card" aria-labelledby="titulo-padron">
                <div className="card-header">
                    <h2 className="card-title" id="titulo-padron">
                        <span className="card-title-dot" />
                        Directorio de pacientes y propietarios
                    </h2>
                    <span className="card-hint">{mascotasFiltradas.length} registros</span>
                </div>

                <div className="toolbar">
                    <div className="input-icon">
                        <span className="material-symbols-outlined" aria-hidden="true">search</span>
                        <input
                            type="search"
                            aria-label="Buscar paciente o propietario"
                            placeholder="Buscar por ficha, mascota, especie, DNI o propietario..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-wrap">
                    <table>
                        <thead>
                        <tr>
                            <th>Ficha</th>
                            <th>Paciente</th>
                            <th>Propietario</th>
                            <th>Contacto</th>
                            <th>Acción</th>
                        </tr>
                        </thead>
                        <tbody>
                        {mascotasFiltradas.length === 0 ? (
                            <tr className="is-empty">
                                <td colSpan={5}>
                                    {mascotas.length === 0
                                        ? 'Aún no hay pacientes registrados. Haz clic en "Registrar admisión" para comenzar.'
                                        : 'Ningún paciente coincide con la búsqueda.'}
                                </td>
                            </tr>
                        ) : (
                            mascotasFiltradas.map((m) => {
                                const p = propietarioDe(m);
                                return (
                                    <tr key={m.idMascota}>
                                        <td className="cell-code">{m.codigoFicha}</td>
                                        <td>
                                            <span className="cell-main">{m.nombre}</span>
                                            <span className="cell-sub">
                                                {m.especie}
                                                {m.raza ? ` · ${m.raza}` : ''} · {m.sexo === 'H' ? 'Hembra' : 'Macho'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="cell-main">{p ? `${p.nombres} ${p.apellidos}` : '—'}</span>
                                            <span className="cell-sub">{p?.dni ? `DNI ${p.dni}` : ''}</span>
                                        </td>
                                        <td>
                                            <span className="cell-num">{p?.telefono || '—'}</span>
                                            {p?.direccion && <span className="cell-sub">{p.direccion}</span>}
                                        </td>
                                        <td className="cell-actions">
                                            {onAgendarParaMascota && (
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    onClick={() => onAgendarParaMascota(m.idMascota)}
                                                >
                                                    <span className="material-symbols-outlined" aria-hidden="true">event_available</span>
                                                    Agendar cita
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

            {/* Modal: Registro de admisión */}
            {modalAdmision && (
                <Modal
                    titulo="Registro de admisión"
                    onCerrar={() => !guardando && setModalAdmision(false)}
                    error={errorModal}
                    ancho
                >
                    <div className="seg-tabs" role="tablist" aria-label="Formularios de registro">
                        {[
                            ['propietario', '1. Propietario'],
                            ['mascota', '2. Mascota'],
                        ].map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                id={`tab-${id}`}
                                aria-selected={tab === id}
                                aria-controls={`panel-${id}`}
                                className="seg-tab"
                                onClick={() => {
                                    setErrorModal('');
                                    setAvisoPaso2('');
                                    setTab(id);
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {tab === 'propietario' && (
                        <form id="panel-propietario" role="tabpanel" aria-labelledby="tab-propietario" onSubmit={registrarCliente}>
                            <div className="grid-form-2">
                                <div className="form-group">
                                    <label htmlFor="cli-dni">DNI (8 dígitos)</label>
                                    <input
                                        id="cli-dni"
                                        className="is-mono"
                                        inputMode="numeric"
                                        maxLength={8}
                                        pattern="[0-9]{8}"
                                        title="Ingresa los 8 dígitos del DNI"
                                        placeholder="Ej: 71234567"
                                        value={clienteForm.dni}
                                        onChange={(e) => setClienteForm({ ...clienteForm, dni: e.target.value.replace(/\D/g, '') })}
                                        required
                                        autoFocus
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="cli-tel">Teléfono</label>
                                    <input
                                        id="cli-tel"
                                        type="tel"
                                        placeholder="Ej: 987654321"
                                        value={clienteForm.telefono}
                                        onChange={(e) => setClienteForm({ ...clienteForm, telefono: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid-form-2">
                                <div className="form-group">
                                    <label htmlFor="cli-nombres">Nombres</label>
                                    <input
                                        id="cli-nombres"
                                        value={clienteForm.nombres}
                                        onChange={(e) => setClienteForm({ ...clienteForm, nombres: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="cli-apellidos">Apellidos</label>
                                    <input
                                        id="cli-apellidos"
                                        value={clienteForm.apellidos}
                                        onChange={(e) => setClienteForm({ ...clienteForm, apellidos: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="form-group">
                                <label htmlFor="cli-dir">Dirección (Los Olivos / Lima Norte)</label>
                                <input
                                    id="cli-dir"
                                    placeholder="Ej: Jr. Las Palmeras 420"
                                    value={clienteForm.direccion}
                                    onChange={(e) => setClienteForm({ ...clienteForm, direccion: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="cli-email">Correo electrónico</label>
                                <input
                                    id="cli-email"
                                    type="email"
                                    placeholder="propietario@correo.com"
                                    value={clienteForm.email}
                                    onChange={(e) => setClienteForm({ ...clienteForm, email: e.target.value })}
                                />
                            </div>
                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-outline"
                                    disabled={guardando}
                                    onClick={() => setModalAdmision(false)}
                                >
                                    Cancelar
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={guardando}>
                                    <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
                                    {guardando ? 'Guardando...' : 'Guardar propietario'}
                                </button>
                            </div>
                        </form>
                    )}

                    {tab === 'mascota' && (
                        <form id="panel-mascota" role="tabpanel" aria-labelledby="tab-mascota" onSubmit={registrarMascota}>
                            {avisoPaso2 && (
                                <div className="hint hint-ok" role="status">
                                    <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
                                    {avisoPaso2}
                                </div>
                            )}

                            <div className="form-group">
                                <label htmlFor="mas-prop">Propietario</label>
                                <select
                                    id="mas-prop"
                                    value={mascotaForm.idCliente}
                                    onChange={(e) => setMascotaForm({ ...mascotaForm, idCliente: e.target.value })}
                                    required
                                >
                                    <option value="">-- Seleccione propietario --</option>
                                    {clientes.map((c) => (
                                        <option key={c.idCliente} value={c.idCliente}>
                                            {c.dni} - {c.nombres} {c.apellidos}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid-form-2">
                                <div className="form-group">
                                    <label htmlFor="mas-ficha">Código de ficha</label>
                                    <input
                                        id="mas-ficha"
                                        className="is-mono"
                                        placeholder="Ej: PAC-025"
                                        value={mascotaForm.codigoFicha}
                                        onChange={(e) => setMascotaForm({ ...mascotaForm, codigoFicha: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="mas-nombre">Nombre de la mascota</label>
                                    <input
                                        id="mas-nombre"
                                        value={mascotaForm.nombre}
                                        onChange={(e) => setMascotaForm({ ...mascotaForm, nombre: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid-form-2">
                                <div className="form-group">
                                    <label htmlFor="mas-especie">Especie</label>
                                    <select
                                        id="mas-especie"
                                        value={mascotaForm.especie}
                                        onChange={(e) => setMascotaForm({ ...mascotaForm, especie: e.target.value })}
                                    >
                                        <option value="Canino">Canino</option>
                                        <option value="Felino">Felino</option>
                                        <option value="Otro">Otro</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="mas-raza">Raza</label>
                                    <input
                                        id="mas-raza"
                                        placeholder="Ej: Mestizo"
                                        value={mascotaForm.raza}
                                        onChange={(e) => setMascotaForm({ ...mascotaForm, raza: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid-form-2">
                                <div className="form-group">
                                    <label htmlFor="mas-sexo">Sexo</label>
                                    <select
                                        id="mas-sexo"
                                        value={mascotaForm.sexo}
                                        onChange={(e) => setMascotaForm({ ...mascotaForm, sexo: e.target.value })}
                                    >
                                        <option value="M">Macho</option>
                                        <option value="H">Hembra</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="mas-nac">Fecha de nacimiento</label>
                                    <input
                                        id="mas-nac"
                                        type="date"
                                        max={hoy}
                                        value={mascotaForm.fechaNacimiento}
                                        onChange={(e) => setMascotaForm({ ...mascotaForm, fechaNacimiento: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-outline"
                                    disabled={guardando}
                                    onClick={() => setModalAdmision(false)}
                                >
                                    Cancelar
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={guardando}>
                                    <span className="material-symbols-outlined" aria-hidden="true">pets</span>
                                    {guardando ? 'Registrando...' : 'Registrar mascota'}
                                </button>
                            </div>
                        </form>
                    )}
                </Modal>
            )}
        </div>
    );
}