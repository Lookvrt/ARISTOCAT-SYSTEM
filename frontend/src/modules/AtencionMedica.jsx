import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../api/axiosClient';

const TRIAJE_VACIO = { idCita: '', peso: '', temperatura: '', frecuenciaCardiaca: '', observaciones: '' };
const ATENCION_VACIA = { idMascota: '', idCita: '', anamnesis: '', diagnostico: '', tratamiento: '', indicacionesReceta: '' };
const MED_VACIO = { idProducto: '', dosis: '', frecuencia: '', dias: 3 };

// Rangos orientativos para alertar al personal; la decisión clínica es del veterinario.
function evaluarVitales({ temperatura, frecuenciaCardiaca }, especie) {
  const notas = {};
  const t = Number(temperatura);
  const fc = Number(frecuenciaCardiaca);
  if (temperatura !== '' && temperatura != null && !Number.isNaN(t)) {
    if (t > 39.5) notas.temperatura = 'Fiebre';
    else if (t < 37.5) notas.temperatura = 'Hipotermia';
  }
  if (frecuenciaCardiaca !== '' && frecuenciaCardiaca != null && !Number.isNaN(fc)) {
    const [min, max] = especie === 'Felino' ? [140, 220] : [60, 140];
    if (fc > max) notas.frecuenciaCardiaca = 'Taquicardia';
    else if (fc < min) notas.frecuenciaCardiaca = 'Bradicardia';
  }
  return notas;
}

const claseEstadoCita = (estado) =>
    estado === 'Atendida' ? 'badge-ok' : estado === 'Cancelada' ? 'badge-danger' : 'badge-warn';

