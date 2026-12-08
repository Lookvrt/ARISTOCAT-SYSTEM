import { useState, useEffect, useMemo } from 'react';
import axiosClient, { extractError } from '../api/axiosClient';

const FILTROS = ['Todas', 'Programada', 'Confirmada', 'Atendida', 'Cancelada'];
const CLIENTE_VACIO = { dni: '', nombres: '', apellidos: '', direccion: '', telefono: '', email: '' };
const MASCOTA_VACIA = { idCliente: '', codigoFicha: '', nombre: '', especie: 'Canino', raza: '', sexo: 'M', fechaNacimiento: '' };
const CITA_VACIA = { idMascota: '', fechaHora: '', tipoServicio: 'Consulta Médica' };

const claseEstado = (estado) =>
    estado === 'Atendida'
        ? 'badge-ok'
        : estado === 'Cancelada'
            ? 'badge-danger'
            : estado === 'Confirmada'
                ? 'badge-info'
                : 'badge-warn';

const hoyLocal = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function RecepcionCitas({ onIrAComprobante }) {
  const [clientes, setClientes] = useState([]);
  const [mascotas, setMascotas] = useState([]);
  const [citas, setCitas] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [tab, setTab] = useState('cita');
  const [filtro, setFiltro] = useState('Todas');
  const [busqueda, setBusqueda] = useState('');
  const [reprog, setReprog] = useState({ id: null, fechaHora: '' });

  const [clienteForm, setClienteForm] = useState(CLIENTE_VACIO);
  const [mascotaForm, setMascotaForm] = useState(MASCOTA_VACIA);
  const [citaForm, setCitaForm] = useState(CITA_VACIA);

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
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Los mensajes de éxito se cierran solos; los errores permanecen hasta que se cierren.
  useEffect(() => {
    if (msg.type !== 'success') return undefined;
    const t = setTimeout(() => setMsg({ type: '', text: '' }), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  const mascotaDeCita = (c) => c.mascota || mascotas.find((m) => m.idMascota === c.idMascota);
  const propietarioDe = (m) => m?.cliente || clientes.find((x) => x.idCliente === m?.idCliente);

  /* ---------- Acciones ---------- */
  const registrarCliente = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/recepcion/clientes', clienteForm);
      setClienteForm(CLIENTE_VACIO);
      setMsg({ type: 'success', text: 'Propietario registrado correctamente. Ya puedes registrar a su mascota.' });
      setTab('mascota');
      cargarDatos();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const registrarMascota = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/recepcion/mascotas', {
        ...mascotaForm,
        idCliente: Number(mascotaForm.idCliente),
        fechaNacimiento: mascotaForm.fechaNacimiento || null,
      });
      setMascotaForm(MASCOTA_VACIA);
      setMsg({ type: 'success', text: 'Paciente registrado y expediente clínico aperturado. Ya puedes agendar su cita.' });
      setTab('cita');
      cargarDatos();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const agendarCita = async (e) => {
    e.preventDefault();
    if (horarioOcupado) return;
    try {
      await axiosClient.post('/recepcion/citas', {
        ...citaForm,
        idMascota: Number(citaForm.idMascota),
      });
      setCitaForm(CITA_VACIA);
      setMsg({ type: 'success', text: 'Cita agendada correctamente.' });
      cargarDatos();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const cambiarEstadoCita = async (idCita, estado) => {
    try {
      await axiosClient.patch(`/recepcion/citas/${idCita}/estado`, null, { params: { estado } });
      setMsg({ type: 'success', text: `Turno #${idCita} marcado como ${estado.toLowerCase()}.` });
      cargarDatos();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const reprogramarCita = async (idCita) => {
    if (!reprog.fechaHora) return;
    try {
      await axiosClient.patch(`/recepcion/citas/${idCita}/reprogramar`, { fechaHora: reprog.fechaHora });
      setMsg({ type: 'success', text: `Turno #${idCita} reprogramado. Queda como programado hasta confirmarlo.` });
      setReprog({ id: null, fechaHora: '' });
      cargarDatos();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  /* ---------- Datos derivados ---------- */
  const hoy = hoyLocal();
  const citasProgramadas = citas.filter((c) => c.estado === 'Programada' || c.estado === 'Confirmada').length;
  const citasHoy = citas.filter((c) => c.fechaHora?.startsWith(hoy) && c.estado !== 'Cancelada').length;

  // Disponibilidad: igual que el backend, no puede haber dos citas vigentes en la misma fecha y hora.
  const slotOcupado = (fechaHora, idIgnorar = null) =>
      Boolean(fechaHora) &&
      citas.some(
          (c) => c.idCita !== idIgnorar && c.estado !== 'Cancelada' && c.fechaHora?.slice(0, 16) === fechaHora.slice(0, 16)
      );

  const horarioOcupado = slotOcupado(citaForm.fechaHora);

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

  return (
      <div>
        <div className="module-header">
          <div>
            <h1 className="module-title">Recepción y agenda de citas</h1>
            <p className="module-desc">Admisión de propietarios, apertura de fichas de pacientes y control de turnos en tiempo real.</p>
          </div>
          <span className="badge badge-info">
          <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
          Sede Los Olivos
        </span>
        </div>

        {/* Indicadores */}
        <div className="kpi-strip">
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Propietarios registrados</div>
              <div className="kpi-value">{clientes.length}</div>
              <div className="kpi-note">Padrón de la sede</div>
            </div>
            <div className="kpi-badge kpi-badge-purple"><span className="material-symbols-outlined" aria-hidden="true">group</span></div>
          </div>
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Pacientes activos</div>
              <div className="kpi-value">{mascotas.length}</div>
              <div className="kpi-note">Con ficha clínica</div>
            </div>
            <div className="kpi-badge kpi-badge-mint"><span className="material-symbols-outlined" aria-hidden="true">pets</span></div>
          </div>
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Citas programadas</div>
              <div className="kpi-value is-primary">{citasProgramadas}</div>
              <div className="kpi-note">{citasHoy} para hoy</div>
            </div>
            <div className="kpi-badge kpi-badge-purple"><span className="material-symbols-outlined" aria-hidden="true">event_available</span></div>
          </div>
        </div>

        {msg.text && (
            <div className={`alert ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`} role={msg.type === 'error' ? 'alert' : 'status'}>
              <span className="material-symbols-outlined" aria-hidden="true">{msg.type === 'error' ? 'error' : 'check_circle'}</span>
              <span className="alert-text">{msg.text}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setMsg({ type: '', text: '' })}>
                Cerrar
              </button>
            </div>
        )}

        <div className="layout layout-7-5">
          {/* Agenda */}
          <section className="card" aria-labelledby="titulo-agenda">
            <div className="card-header">
              <h2 className="card-title" id="titulo-agenda">
                <span className="card-title-dot" />
                Agenda de citas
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
                  <th>Acción</th>
                </tr>
                </thead>
                <tbody>
                {citasFiltradas.length === 0 ? (
                    <tr className="is-empty">
                      <td colSpan={6}>
                        {citas.length === 0
                            ? 'Aún no hay citas. Agenda la primera desde el panel de registro rápido.'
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
                              <span className="cell-main">{m?.nombre || `Mascota #${c.idMascota}`}{m?.especie ? ` · ${m.especie}` : ''}</span>
                              <span className="cell-sub">
                            {p ? `${p.nombres} ${p.apellidos}` : '—'}
                                {m?.codigoFicha ? ` · ${m.codigoFicha}` : ''}
                          </span>
                            </td>
                            <td className="cell-num">{c.fechaHora?.replace('T', ' ').slice(0, 16)}</td>
                            <td>{c.tipoServicio}</td>
                            <td><span className={`badge ${claseEstado(c.estado)}`}>{c.estado}</span></td>
                            <td className="cell-actions">
                              {reprog.id === c.idCita ? (
                                  <span className="inline-edit">
                              <input
                                  type="datetime-local"
                                  style={{ width: 'auto' }}
                                  aria-label={`Nueva fecha y hora del turno ${c.idCita}`}
                                  value={reprog.fechaHora}
                                  onChange={(e) => setReprog({ ...reprog, fechaHora: e.target.value })}
                                  autoFocus
                              />
                              <button
                                  type="button"
                                  className="btn btn-accent btn-sm"
                                  disabled={!reprog.fechaHora || slotOcupado(reprog.fechaHora, c.idCita)}
                                  onClick={() => reprogramarCita(c.idCita)}
                              >
                                OK
                              </button>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setReprog({ id: null, fechaHora: '' })}>
                                Cancelar
                              </button>
                                    {slotOcupado(reprog.fechaHora, c.idCita) && <span className="badge badge-danger">Horario ocupado</span>}
                            </span>
                              ) : (
                                  (c.estado === 'Programada' || c.estado === 'Confirmada') && (
                                      <div className="btn-group">
                                        {c.estado === 'Programada' && (
                                            <button type="button" className="btn btn-accent btn-sm" onClick={() => cambiarEstadoCita(c.idCita, 'Confirmada')}>
                                              Confirmar
                                            </button>
                                        )}
                                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setReprog({ id: c.idCita, fechaHora: '' })}>
                                          Reprogramar
                                        </button>
                                        <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => cambiarEstadoCita(c.idCita, 'Cancelada')}>
                                          Cancelar
                                        </button>
                                      </div>
                                  )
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

          {/* Registro rápido */}
          <section className="card" aria-labelledby="titulo-registro">
            <div className="card-header">
              <h2 className="card-title" id="titulo-registro">
                <span className="card-title-dot is-accent" />
                Registro rápido
              </h2>
              <span className="card-hint">Admisión directa</span>
            </div>

            <div className="seg-tabs" role="tablist" aria-label="Formularios de recepción">
              {[
                ['cita', 'Nueva cita'],
                ['propietario', 'Propietario'],
                ['mascota', 'Mascota'],
              ].map(([id, label]) => (
                  <button
                      key={id}
                      type="button"
                      role="tab"
                      id={`tab-${id}`}
                      aria-selected={tab === id}
                      aria-controls={`panel-${id}`}
                      className="seg-tab"
                      onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
              ))}
            </div>

            {/* Nueva cita */}
            {tab === 'cita' && (
                <form id="panel-cita" role="tabpanel" aria-labelledby="tab-cita" onSubmit={agendarCita}>
                  <div className="form-group">
                    <label htmlFor="cita-paciente">Paciente</label>
                    <select
                        id="cita-paciente"
                        value={citaForm.idMascota}
                        onChange={(e) => setCitaForm({ ...citaForm, idMascota: e.target.value })}
                        required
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
                        onChange={(e) => setCitaForm({ ...citaForm, fechaHora: e.target.value })}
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
                        <span className="material-symbols-outlined" aria-hidden="true">{horarioOcupado ? 'event_busy' : 'event_available'}</span>
                        {horarioOcupado
                            ? 'Ya existe una cita en esa fecha y hora. Prueba con otro horario.'
                            : 'Horario disponible.'}
                      </div>
                  )}

                  <button type="submit" className="btn btn-accent btn-block" disabled={horarioOcupado}>
                    <span className="material-symbols-outlined" aria-hidden="true">event_available</span>
                    Agendar cita
                  </button>
                </form>
            )}

            {/* Propietario */}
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
                  <button type="submit" className="btn btn-primary btn-block">
                    <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
                    Guardar propietario
                  </button>
                </form>
            )}

            {/* Mascota */}
            {tab === 'mascota' && (
                <form id="panel-mascota" role="tabpanel" aria-labelledby="tab-mascota" onSubmit={registrarMascota}>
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
                  <button type="submit" className="btn btn-primary btn-block">
                    <span className="material-symbols-outlined" aria-hidden="true">pets</span>
                    Registrar mascota
                  </button>
                </form>
            )}
          </section>
        </div>
      </div>
  );
}