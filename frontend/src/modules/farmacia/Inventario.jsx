import { useState, useEffect } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';

const FILTROS = [
    ['TODOS', 'Todos'],
    ['CRITICO', 'Crítico'],
    ['BAJO', 'Bajo'],
    ['OPTIMO', 'Óptimo'],
];

const CATEGORIAS = ['Fármaco', 'Vacuna', 'PetShop', 'Insumo'];

const PRODUCTO_VACIO = {
    codigo: '',
    nombre: '',
    categoria: 'Fármaco',
    stockActual: '0',
    stockMinimo: '5',
    precioUnitario: '',
};

const claseSemaforo = (sem) => (sem === 'CRITICO' ? 'badge-danger' : sem === 'BAJO' ? 'badge-warn' : 'badge-ok');
const etiquetaSemaforo = (sem) => (sem === 'CRITICO' ? 'Crítico' : sem === 'BAJO' ? 'Bajo' : 'Óptimo');

function diasParaCaducar(fecha) {
    if (!fecha) return null;
    const f = new Date(`${String(fecha).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(f.getTime())) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.round((f - hoy) / 86400000);
}

export default function Inventario() {
    const [inventario, setInventario] = useState([]);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();
    const [filtro, setFiltro] = useState('TODOS');
    const [busqueda, setBusqueda] = useState('');

    // Modal: Nuevo producto en catálogo
    const [modalNuevo, setModalNuevo] = useState(false);
    const [productoForm, setProductoForm] = useState(PRODUCTO_VACIO);

    // Modal: Editar producto en catálogo
    const [modalEditar, setModalEditar] = useState(null);

    // Modal: Ingreso al Kardex
    const [modalIngreso, setModalIngreso] = useState(null); // { producto, cantidad, codigoLote, fechaVencimiento }
    const [errorModal, setErrorModal] = useState('');
    const [guardando, setGuardando] = useState(false);

    const cargarInventario = async () => {
        try {
            const { data } = await axiosClient.get('/inventario/productos');
            setInventario(data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    useEffect(() => {
        cargarInventario();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // --- Nuevo producto ---
    const abrirModalNuevo = () => {
        setErrorModal('');
        setProductoForm(PRODUCTO_VACIO);
        setModalNuevo(true);
    };

    const codigoNormalizado = productoForm.codigo.trim().toUpperCase();
    const codigoDuplicado =
        Boolean(codigoNormalizado) &&
        inventario.some((row) => (row.producto || row).codigo?.trim().toUpperCase() === codigoNormalizado);

    const precioInvalido =
        productoForm.precioUnitario !== '' &&
        (Number.isNaN(Number(productoForm.precioUnitario)) || Number(productoForm.precioUnitario) <= 0);

    const stockActualInvalido =
        productoForm.stockActual === '' ||
        Number.isNaN(Number(productoForm.stockActual)) ||
        Number(productoForm.stockActual) < 0;

    const stockMinimoInvalido =
        productoForm.stockMinimo === '' ||
        Number.isNaN(Number(productoForm.stockMinimo)) ||
        Number(productoForm.stockMinimo) < 0;

    const guardarNuevoProducto = async (e) => {
        e.preventDefault();
        if (codigoDuplicado) return;

        const nombreLimpio = productoForm.nombre.trim();
        const precio = Number(productoForm.precioUnitario);
        const stockAct = Number(productoForm.stockActual);
        const stockMin = Number(productoForm.stockMinimo);

        if (!codigoNormalizado || !nombreLimpio) {
            setErrorModal('Completa el código y el nombre del producto.');
            return;
        }
        if (Number.isNaN(precio) || precio <= 0) {
            setErrorModal('El precio unitario debe ser mayor a S/ 0.00.');
            return;
        }
        if (Number.isNaN(stockAct) || stockAct < 0 || Number.isNaN(stockMin) || stockMin < 0) {
            setErrorModal('Las cantidades de stock no pueden ser negativas.');
            return;
        }

        setGuardando(true);
        setErrorModal('');
        try {
            await axiosClient.post('/inventario/productos', {
                codigo: codigoNormalizado,
                nombre: nombreLimpio,
                categoria: productoForm.categoria,
                stockActual: Math.trunc(stockAct),
                stockMinimo: Math.trunc(stockMin),
                precioUnitario: Number(precio.toFixed(2)),
            });
            setModalNuevo(false);
            setProductoForm(PRODUCTO_VACIO);
            ok(`Producto "${nombreLimpio}" (${codigoNormalizado}) agregado al catálogo.`);
            cargarInventario();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    // --- Editar producto ---
    const abrirModalEditar = (producto) => {
        setErrorModal('');
        setModalEditar({
            idProducto: producto.idProducto,
            codigo: producto.codigo || '',
            nombre: producto.nombre || '',
            categoria: CATEGORIAS.includes(producto.categoria) ? producto.categoria : 'Fármaco',
            stockActual: producto.stockActual ?? 0,
            stockMinimo: String(producto.stockMinimo ?? 5),
            precioUnitario: String(Number(producto.precioUnitario ?? 0).toFixed(2)),
        });
    };

    const codigoEditNormalizado = modalEditar ? modalEditar.codigo.trim().toUpperCase() : '';
    const codigoEditDuplicado =
        Boolean(modalEditar && codigoEditNormalizado) &&
        inventario.some((row) => {
            const p = row.producto || row;
            return p.idProducto !== modalEditar.idProducto && p.codigo?.trim().toUpperCase() === codigoEditNormalizado;
        });

    const precioEditInvalido =
        modalEditar &&
        modalEditar.precioUnitario !== '' &&
        (Number.isNaN(Number(modalEditar.precioUnitario)) || Number(modalEditar.precioUnitario) <= 0);

    const stockMinEditInvalido =
        modalEditar &&
        (modalEditar.stockMinimo === '' ||
            Number.isNaN(Number(modalEditar.stockMinimo)) ||
            Number(modalEditar.stockMinimo) < 0);

    const guardarEdicionProducto = async (e) => {
        e.preventDefault();
        if (!modalEditar || codigoEditDuplicado) return;

        const nombreLimpio = modalEditar.nombre.trim();
        const precio = Number(modalEditar.precioUnitario);
        const stockMin = Number(modalEditar.stockMinimo);

        if (!codigoEditNormalizado || !nombreLimpio) {
            setErrorModal('Completa el código y el nombre del producto.');
            return;
        }
        if (Number.isNaN(precio) || precio <= 0) {
            setErrorModal('El precio unitario debe ser mayor a S/ 0.00.');
            return;
        }
        if (Number.isNaN(stockMin) || stockMin < 0) {
            setErrorModal('El stock mínimo no puede ser negativo.');
            return;
        }

        setGuardando(true);
        setErrorModal('');
        try {
            await axiosClient.put(`/inventario/productos/${modalEditar.idProducto}`, {
                codigo: codigoEditNormalizado,
                nombre: nombreLimpio,
                categoria: modalEditar.categoria,
                stockMinimo: Math.trunc(stockMin),
                precioUnitario: Number(precio.toFixed(2)),
            });
            setModalEditar(null);
            ok(`Producto "${nombreLimpio}" (${codigoEditNormalizado}) actualizado correctamente.`);
            cargarInventario();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    // --- Ingreso al Kardex ---
    const abrirModalIngreso = (producto) => {
        setErrorModal('');
        setModalIngreso({
            producto,
            cantidad: '10',
            codigoLote: '',
            fechaVencimiento: '',
        });
    };

    const loteIncompleto =
        modalIngreso && Boolean(modalIngreso.codigoLote.trim()) !== Boolean(modalIngreso.fechaVencimiento);
    const cantidadInvalida = modalIngreso && (!Number(modalIngreso.cantidad) || Number(modalIngreso.cantidad) <= 0);

    const confirmarIngreso = async (e) => {
        e.preventDefault();
        if (!modalIngreso) return;

        const cant = Number(modalIngreso.cantidad);
        if (!cant || cant <= 0) {
            setErrorModal('Ingresa una cantidad mayor a cero para registrar la entrada.');
            return;
        }

        const lote = modalIngreso.codigoLote.trim();
        if (Boolean(lote) !== Boolean(modalIngreso.fechaVencimiento)) {
            setErrorModal('Indica el código de lote y la fecha de vencimiento, o deja ambos vacíos.');
            return;
        }

        setGuardando(true);
        setErrorModal('');
        try {
            await axiosClient.patch(`/inventario/productos/${modalIngreso.producto.idProducto}/ingreso`, null, {
                params: {
                    cantidad: cant,
                    ...(lote ? { codigoLote: lote, fechaVencimiento: modalIngreso.fechaVencimiento } : {}),
                },
            });
            const nombre = modalIngreso.producto.nombre;
            setModalIngreso(null);
            ok(`Entrada de ${cant} unidades de ${nombre} registrada en el Kardex.`);
            cargarInventario();
        } catch (err) {
            setErrorModal(extractError(err));
        } finally {
            setGuardando(false);
        }
    };

    const semaforoDe = (row) => row.semaforo || 'OPTIMO';
    const alertasStock = inventario.filter((r) => semaforoDe(r) !== 'OPTIMO').length;
    const porVencer = inventario.filter((r) => {
        const d = diasParaCaducar(r.proximoVencimiento);
        return d !== null && d <= 30;
    }).length;
    const contar = (f) => (f === 'TODOS' ? inventario.length : inventario.filter((r) => semaforoDe(r) === f).length);

    const filas = inventario.filter((row) => {
        const p = row.producto || row;
        if (filtro !== 'TODOS' && semaforoDe(row) !== filtro) return false;
        const q = busqueda.trim().toLowerCase();
        return !q || `${p.codigo} ${p.nombre} ${p.categoria}`.toLowerCase().includes(q);
    });

    const esPetShop = productoForm.categoria === 'PetShop';

    return (
        <div>
            <PageHeader
                titulo="Inventario de farmacia y PetShop"
                descripcion="Control de existencias, lotes, vencimientos y reposición en el Kardex."
            >
                <span className="badge badge-ok">
                    <span className="material-symbols-outlined" aria-hidden="true">inventory_2</span>
                    Almacén central
                </span>
                <button type="button" className="btn btn-accent btn-sm" onClick={abrirModalNuevo}>
                    <span className="material-symbols-outlined" aria-hidden="true">add_box</span>
                    Nuevo producto
                </button>
            </PageHeader>

            <div className="kpi-strip">
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Productos en catálogo</div>
                        <div className="kpi-value">{inventario.length}</div>
                        <div className="kpi-note">Fármacos, vacunas y PetShop</div>
                    </div>
                    <div className="kpi-badge kpi-badge-purple">
                        <span className="material-symbols-outlined" aria-hidden="true">inventory_2</span>
                    </div>
                </div>
                <div className="kpi-card">
                    <div>
                        <div className="kpi-label">Alertas de stock bajo o crítico</div>
                        <div className={`kpi-value ${alertasStock > 0 ? 'is-warn' : 'is-ok'}`}>{alertasStock}</div>
                        <div className="kpi-note">{alertasStock > 0 ? 'Requieren reposición en el Kardex' : 'Inventario al día'}</div>
                    </div>
                    <div className={`kpi-badge ${alertasStock > 0 ? 'kpi-badge-warn' : 'kpi-badge-mint'}`}>
                        <span className="material-symbols-outlined" aria-hidden="true">
                            {alertasStock > 0 ? 'warning' : 'check_circle'}
                        </span>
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

            <Alerta msg={msg} onCerrar={limpiar} />

            <section className="card" aria-labelledby="titulo-inventario">
                <div className="card-header">
                    <h2 className="card-title" id="titulo-inventario">
                        <span className="card-title-dot" />
                        Catálogo y Kardex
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
                            <th>Acciones</th>
                        </tr>
                        </thead>
                        <tbody>
                        {filas.length === 0 ? (
                            <tr className="is-empty">
                                <td colSpan={7}>
                                    {inventario.length === 0
                                        ? 'Aún no hay productos registrados. Haz clic en "Nuevo producto" para agregar el primero.'
                                        : 'No hay productos que coincidan con el filtro.'}
                                </td>
                            </tr>
                        ) : (
                            filas.map((row) => {
                                const p = row.producto || row;
                                const sem = semaforoDe(row);
                                const dias = diasParaCaducar(row.proximoVencimiento);
                                const minimo = Number(p.stockMinimo) || 0;
                                const pct = Math.min(100, Math.round((Number(p.stockActual) / Math.max(minimo * 2, 1)) * 100));
                                return (
                                    <tr key={p.idProducto}>
                                        <td className="cell-code">{p.codigo}</td>
                                        <td>
                                            <span className="cell-main">{p.nombre}</span>
                                            <span className="cell-sub">{p.categoria}</span>
                                        </td>
                                        <td>
                                            <span className="cell-num">
                                                {p.stockActual} / {p.stockMinimo}
                                            </span>
                                            <span
                                                className={`meter ${sem === 'CRITICO' ? 'is-danger' : sem === 'BAJO' ? 'is-warn' : ''}`}
                                                aria-hidden="true"
                                            >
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
                                        <td>
                                            <span className={`badge ${claseSemaforo(sem)}`}>{etiquetaSemaforo(sem)}</span>
                                        </td>
                                        <td className="cell-actions">
                                            <div className="btn-group">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    onClick={() => abrirModalIngreso(p)}
                                                >
                                                    + Ingreso
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    onClick={() => abrirModalEditar(p)}
                                                >
                                                    Editar
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Modal: Nuevo producto */}
            {modalNuevo && (
                <Modal
                    titulo="Nuevo producto"
                    onCerrar={() => !guardando && setModalNuevo(false)}
                    error={errorModal}
                >
                    <form onSubmit={guardarNuevoProducto}>
                        <div className="grid-form-2">
                            <div className="form-group">
                                <label htmlFor="prod-codigo">Código</label>
                                <input
                                    id="prod-codigo"
                                    className="is-mono"
                                    maxLength={30}
                                    placeholder="Ej: MED-015 o PET-008"
                                    value={productoForm.codigo}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setProductoForm({ ...productoForm, codigo: e.target.value });
                                    }}
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="prod-categoria">Categoría</label>
                                <select
                                    id="prod-categoria"
                                    value={productoForm.categoria}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setProductoForm({ ...productoForm, categoria: e.target.value });
                                    }}
                                >
                                    {CATEGORIAS.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {codigoDuplicado && (
                            <div className="hint hint-danger" role="status" style={{ marginBottom: '0.75rem' }}>
                                <span className="material-symbols-outlined" aria-hidden="true">error</span>
                                Ya existe un producto registrado con el código {codigoNormalizado}.
                            </div>
                        )}

                        <div className="form-group">
                            <label htmlFor="prod-nombre">Nombre del producto</label>
                            <input
                                id="prod-nombre"
                                maxLength={100}
                                placeholder={
                                    esPetShop
                                        ? 'Ej: Pelota mordedora de goma mediana'
                                        : 'Ej: Amoxicilina 500mg · Caja x 10'
                                }
                                value={productoForm.nombre}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setProductoForm({ ...productoForm, nombre: e.target.value });
                                }}
                                required
                            />
                        </div>

                        <div className="grid-form-2">
                            <div className="form-group">
                                <label htmlFor="prod-stock-actual">Stock inicial</label>
                                <input
                                    id="prod-stock-actual"
                                    className="is-mono"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={productoForm.stockActual}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setProductoForm({ ...productoForm, stockActual: e.target.value });
                                    }}
                                    required
                                />
                                {stockActualInvalido && <span className="field-error">Debe ser 0 o mayor.</span>}
                            </div>

                            <div className="form-group">
                                <label htmlFor="prod-stock-minimo">Stock mínimo de alerta</label>
                                <input
                                    id="prod-stock-minimo"
                                    className="is-mono"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={productoForm.stockMinimo}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setProductoForm({ ...productoForm, stockMinimo: e.target.value });
                                    }}
                                    required
                                />
                                {stockMinimoInvalido && <span className="field-error">Debe ser 0 o mayor.</span>}
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="prod-precio">Precio unitario (S/)</label>
                            <input
                                id="prod-precio"
                                className="is-mono"
                                type="number"
                                min="0.01"
                                step="0.01"
                                placeholder="0.00"
                                value={productoForm.precioUnitario}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setProductoForm({ ...productoForm, precioUnitario: e.target.value });
                                }}
                                required
                            />
                            {precioInvalido && <span className="field-error">Ingresa un precio mayor a S/ 0.00.</span>}
                        </div>

                        <div className="hint hint-ok" role="status">
                            <span className="material-symbols-outlined" aria-hidden="true">
                                {esPetShop ? 'toys' : 'event_note'}
                            </span>
                            {esPetShop
                                ? 'Artículo PetShop sin caducidad: se registrará en catálogo sin fecha de vencimiento.'
                                : 'Si este artículo maneja lotes con fecha de vencimiento, podrás registrarlos luego desde «+ Ingreso» en el Kardex.'}
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={guardando}
                                onClick={() => setModalNuevo(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-accent"
                                disabled={
                                    guardando ||
                                    codigoDuplicado ||
                                    precioInvalido ||
                                    stockActualInvalido ||
                                    stockMinimoInvalido
                                }
                            >
                                <span className="material-symbols-outlined" aria-hidden="true">add_box</span>
                                {guardando ? 'Guardando...' : 'Guardar producto'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal: Editar producto */}
            {modalEditar && (
                <Modal
                    titulo={`Editar producto · ${modalEditar.codigo}`}
                    onCerrar={() => !guardando && setModalEditar(null)}
                    error={errorModal}
                >
                    <form onSubmit={guardarEdicionProducto}>
                        <div className="grid-form-2">
                            <div className="form-group">
                                <label htmlFor="edit-prod-codigo">Código</label>
                                <input
                                    id="edit-prod-codigo"
                                    className="is-mono"
                                    maxLength={30}
                                    value={modalEditar.codigo}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setModalEditar({ ...modalEditar, codigo: e.target.value });
                                    }}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="edit-prod-categoria">Categoría</label>
                                <select
                                    id="edit-prod-categoria"
                                    value={modalEditar.categoria}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setModalEditar({ ...modalEditar, categoria: e.target.value });
                                    }}
                                >
                                    {CATEGORIAS.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {codigoEditDuplicado && (
                            <div className="hint hint-danger" role="status" style={{ marginBottom: '0.75rem' }}>
                                <span className="material-symbols-outlined" aria-hidden="true">error</span>
                                Ya existe otro producto con el código {codigoEditNormalizado}.
                            </div>
                        )}

                        <div className="form-group">
                            <label htmlFor="edit-prod-nombre">Nombre del producto</label>
                            <input
                                id="edit-prod-nombre"
                                maxLength={100}
                                value={modalEditar.nombre}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setModalEditar({ ...modalEditar, nombre: e.target.value });
                                }}
                                required
                            />
                        </div>

                        <div className="grid-form-2">
                            <div className="form-group">
                                <label htmlFor="edit-prod-stock-min">Stock mínimo de alerta</label>
                                <input
                                    id="edit-prod-stock-min"
                                    className="is-mono"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={modalEditar.stockMinimo}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setModalEditar({ ...modalEditar, stockMinimo: e.target.value });
                                    }}
                                    required
                                />
                                {stockMinEditInvalido && <span className="field-error">Debe ser 0 o mayor.</span>}
                            </div>

                            <div className="form-group">
                                <label htmlFor="edit-prod-precio">Precio unitario (S/)</label>
                                <input
                                    id="edit-prod-precio"
                                    className="is-mono"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={modalEditar.precioUnitario}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setModalEditar({ ...modalEditar, precioUnitario: e.target.value });
                                    }}
                                    required
                                    autoFocus
                                />
                                {precioEditInvalido && <span className="field-error">Ingresa un precio mayor a S/ 0.00.</span>}
                            </div>
                        </div>

                        <p className="field-hint">
                            Stock actual: <strong className="mono">{modalEditar.stockActual}</strong> unidades (para modificar existencias usa «+ Ingreso» en el Kardex).
                        </p>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={guardando}
                                onClick={() => setModalEditar(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={
                                    guardando ||
                                    codigoEditDuplicado ||
                                    precioEditInvalido ||
                                    stockMinEditInvalido
                                }
                            >
                                {guardando ? 'Guardando...' : 'Guardar cambios'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal: Ingreso al Kardex */}
            {modalIngreso && (
                <Modal
                    titulo={`Ingreso al Kardex · ${modalIngreso.producto.nombre}`}
                    onCerrar={() => !guardando && setModalIngreso(null)}
                    error={errorModal}
                >
                    <form onSubmit={confirmarIngreso}>
                        <p className="card-hint" style={{ marginBottom: '0.9rem' }}>
                            Código <strong className="mono">{modalIngreso.producto.codigo}</strong> · Stock actual:{' '}
                            <strong className="mono">{modalIngreso.producto.stockActual}</strong> (mínimo{' '}
                            <span className="mono">{modalIngreso.producto.stockMinimo}</span>)
                        </p>

                        <div className="form-group">
                            <label htmlFor="kardex-cant">Cantidad a ingresar</label>
                            <input
                                id="kardex-cant"
                                className="is-mono"
                                type="number"
                                min="1"
                                value={modalIngreso.cantidad}
                                onChange={(e) => {
                                    setErrorModal('');
                                    setModalIngreso({ ...modalIngreso, cantidad: e.target.value });
                                }}
                                required
                                autoFocus
                            />
                            {cantidadInvalida && <span className="field-error">Ingresa una cantidad mayor a 0.</span>}
                        </div>

                        <div className="grid-form-2">
                            <div className="form-group">
                                <label htmlFor="kardex-lote">Código de lote (opcional)</label>
                                <input
                                    id="kardex-lote"
                                    className="is-mono"
                                    placeholder="Ej: L-2026-01"
                                    value={modalIngreso.codigoLote}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setModalIngreso({ ...modalIngreso, codigoLote: e.target.value });
                                    }}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="kardex-venc">Fecha de vencimiento</label>
                                <input
                                    id="kardex-venc"
                                    type="date"
                                    value={modalIngreso.fechaVencimiento}
                                    onChange={(e) => {
                                        setErrorModal('');
                                        setModalIngreso({ ...modalIngreso, fechaVencimiento: e.target.value });
                                    }}
                                />
                            </div>
                        </div>

                        {loteIncompleto ? (
                            <div className="hint hint-warn" role="status">
                                <span className="material-symbols-outlined" aria-hidden="true">warning</span>
                                Completa tanto el código de lote como la fecha de vencimiento, o deja ambos campos vacíos.
                            </div>
                        ) : (
                            <p className="field-hint">
                                {modalIngreso.producto.categoria === 'PetShop'
                                    ? 'Producto PetShop (sin caducidad): deja código de lote y vencimiento vacíos.'
                                    : 'Si el producto no maneja lote (por ejemplo, accesorios PetShop), deja lote y vencimiento vacíos.'}
                            </p>
                        )}

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={guardando}
                                onClick={() => setModalIngreso(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-accent"
                                disabled={guardando || cantidadInvalida || loteIncompleto}
                            >
                                {guardando ? 'Registrando...' : 'Registrar ingreso'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}
        </div>
    );
}