export default function AtencionMedica({ rol }) {
  // El asistente solo registra triaje; la consulta, la receta y el historial son del médico (y del administrador).
  const puedeConsultar = rol === 'MEDICO_VETERINARIO' || rol === 'ADMINISTRADOR';

  const [citas, setCitas] = useState([]);
  const [mascotas, setMascotas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [historia, setHistoria] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [triajes, setTriajes] = useState({}); // constantes registradas en esta sesión, por cita

  const [triajeForm, setTriajeForm] = useState(TRIAJE_VACIO);
  const [atencionForm, setAtencionForm] = useState(ATENCION_VACIA);
  const [detallesReceta, setDetallesReceta] = useState([]);
  const [itemMed, setItemMed] = useState(MED_VACIO);

  const cargarDatos = async () => {
    try {
      const [resC, resM, resP] = await Promise.all([
        axiosClient.get('/recepcion/citas'),
        axiosClient.get('/recepcion/mascotas'),
        puedeConsultar ? axiosClient.get('/inventario/productos') : Promise.resolve({ data: [] }),
      ]);
      setCitas(resC.data);
      setMascotas(resM.data);
      setProductos(resP.data.map((x) => x.producto || x));
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  useEffect(() => {
    if (msg.type !== 'success') return undefined;
    const t = setTimeout(() => setMsg({ type: '', text: '' }), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  const idMascotaDe = (c) => c.mascota?.idMascota ?? c.idMascota;
  const mascotaDe = (c) => c.mascota || mascotas.find((m) => m.idMascota === c.idMascota);
  // La cola médica no incluye las órdenes de estética (las gestiona el estetista)
  const esEstetica = (c) => /est[eé]tica|baño|grooming/i.test(c.tipoServicio || '');
  const citasPendientes = citas.filter((c) => c.estado !== 'Atendida' && c.estado !== 'Cancelada' && !esEstetica(c));

  const verHistoria = async (idMascota) => {
    if (!idMascota) {
      setHistoria(null);
      return;
    }
    try {
      const { data } = await axiosClient.get(`/clinica/historias/mascota/${idMascota}`);
      setHistoria(data);
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  // Elegir un paciente de la cola prepara triaje, consulta e historial a la vez.
  const seleccionarCita = (c) => {
    const idMascota = String(idMascotaDe(c) ?? '');
    setTriajeForm((f) => ({ ...f, idCita: String(c.idCita) }));
    if (!puedeConsultar) return;
    setAtencionForm((f) => ({ ...f, idCita: String(c.idCita), idMascota }));
    verHistoria(idMascota);
  };

  /* ---------- Triaje ---------- */
  const citaTriaje = citas.find((c) => String(c.idCita) === String(triajeForm.idCita));
  const especieTriaje = citaTriaje ? mascotaDe(citaTriaje)?.especie : undefined;
  const alertasTriaje = evaluarVitales(triajeForm, especieTriaje);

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
      setTriajes((prev) => ({ ...prev, [triajeForm.idCita]: { ...triajeForm, alertas: alertasTriaje } }));
      setMsg({ type: 'success', text: 'Constantes vitales registradas. Paciente habilitado para consulta médica.' });
      setTriajeForm((f) => ({ ...TRIAJE_VACIO, idCita: f.idCita }));
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  /* ---------- Receta ---------- */
  const prodSeleccionado = productos.find((p) => String(p.idProducto) === String(itemMed.idProducto));
  const sinStock = prodSeleccionado && Number(prodSeleccionado.stockActual) <= 0;
  const stockCritico =
      prodSeleccionado && !sinStock && Number(prodSeleccionado.stockActual) <= Number(prodSeleccionado.stockMinimo ?? 0);

  const agregarMedicamento = () => {
    if (!itemMed.idProducto || !itemMed.dosis) {
      setMsg({ type: 'error', text: 'Selecciona un fármaco e indica la dosis para agregarlo a la receta.' });
      return;
    }
    if (sinStock) {
      setMsg({ type: 'error', text: `Stock insuficiente: ${prodSeleccionado.nombre} no tiene unidades disponibles en farmacia.` });
      return;
    }
    setDetallesReceta([
      ...detallesReceta,
      {
        ...itemMed,
        idProducto: Number(itemMed.idProducto),
        nombreProducto: prodSeleccionado ? prodSeleccionado.nombre : `Producto #${itemMed.idProducto}`,
        dias: Number(itemMed.dias) || 1,
        stockBajo: Boolean(stockCritico),
      },
    ]);
    setItemMed(MED_VACIO);
  };

  const quitarMedicamento = (idx) => {
    setDetallesReceta(detallesReceta.filter((_, i) => i !== idx));
  };

  const registrarAtencion = async (e) => {
    e.preventDefault();
    try {
      const payloadDetalles = detallesReceta.map(({ idProducto, dosis, frecuencia, dias }) => ({
        idProducto,
        dosis,
        frecuencia,
        dias,
      }));
      await axiosClient.post('/clinica/atenciones', {
        idMascota: Number(atencionForm.idMascota),
        idCita: atencionForm.idCita ? Number(atencionForm.idCita) : null,
        anamnesis: atencionForm.anamnesis,
        diagnostico: atencionForm.diagnostico,
        tratamiento: atencionForm.tratamiento,
        indicacionesReceta: atencionForm.indicacionesReceta,
        medicamentos: payloadDetalles,
      });
      setMsg({ type: 'success', text: 'Atención médica y receta electrónica registradas correctamente.' });
      const mascotaActual = atencionForm.idMascota;
      setDetallesReceta([]);
      setAtencionForm({ ...ATENCION_VACIA, idMascota: mascotaActual });
      if (mascotaActual) verHistoria(mascotaActual);
      cargarDatos(); // refresca la cola y el stock descontado
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  const triajeActivo = triajes[atencionForm.idCita];
  const atencionesPrevias = historia?.atenciones || historia?.historiaClinica?.atenciones || [];
  const expediente = historia?.historiaClinica || historia;

  return (
      <div>
        <div className="module-header">
          <div>
            <h1 className="module-title">{puedeConsultar ? 'Atención médica y triaje' : 'Triaje'}</h1>
            <p className="module-desc">
              {puedeConsultar
                  ? 'Evaluación de signos vitales, registro de historia clínica digital y prescripción electrónica.'
                  : 'Registro de constantes vitales de los pacientes antes de la consulta médica.'}
            </p>
          </div>
          <span className="badge badge-ok">
          <span className="material-symbols-outlined" aria-hidden="true">medical_services</span>
          Consultorio clínico
        </span>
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

        {/* Cola de pacientes */}
        <section aria-label="Cola de pacientes en espera">
          {citasPendientes.length === 0 ? (
              <div className="hint hint-ok" role="status">
                <span className="material-symbols-outlined" aria-hidden="true">task_alt</span>
                No hay pacientes en espera. Las citas programadas aparecerán aquí.
              </div>
          ) : (
              <div className="queue-grid">
                {citasPendientes.map((c) => {
                  const m = mascotaDe(c);
                  const seleccionado = String(c.idCita) === String(atencionForm.idCita);
                  return (
                      <button
                          key={c.idCita}
                          type="button"
                          className={`queue-card ${seleccionado ? 'selected' : ''}`}
                          aria-pressed={seleccionado}
                          onClick={() => seleccionarCita(c)}
                      >
                  <span className="queue-row">
                    <span className="queue-name">{m?.nombre || `Mascota #${c.idMascota}`}{m?.especie ? ` · ${m.especie}` : ''}</span>
                    <span className="cell-code">#{c.idCita}</span>
                  </span>
                        <span className="queue-row">
                    <span className="queue-meta">{c.tipoServicio} · {c.fechaHora?.replace('T', ' ').slice(11, 16)}</span>
                          {triajes[c.idCita] ? (
                              <span className="badge badge-ok">Listo para consulta</span>
                          ) : (
                              <span className={`badge ${seleccionado ? 'badge-info' : claseEstadoCita(c.estado)}`}>
                        {seleccionado ? 'Seleccionado' : c.estado}
                      </span>
                          )}
                  </span>
                      </button>
                  );
                })}
              </div>
          )}
        </section>

        <div className={`layout ${puedeConsultar ? 'layout-5-7' : ''}`}>
          <div className="layout-stack">
            {/* 1. Triaje */}
            <section className="card" aria-labelledby="titulo-triaje">
              <div className="card-header">
                <h2 className="card-title" id="titulo-triaje">
                  <span className="card-title-dot" />
                  1. Evaluación de triaje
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

                {(alertasTriaje.temperatura || alertasTriaje.frecuenciaCardiaca) && (
                    <div className="hint hint-warn" role="status">
                      <span className="material-symbols-outlined" aria-hidden="true">warning</span>
                      Valores fuera del rango habitual:{' '}
                      {[alertasTriaje.temperatura, alertasTriaje.frecuenciaCardiaca].filter(Boolean).join(' y ').toLowerCase()}.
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

            {/* Expediente */}
            {puedeConsultar && historia && (
                <section className="card" aria-labelledby="titulo-expediente">
                  <div className="card-header">
                    <h2 className="card-title" id="titulo-expediente">
                      <span className="card-title-dot is-accent" />
                      Expediente {expediente?.numeroExpediente || 'activo'}
                    </h2>
                    <span className="badge badge-info">Apertura: {expediente?.fechaApertura || 'registrada'}</span>
                  </div>

                  {Array.isArray(atencionesPrevias) && atencionesPrevias.length > 0 ? (
                      <div className="table-wrap">
                        <table>
                          <thead>
                          <tr>
                            <th>Fecha</th>
                            <th>Diagnóstico</th>
                            <th>Tratamiento</th>
                          </tr>
                          </thead>
                          <tbody>
                          {atencionesPrevias.map((at, i) => (
                              <tr key={at.idAtencion || i}>
                                <td className="cell-num">{at.fechaAtencion?.replace('T', ' ').slice(0, 10) || '-'}</td>
                                <td>
                                  <span className="cell-main">{at.diagnostico}</span>
                                  {at.anamnesis && <span className="cell-sub">{at.anamnesis}</span>}
                                </td>
                                <td>{at.tratamiento || '-'}</td>
                              </tr>
                          ))}
                          </tbody>
                        </table>
                      </div>
                  ) : (
                      <p className="card-hint">
                        El paciente tiene expediente activo y aún no registra atenciones previas.
                      </p>
                  )}
                </section>
            )}
          </div>

          {/* 2. Consulta y receta */}
          {puedeConsultar && (
              <section className="card" aria-labelledby="titulo-consulta">
                <div className="card-header">
                  <h2 className="card-title" id="titulo-consulta">
                    <span className="card-title-dot" />
                    2. Consulta médica y receta electrónica
                  </h2>
                  <span className="card-hint">Descuento automático en farmacia</span>
                </div>

                {/* Constantes vitales del triaje visibles durante la consulta */}
                {triajeActivo && (
                    <div className="vitals-strip" aria-label="Constantes vitales del triaje">
                      <div className="vital">
                        <div className="vital-label">Peso</div>
                        <div className="vital-value">{triajeActivo.peso} kg</div>
                      </div>
                      <div className={`vital ${triajeActivo.alertas?.temperatura ? 'is-alert' : ''}`}>
                        <div className="vital-label">Temperatura</div>
                        <div className="vital-value">{triajeActivo.temperatura} °C</div>
                        {triajeActivo.alertas?.temperatura && <div className="vital-note">{triajeActivo.alertas.temperatura}</div>}
                      </div>
                      <div className={`vital ${triajeActivo.alertas?.frecuenciaCardiaca ? 'is-alert' : ''}`}>
                        <div className="vital-label">Frec. cardíaca</div>
                        <div className="vital-value">{triajeActivo.frecuenciaCardiaca || '—'} lpm</div>
                        {triajeActivo.alertas?.frecuenciaCardiaca && <div className="vital-note">{triajeActivo.alertas.frecuenciaCardiaca}</div>}
                      </div>
                    </div>
                )}

                <form onSubmit={registrarAtencion}>
                  <div className="grid-form-2">
                    <div className="form-group">
                      <label htmlFor="aten-pac">Paciente</label>
                      <select
                          id="aten-pac"
                          value={atencionForm.idMascota}
                          onChange={(e) => {
                            setAtencionForm({ ...atencionForm, idMascota: e.target.value });
                            verHistoria(e.target.value);
                          }}
                          required
                      >
                        <option value="">-- Seleccione paciente --</option>
                        {mascotas.map((m) => (
                            <option key={m.idMascota} value={m.idMascota}>
                              [{m.codigoFicha}] {m.nombre}
                            </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="aten-cita">Cita asociada</label>
                      <select
                          id="aten-cita"
                          value={atencionForm.idCita}
                          onChange={(e) => setAtencionForm({ ...atencionForm, idCita: e.target.value })}
                          required
                      >
                        <option value="">-- Seleccione turno --</option>
                        {citasPendientes.map((c) => (
                            <option key={c.idCita} value={c.idCita}>
                              Turno #{c.idCita} ({c.estado})
                            </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="aten-anam">Anamnesis y motivo de consulta</label>
                    <textarea
                        id="aten-anam"
                        rows={3}
                        placeholder="Síntomas, evolución, apetito y hallazgos..."
                        value={atencionForm.anamnesis}
                        onChange={(e) => setAtencionForm({ ...atencionForm, anamnesis: e.target.value })}
                    />
                  </div>
                  <div className="grid-form-2">
                    <div className="form-group">
                      <label htmlFor="aten-diag">Diagnóstico</label>
                      <input
                          id="aten-diag"
                          value={atencionForm.diagnostico}
                          onChange={(e) => setAtencionForm({ ...atencionForm, diagnostico: e.target.value })}
                          required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="aten-trat">Tratamiento indicado</label>
                      <input
                          id="aten-trat"
                          value={atencionForm.tratamiento}
                          onChange={(e) => setAtencionForm({ ...atencionForm, tratamiento: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Prescripción */}
                  <div className="sub-box">
                    <div className="sub-box-title">
                      <span>Prescripción de medicamentos</span>
                      <span>{detallesReceta.length} {detallesReceta.length === 1 ? 'fármaco añadido' : 'fármacos añadidos'}</span>
                    </div>
                    <div className="rx-row">
                      <div className="form-group is-flush">
                        <label htmlFor="rx-prod">Fármaco</label>
                        <select
                            id="rx-prod"
                            value={itemMed.idProducto}
                            onChange={(e) => setItemMed({ ...itemMed, idProducto: e.target.value })}
                        >
                          <option value="">Seleccionar fármaco...</option>
                          {productos.map((p) => (
                              <option key={p.idProducto} value={p.idProducto}>
                                {p.nombre} ({Number(p.stockActual) <= 0 ? 'sin stock' : `stock: ${p.stockActual}`})
                              </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group is-flush">
                        <label htmlFor="rx-dosis">Dosis</label>
                        <input id="rx-dosis" placeholder="1 tab" value={itemMed.dosis} onChange={(e) => setItemMed({ ...itemMed, dosis: e.target.value })} />
                      </div>
                      <div className="form-group is-flush">
                        <label htmlFor="rx-frec">Frecuencia</label>
                        <input id="rx-frec" placeholder="c/12h" value={itemMed.frecuencia} onChange={(e) => setItemMed({ ...itemMed, frecuencia: e.target.value })} />
                      </div>
                      <div className="form-group is-flush">
                        <label htmlFor="rx-dias">Días</label>
                        <input id="rx-dias" className="is-mono" type="number" min="1" value={itemMed.dias} onChange={(e) => setItemMed({ ...itemMed, dias: e.target.value })} />
                      </div>
                      <button type="button" className="btn btn-outline" onClick={agregarMedicamento} disabled={sinStock}>
                        + Agregar
                      </button>
                    </div>

                    {sinStock && (
                        <div className="hint hint-danger" role="alert" style={{ marginTop: '0.7rem', marginBottom: 0 }}>
                          <span className="material-symbols-outlined" aria-hidden="true">production_quantity_limits</span>
                          Stock insuficiente: {prodSeleccionado.nombre} no tiene unidades disponibles. Elige una alternativa.
                        </div>
                    )}
                    {stockCritico && (
                        <div className="hint hint-warn" role="status" style={{ marginTop: '0.7rem', marginBottom: 0 }}>
                          <span className="material-symbols-outlined" aria-hidden="true">warning</span>
                          Stock crítico: quedan {prodSeleccionado.stockActual} unidades de {prodSeleccionado.nombre}. Avisa a farmacia.
                        </div>
                    )}

                    {detallesReceta.length > 0 && (
                        <ul className="item-chip-list">
                          {detallesReceta.map((d, idx) => (
                              <li key={idx} className={`item-chip ${d.stockBajo ? 'is-warn' : ''}`}>
                      <span>
                        <strong>{d.nombreProducto}</strong> · Dosis: {d.dosis}
                        {d.frecuencia ? ` · ${d.frecuencia}` : ''} · {d.dias} {d.dias === 1 ? 'día' : 'días'}
                        {d.stockBajo && <span className="badge badge-warn" style={{ marginLeft: '0.5rem' }}>Stock bajo</span>}
                      </span>
                                <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => quitarMedicamento(idx)}>
                                  Quitar
                                </button>
                              </li>
                          ))}
                        </ul>
                    )}
                  </div>

                  <div className="card-footer">
                    <button type="submit" className="btn btn-accent">
                      <span className="material-symbols-outlined" aria-hidden="true">prescriptions</span>
                      Guardar atención y emitir receta
                    </button>
                  </div>
                </form>
              </section>
          )}
        </div>
      </div>
  );
}