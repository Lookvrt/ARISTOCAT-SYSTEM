import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../api/axiosClient';

const FILTROS = [
  ['TODOS', 'Todos'],
  ['CRITICO', 'Crítico'],
  ['BAJO', 'Bajo'],
  ['OPTIMO', 'Óptimo'],
];

const INGRESO_VACIO = { id: null, cantidad: '10', codigoLote: '', fechaVencimiento: '' };
const CAJA_VACIA = { tipoComprobante: 'BOLETA', dniCliente: '', nombreCliente: '' };
const ITEM_VACIO = { idProducto: '', descripcion: 'Consulta Médica General', cantidad: 1, precioUnitario: 50 };

const claseSemaforo = (sem) => (sem === 'CRITICO' ? 'badge-danger' : sem === 'BAJO' ? 'badge-warn' : 'badge-ok');
const etiquetaSemaforo = (sem) => (sem === 'CRITICO' ? 'Crítico' : sem === 'BAJO' ? 'Bajo' : 'Óptimo');

// Días que faltan para la fecha de caducidad (negativo = vencido). null si el producto no la informa.
function diasParaCaducar(fecha) {
  if (!fecha) return null;
  const f = new Date(`${String(fecha).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(f.getTime())) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((f - hoy) / 86400000);
}

export default function InventarioComprobantes({ rol }) {
  // El recepcionista solo emite comprobantes; el control de stock es de farmacia (y del administrador).
  const puedeInventario = rol === 'ENCARGADO_FARMACIA' || rol === 'ADMINISTRADOR';

  const [inventario, setInventario] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [comprobanteEmitido, setComprobanteEmitido] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [filtro, setFiltro] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [ingreso, setIngreso] = useState(INGRESO_VACIO);

  const [cajaForm, setCajaForm] = useState(CAJA_VACIA);
  const [itemsCaja, setItemsCaja] = useState([]);
  const [nuevoItem, setNuevoItem] = useState(ITEM_VACIO);

  const cargarInventario = async () => {
    try {
      const { data } = await axiosClient.get('/inventario/productos');
      setInventario(data);
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  useEffect(() => {
    cargarInventario();
    // El padrón solo se usa para autocompletar el nombre por DNI; si falla, la caja sigue funcionando.
    axiosClient.get('/recepcion/clientes').then((r) => setClientes(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (msg.type !== 'success') return undefined;
    const t = setTimeout(() => setMsg({ type: '', text: '' }), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  /* ---------- Kardex ---------- */
  const confirmarIngreso = async (idProducto) => {
    const cant = Number(ingreso.cantidad);
    if (!cant || cant <= 0) {
      setMsg({ type: 'error', text: 'Ingresa una cantidad mayor a cero para registrar la entrada.' });
      return;
    }
    const lote = ingreso.codigoLote.trim();
    if (Boolean(lote) !== Boolean(ingreso.fechaVencimiento)) {
      setMsg({ type: 'error', text: 'Indica el código de lote y la fecha de vencimiento, o deja ambos vacíos.' });
      return;
    }
    try {
      await axiosClient.patch(`/inventario/productos/${idProducto}/ingreso`, null, {
        params: {
          cantidad: cant,
          ...(lote ? { codigoLote: lote, fechaVencimiento: ingreso.fechaVencimiento } : {}),
        },
      });
      setMsg({ type: 'success', text: `Entrada de ${cant} unidades registrada en el Kardex.` });
      setIngreso(INGRESO_VACIO);
      cargarInventario();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  /* ---------- Caja ---------- */
  const productos = inventario.map((row) => row.producto || row);

  const cambiarDni = (valor) => {
    const dni = valor.replace(/\D/g, '').slice(0, 11);
    const cliente = clientes.find((c) => c.dni === dni);
    setCajaForm((f) => ({
      ...f,
      dniCliente: dni,
      nombreCliente: cliente ? `${cliente.nombres} ${cliente.apellidos}` : f.nombreCliente,
    }));
  };

  const agregarLineaComprobante = () => {
    if (!nuevoItem.descripcion || Number(nuevoItem.cantidad) <= 0) return;
    setItemsCaja([
      ...itemsCaja,
      {
        idProducto: nuevoItem.idProducto ? Number(nuevoItem.idProducto) : null,
        descripcion: nuevoItem.descripcion,
        cantidad: Number(nuevoItem.cantidad),
        precioUnitario: Number(nuevoItem.precioUnitario),
      },
    ]);
    setNuevoItem(ITEM_VACIO);
  };

  const quitarLineaComprobante = (idx) => {
    setItemsCaja(itemsCaja.filter((_, i) => i !== idx));
  };

  const emitirComprobante = async (e) => {
    e.preventDefault();
    try {
      const { data } = await axiosClient.post('/inventario/comprobantes', {
        ...cajaForm,
        items: itemsCaja,
      });
      setComprobanteEmitido(data);
      setItemsCaja([]);
      setCajaForm(CAJA_VACIA);
      setMsg({ type: 'success', text: `Comprobante ${data.numeroComprobante} generado satisfactoriamente.` });
      cargarInventario();
    } catch (err) {
      setMsg({ type: 'error', text: extractError(err) });
    }
  };

  /* ---------- Datos derivados ---------- */
  const semaforoDe = (row) => row.semaforo || 'OPTIMO';
  const alertasStock = inventario.filter((r) => semaforoDe(r) !== 'OPTIMO').length;
  const porVencer = inventario.filter((r) => {
    const d = diasParaCaducar(r.proximoVencimiento);
    return d !== null && d <= 30;
  }).length;
  const totalEstimado = itemsCaja.reduce((acc, it) => acc + it.cantidad * it.precioUnitario, 0);
  const contar = (f) => (f === 'TODOS' ? inventario.length : inventario.filter((r) => semaforoDe(r) === f).length);

  const filas = inventario.filter((row) => {
    const p = row.producto || row;
    if (filtro !== 'TODOS' && semaforoDe(row) !== filtro) return false;
    const q = busqueda.trim().toLowerCase();
    return !q || `${p.codigo} ${p.nombre} ${p.categoria}`.toLowerCase().includes(q);
  });

  return (
      <div>
        <div className="module-header">
          <div>
            <h1 className="module-title">{puedeInventario ? 'Farmacia, PetShop y facturación' : 'Facturación'}</h1>
            <p className="module-desc">
              {puedeInventario
                  ? 'Control de existencias con alertas preventivas y emisión de boletas y facturas electrónicas.'
                  : 'Cobro de servicios y productos con emisión de boletas y facturas electrónicas.'}
            </p>
          </div>
          <span className="badge badge-ok">
          <span className="material-symbols-outlined" aria-hidden="true">point_of_sale</span>
          Caja y almacén
        </span>
        </div>

        {puedeInventario && (
            <div className="kpi-strip">
              <div className="kpi-card">
                <div>
                  <div className="kpi-label">Productos en catálogo</div>
                  <div className="kpi-value">{inventario.length}</div>
                  <div className="kpi-note">Fármacos, vacunas y PetShop</div>
                </div>
                <div className="kpi-badge kpi-badge-purple"><span className="material-symbols-outlined" aria-hidden="true">inventory_2</span></div>
              </div>
              <div className="kpi-card">
                <div>
                  <div className="kpi-label">Alertas de stock bajo o crítico</div>
                  <div className={`kpi-value ${alertasStock > 0 ? 'is-warn' : 'is-ok'}`}>{alertasStock}</div>
                  <div className="kpi-note">{alertasStock > 0 ? 'Requieren reposición en el Kardex' : 'Inventario al día'}</div>
                </div>
                <div className={`kpi-badge ${alertasStock > 0 ? 'kpi-badge-warn' : 'kpi-badge-mint'}`}>
                  <span className="material-symbols-outlined" aria-hidden="true">{alertasStock > 0 ? 'warning' : 'check_circle'}</span>
                </div>
              </div>
              <div className="kpi-card">
                <div>
                  <div className="kpi-label">Lotes por vencer (30 días)</div>
                  <div className={`kpi-value ${porVencer > 0 ? 'is-warn' : 'is-ok'}`}>{porVencer}</div>
                  <div className="kpi-note">Lote con vencimiento más próximo</div>
                </div>
                <div className={`kpi-badge ${porVencer > 0 ? 'kpi-badge-warn' : 'kpi-badge-mint'}`}>
                  <span className="material-symbols-outlined" aria-hidden="true">event_busy</span>
                </div>
              </div>
            </div>
        )}

        {msg.text && (
            <div className={`alert ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`} role={msg.type === 'error' ? 'alert' : 'status'}>
              <span className="material-symbols-outlined" aria-hidden="true">{msg.type === 'error' ? 'error' : 'check_circle'}</span>
              <span className="alert-text">{msg.text}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setMsg({ type: '', text: '' })}>
                Cerrar
              </button>
            </div>
        )}

        <div className={`layout ${puedeInventario ? 'layout-7-5' : ''}`}>
          {/* Inventario */}
          {puedeInventario && (
              <section className="card" aria-labelledby="titulo-inventario">
                <div className="card-header">
                  <h2 className="card-title" id="titulo-inventario">
                    <span className="card-title-dot" />
                    Inventario de farmacia y PetShop
                  </h2>
                  <div className="pill-filters" role="group" aria-label="Filtrar por estado de stock">
                    {FILTROS.map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            className={`pill ${filtro === id ? 'active' : ''}`}
                            aria-pressed={filtro === id}
                            onClick={() => setFiltro(id)}
                        >
                          {label} ({contar(id)})
                        </button>
                    ))}
                  </div>
                </div>

                <div className="toolbar">
                  <div className="input-icon">
                    <span className="material-symbols-outlined" aria-hidden="true">search</span>
                    <input
                        type="search"
                        aria-label="Buscar producto"
                        placeholder="Buscar por código, producto o categoría..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                    />
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>Stock / mínimo</th>
                      <th>Precio</th>
                      <th>Caducidad</th>
                      <th>Estado</th>
                      <th>Kardex</th>
                    </tr>
                    </thead>
                    <tbody>
                    {filas.length === 0 ? (
                        <tr className="is-empty"><td colSpan={7}>No hay productos que coincidan con el filtro.</td></tr>
                    ) : (
                        filas.map((row) => {
                          const p = row.producto || row;
                          const sem = semaforoDe(row);
                          const dias = diasParaCaducar(row.proximoVencimiento);
                          const minimo = Number(p.stockMinimo) || 0;
                          const pct = Math.min(100, Math.round((Number(p.stockActual) / Math.max(minimo * 2, 1)) * 100));
                          const editando = ingreso.id === p.idProducto;
                          return (
                              <tr key={p.idProducto}>
                                <td className="cell-code">{p.codigo}</td>
                                <td>
                                  <span className="cell-main">{p.nombre}</span>
                                  <span className="cell-sub">{p.categoria}</span>
                                </td>
                                <td>
                                  <span className="cell-num">{p.stockActual} / {p.stockMinimo}</span>
                                  <span className={`meter ${sem === 'CRITICO' ? 'is-danger' : sem === 'BAJO' ? 'is-warn' : ''}`} aria-hidden="true">
                            <span style={{ width: `${pct}%` }} />
                          </span>
                                </td>
                                <td className="cell-num">S/ {Number(p.precioUnitario).toFixed(2)}</td>
                                <td>
                                  {dias === null ? (
                                      <span className="cell-sub">—</span>
                                  ) : dias < 0 ? (
                                      <span className="badge badge-danger">Vencido</span>
                                  ) : dias <= 30 ? (
                                      <span className="badge badge-warn">Vence en {dias} d</span>
                                  ) : (
                                      <span className="cell-num">{String(row.proximoVencimiento).slice(0, 10)}</span>
                                  )}
                                  {row.lote && <span className="cell-sub">Lote {row.lote}</span>}
                                </td>
                                <td><span className={`badge ${claseSemaforo(sem)}`}>{etiquetaSemaforo(sem)}</span></td>
                                <td className="cell-actions">
                                  {editando ? (
                                      <span className="inline-edit">
                              <input
                                  type="number"
                                  min="1"
                                  aria-label={`Unidades a ingresar de ${p.nombre}`}
                                  value={ingreso.cantidad}
                                  onChange={(e) => setIngreso({ ...ingreso, cantidad: e.target.value })}
                                  onKeyDown={(e) => e.key === 'Enter' && confirmarIngreso(p.idProducto)}
                                  autoFocus
                              />
                              <input
                                  style={{ width: '100px' }}
                                  placeholder="Lote"
                                  aria-label="Código de lote (opcional)"
                                  value={ingreso.codigoLote}
                                  onChange={(e) => setIngreso({ ...ingreso, codigoLote: e.target.value })}
                              />
                              <input
                                  type="date"
                                  style={{ width: 'auto' }}
                                  aria-label="Fecha de vencimiento (opcional)"
                                  value={ingreso.fechaVencimiento}
                                  onChange={(e) => setIngreso({ ...ingreso, fechaVencimiento: e.target.value })}
                              />
                              <button type="button" className="btn btn-accent btn-sm" onClick={() => confirmarIngreso(p.idProducto)}>
                                OK
                              </button>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setIngreso(INGRESO_VACIO)}>
                                Cancelar
                              </button>
                            </span>
                                  ) : (
                                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setIngreso({ ...INGRESO_VACIO, id: p.idProducto })}>
                                        + Ingreso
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
          )}

          {/* Caja */}
          <section className={`card ${puedeInventario ? '' : 'card-narrow'}`} aria-labelledby="titulo-caja">
            <div className="card-header">
              <h2 className="card-title" id="titulo-caja">
                <span className="card-title-dot is-accent" />
                Emisión de comprobante
              </h2>
              {itemsCaja.length > 0 && (
                  <span className="badge badge-info mono">S/ {totalEstimado.toFixed(2)}</span>
              )}
            </div>

            <form onSubmit={emitirComprobante}>
              <div className="grid-form-2">
                <div className="form-group">
                  <label htmlFor="caja-tipo">Tipo</label>
                  <select
                      id="caja-tipo"
                      value={cajaForm.tipoComprobante}
                      onChange={(e) => setCajaForm({ ...cajaForm, tipoComprobante: e.target.value })}
                  >
                    <option value="BOLETA">Boleta de venta</option>
                    <option value="FACTURA">Factura electrónica</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="caja-dni">DNI / RUC</label>
                  <input
                      id="caja-dni"
                      className="is-mono"
                      inputMode="numeric"
                      placeholder="8 u 11 dígitos"
                      value={cajaForm.dniCliente}
                      onChange={(e) => cambiarDni(e.target.value)}
                      required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="caja-nombre">Nombre o razón social</label>
                <input
                    id="caja-nombre"
                    value={cajaForm.nombreCliente}
                    onChange={(e) => setCajaForm({ ...cajaForm, nombreCliente: e.target.value })}
                    required
                />
              </div>

              <div className="sub-box">
                <div className="sub-box-title">
                  <span>Detalle de venta</span>
                  <span>{itemsCaja.length} {itemsCaja.length === 1 ? 'ítem' : 'ítems'}</span>
                </div>

                <div className="form-group">
                  <label htmlFor="item-prod">Producto de farmacia (opcional)</label>
                  <select
                      id="item-prod"
                      value={nuevoItem.idProducto}
                      onChange={(e) => {
                        const prodObj = productos.find((p) => String(p.idProducto) === e.target.value);
                        setNuevoItem({
                          ...nuevoItem,
                          idProducto: e.target.value,
                          descripcion: prodObj ? prodObj.nombre : 'Consulta Médica General',
                          precioUnitario: prodObj ? prodObj.precioUnitario : 50,
                        });
                      }}
                  >
                    <option value="">-- Servicio libre --</option>
                    {productos.map((p) => (
                        <option key={p.idProducto} value={p.idProducto}>
                          {p.nombre} (S/ {p.precioUnitario})
                        </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="item-desc">Descripción</label>
                  <input
                      id="item-desc"
                      value={nuevoItem.descripcion}
                      onChange={(e) => setNuevoItem({ ...nuevoItem, descripcion: e.target.value })}
                  />
                </div>
                <div className="grid-form-2">
                  <div className="form-group">
                    <label htmlFor="item-cant">Cantidad</label>
                    <input
                        id="item-cant"
                        className="is-mono"
                        type="number"
                        min="1"
                        value={nuevoItem.cantidad}
                        onChange={(e) => setNuevoItem({ ...nuevoItem, cantidad: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="item-precio">Precio unit. (S/)</label>
                    <input
                        id="item-precio"
                        className="is-mono"
                        type="number"
                        step="0.01"
                        min="0"
                        value={nuevoItem.precioUnitario}
                        onChange={(e) => setNuevoItem({ ...nuevoItem, precioUnitario: e.target.value })}
                    />
                  </div>
                </div>
                <button type="button" className="btn btn-outline btn-block" onClick={agregarLineaComprobante}>
                  + Agregar al detalle
                </button>

                {itemsCaja.length > 0 && (
                    <>
                      <ul className="item-chip-list">
                        {itemsCaja.map((it, i) => (
                            <li key={i} className="item-chip">
                        <span>
                          <strong>{it.cantidad}x</strong> {it.descripcion}
                        </span>
                              <span className="btn-group" style={{ alignItems: 'center', flexWrap: 'nowrap' }}>
                          <span className="item-chip-amount">S/ {(it.cantidad * it.precioUnitario).toFixed(2)}</span>
                          <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              aria-label={`Quitar ${it.descripcion}`}
                              onClick={() => quitarLineaComprobante(i)}
                          >
                            Quitar
                          </button>
                        </span>
                            </li>
                        ))}
                      </ul>
                      <div className="totals">
                        <span>Total preliminar</span>
                        <span className="mono">S/ {totalEstimado.toFixed(2)}</span>
                      </div>
                    </>
                )}
              </div>

              <button type="submit" className="btn btn-accent btn-block" disabled={itemsCaja.length === 0}>
                <span className="material-symbols-outlined" aria-hidden="true">receipt_long</span>
                Emitir comprobante
              </button>
            </form>

            {comprobanteEmitido && (
                <div className="voucher-box" role="status">
                  <div className="voucher-header">
                    <strong className="voucher-title">
                      {comprobanteEmitido.tipoComprobante} · {comprobanteEmitido.numeroComprobante}
                    </strong>
                    <span className="badge badge-ok">Emitido</span>
                  </div>
                  <p style={{ fontSize: '0.9rem' }}>
                    <strong>Cliente:</strong> {comprobanteEmitido.nombreCliente} ({comprobanteEmitido.dniCliente})
                  </p>
                  <div className="voucher-totals">
                    <span>Subtotal: <strong className="mono">S/ {comprobanteEmitido.subtotal}</strong></span>
                    <span>IGV (18%): <strong className="mono">S/ {comprobanteEmitido.igv}</strong></span>
                    <span>Total pagado: <strong className="mono">S/ {comprobanteEmitido.total}</strong></span>
                  </div>
                </div>
            )}
          </section>
        </div>
      </div>
  );
}