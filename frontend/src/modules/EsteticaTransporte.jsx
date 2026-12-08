import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../api/axiosClient';

const DESTINO_SEDE = 'Av. Universitaria / Antúnez de Mayolo - Los Olivos';
const RUTA_VACIA = { idCita: '', direccionOrigen: '', direccionDestino: DESTINO_SEDE, horaProgramada: '' };

const claseOrden = (estado) =>
    estado === 'Atendida' ? 'badge-ok' : estado === 'En Proceso' ? 'badge-info' : 'badge-warn';

const claseRuta = (estado) =>
    estado === 'Completado' ? 'badge-ok' : estado === 'En Camino' ? 'badge-warn' : 'badge-info';

export default function EsteticaTransporte({ rol }) {
  const puedeEstetica = rol === 'ESTETISTA' || rol === 'ADMINISTRADOR';
  const puedeRutas = rol === 'CONDUCTOR' || rol === 'ADMINISTRADOR';

  const [ordenesEstetica, setOrdenesEstetica] = useState([]);
  const [rutas, setRutas] = useState([]);
  const [citas, setCitas] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [rutaForm, setRutaForm] = useState(RUTA_VACIA);

  const cargarTodo = async () => {
    try {
      const vacio = Promise.resolve({ data: [] });
      const [resEst, resRut, resCit] = await Promise.all([
        puedeEstetica ? axiosClient.get('/logistica/estetica') : vacio,
        puedeRutas ? axiosClient.get('/logistica/rutas') : vacio,
        puedeRutas ? axiosClient.get('/recepcion/citas') : vacio,
      ]);
      setOrdenesEstetica(resEst.data);
      setRutas(resRut.data);
      setCitas(resCit.data);
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  useEffect(() => {
    if (msg.type !== 'success') return undefined;
    const t = setTimeout(() => setMsg({ type: '', text: '' }), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  const actualizarEstetica = async (idCita, estado) => {
    try {
      await axiosClient.patch(`/logistica/estetica/${idCita}/estado`, null, { params: { estado } });
      setMsg({ type: 'success', text: `Orden #${idCita} actualizada: ${estado}.` });
      cargarTodo();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const programarRuta = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/logistica/rutas', {
        ...rutaForm,
        idCita: Number(rutaForm.idCita),
      });
      setMsg({ type: 'success', text: 'Hoja de ruta Aristocar Deluxe programada correctamente.' });
      setRutaForm(RUTA_VACIA);
      cargarTodo();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const actualizarRuta = async (idHojaRuta, estadoTraslado) => {
    try {
      await axiosClient.patch(`/logistica/rutas/${idHojaRuta}/estado`, null, { params: { estadoTraslado } });
      setMsg({ type: 'success', text: `Ruta #${idHojaRuta} actualizada: ${estadoTraslado}.` });
      cargarTodo();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const contarOrdenes = (estado) => ordenesEstetica.filter((o) => o.estado === estado).length;
  const rutasActivas = rutas.filter((r) => r.estadoTraslado !== 'Completado').length;
  const rutasEnCamino = rutas.filter((r) => r.estadoTraslado === 'En Camino').length;
  const citasDisponibles = citas.filter((c) => c.estado !== 'Cancelada');

  return (
      <div>
        <div className="module-header">
          <div>
            <h1 className="module-title">Estética y transporte Aristocar Deluxe</h1>
            <p className="module-desc">Seguimiento de órdenes de baño y peluquería, y coordinación de movilidad puerta a puerta.</p>
          </div>
          <span className="badge badge-info">
          <span className="material-symbols-outlined" aria-hidden="true">local_shipping</span>
          Logística y spa animal
        </span>
        </div>

        <div className="kpi-strip">
          {puedeEstetica && (
              <div className="kpi-card">
                <div>
                  <div className="kpi-label">Órdenes de estética</div>
                  <div className="kpi-value">{ordenesEstetica.length}</div>
                  <div className="kpi-note">
                    {contarOrdenes('En Proceso')} en baño · {contarOrdenes('Programada')} en espera · {contarOrdenes('Atendida')} finalizadas
                  </div>
                </div>
                <div className="kpi-badge kpi-badge-purple"><span className="material-symbols-outlined" aria-hidden="true">content_cut</span></div>
              </div>
          )}
          {puedeRutas && (
              <div className="kpi-card">
                <div>
                  <div className="kpi-label">Rutas en curso o pendientes</div>
                  <div className="kpi-value is-ok">{rutasActivas}</div>
                  <div className="kpi-note">{rutasEnCamino} {rutasEnCamino === 1 ? 'unidad en camino' : 'unidades en camino'}</div>
                </div>
                <div className="kpi-badge kpi-badge-mint"><span className="material-symbols-outlined" aria-hidden="true">directions_car</span></div>
              </div>
          )}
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

        {/* Órdenes de estética */}
        {puedeEstetica && (
            <section className="card" aria-labelledby="titulo-ordenes">
              <div className="card-header">
                <h2 className="card-title" id="titulo-ordenes">
                  <span className="card-title-dot" />
                  Órdenes de baño, peluquería y spa
                </h2>
                <span className="card-hint">Actualización en un clic</span>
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
                      <tr className="is-empty"><td colSpan={5}>No hay órdenes de estética pendientes.</td></tr>
                  ) : (
                      ordenesEstetica.map((o) => (
                          <tr key={o.idCita}>
                            <td className="cell-code">#{o.idCita}</td>
                            <td>
                              <span className="cell-main">{o.mascota?.nombre || `Mascota #${o.idMascota}`}</span>
                              {o.mascota?.especie && (
                                  <span className="cell-sub">{o.mascota.especie}{o.mascota.raza ? ` (${o.mascota.raza})` : ''}</span>
                              )}
                            </td>
                            <td className="cell-num">{o.fechaHora?.replace('T', ' ').slice(0, 16)}</td>
                            <td><span className={`badge ${claseOrden(o.estado)}`}>{o.estado}</span></td>
                            <td>
                              {o.estado === 'Atendida' ? (
                                  <span className="card-hint">Listo para entrega</span>
                              ) : (
                                  <div className="btn-group">
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        disabled={o.estado === 'En Proceso'}
                                        onClick={() => actualizarEstetica(o.idCita, 'En Proceso')}
                                    >
                                      En baño / corte
                                    </button>
                                    <button type="button" className="btn btn-accent btn-sm" onClick={() => actualizarEstetica(o.idCita, 'Atendida')}>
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
        )}

        {puedeRutas && (
            <div className="layout layout-8-4">
              {/* Hojas de ruta */}
              <section className="card" aria-labelledby="titulo-rutas">
                <div className="card-header">
                  <h2 className="card-title" id="titulo-rutas">
                    <span className="card-title-dot is-accent" />
                    Hojas de ruta «Aristocar Deluxe»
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
                        <tr className="is-empty"><td colSpan={6}>No hay hojas de ruta programadas. Programa la primera desde el panel derecho.</td></tr>
                    ) : (
                        rutas.map((r) => (
                            <tr key={r.idHojaRuta}>
                              <td className="cell-code">#{r.idHojaRuta}</td>
                              <td>{r.direccionOrigen}</td>
                              <td>{r.direccionDestino}</td>
                              <td className="cell-num">{r.horaProgramada?.replace('T', ' ').slice(0, 16)}</td>
                              <td><span className={`badge ${claseRuta(r.estadoTraslado)}`}>{r.estadoTraslado}</span></td>
                              <td>
                                {r.estadoTraslado === 'Completado' ? (
                                    <span className="card-hint">Entregado</span>
                                ) : (
                                    <div className="btn-group">
                                      <button
                                          type="button"
                                          className="btn btn-outline btn-sm"
                                          disabled={r.estadoTraslado === 'En Camino'}
                                          onClick={() => actualizarRuta(r.idHojaRuta, 'En Camino')}
                                      >
                                        En camino
                                      </button>
                                      <button type="button" className="btn btn-accent btn-sm" onClick={() => actualizarRuta(r.idHojaRuta, 'Completado')}>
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

              {/* Programar traslado */}
              <section className="card" aria-labelledby="titulo-traslado">
                <div className="card-header">
                  <h2 className="card-title" id="titulo-traslado">
                    <span className="card-title-dot" />
                    Programar traslado
                  </h2>
                </div>
                <form onSubmit={programarRuta}>
                  <div className="form-group">
                    <label htmlFor="ruta-cita">Cita asociada</label>
                    <select
                        id="ruta-cita"
                        value={rutaForm.idCita}
                        onChange={(e) => setRutaForm({ ...rutaForm, idCita: e.target.value })}
                        required
                    >
                      <option value="">-- Seleccione turno --</option>
                      {citasDisponibles.map((c) => (
                          <option key={c.idCita} value={c.idCita}>
                            Turno #{c.idCita} - {c.mascota?.nombre ? `${c.mascota.nombre} · ` : ''}{c.tipoServicio}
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
                  <button type="submit" className="btn btn-primary btn-block">
                    <span className="material-symbols-outlined" aria-hidden="true">add_road</span>
                    Programar ruta
                  </button>
                </form>
              </section>
            </div>
        )}
      </div>
  );
}