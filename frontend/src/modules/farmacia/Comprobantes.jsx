import { useState, useEffect, useMemo } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import PageHeader from '../../components/PageHeader';

const SERVICIOS_RAPIDOS = [
    { id: 'srv-consulta', clave: 'consulta', nombre: 'Consulta Médica General', precio: 50.0 },
    { id: 'srv-vacuna', clave: 'vacuna', nombre: 'Vacunación / Desparasitación', precio: 65.0 },
    { id: 'srv-estetica', clave: 'estética', nombre: 'Estética / Baño Medicado', precio: 45.0 },
];

export default function Comprobantes({ citaInicial = null }) {
    // Catálogos y bandeja
    const [clientes, setClientes] = useState([]);
    const [mascotas, setMascotas] = useState([]);
    const [productos, setProductos] = useState([]);
    const [citasPorCobrar, setCitasPorCobrar] = useState([]);
    const [cargandoDatos, setCargandoDatos] = useState(true);

    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    // Estado del formulario POS
    const [tipoComprobante, setTipoComprobante] = useState('BOLETA');
    const [documento, setDocumento] = useState('');
    const [nombreCliente, setNombreCliente] = useState('');
    const [citaSeleccionadaId, setCitaSeleccionadaId] = useState(null);

    // Selector de producto
    const [productoId, setProductoId] = useState('');
    const [cantidadProd, setCantidadProd] = useState(1);

    // Detalle de comprobante
    const [items, setItems] = useState([]);

    // Estado de emisión
    const [enviando, setEnviando] = useState(false);
    const [comprobanteEmitido, setComprobanteEmitido] = useState(null);

    const mascotaDe = (c, listaMascotas = mascotas) =>
        c.mascota || listaMascotas.find((m) => m.idMascota === c.idMascota);

    const clienteDe = (m, listaClientes = clientes) =>
        m?.cliente || listaClientes.find((cli) => cli.idCliente === m?.idCliente);

    // Cargar una cita atendida hacia el formulario de cobro
    const cargarCitaEnCaja = (cita, listaMascotas = mascotas, listaClientes = clientes) => {
        setComprobanteEmitido(null);
        limpiar();

        const idCita = cita.idCita ?? cita.id;
        setCitaSeleccionadaId(idCita);

        const m = mascotaDe(cita, listaMascotas);
        const cli = clienteDe(m, listaClientes) || cita.cliente;

        const doc = cli?.dni || cli?.ruc || cita.clienteDni || '';
        const nombre =
            cli?.razonSocial ||
            [cli?.nombres, cli?.apellidos].filter(Boolean).join(' ') ||
            cita.clienteNombre ||
            '';

        setTipoComprobante(doc.length === 11 ? 'FACTURA' : 'BOLETA');
        setDocumento(doc);
        setNombreCliente(nombre);

        const servicio = cita.tipoServicio || cita.motivo || 'Consulta Médica';
        const coincide = SERVICIOS_RAPIDOS.find((s) =>
            servicio.toLowerCase().includes(s.clave)
        );

        setItems([
            {
                key: `cita-${idCita}`,
                tipo: 'SERVICIO',
                productoId: null,
                descripcion: `Atención Veterinaria - ${servicio}`,
                cantidad: 1,
                precioUnitario: coincide ? coincide.precio : 50.0,
                stockMax: null,
            },
        ]);
    };

    // Carga inicial de datos desde el backend con axiosClient (incluye token JWT)
    useEffect(() => {
        const cargarCatalogos = async () => {
            setCargandoDatos(true);
            try {
                const [resCitas, resClientes, resMascotas, resProductos] = await Promise.all([
                    axiosClient.get('/recepcion/citas'),
                    axiosClient.get('/recepcion/clientes'),
                    axiosClient.get('/recepcion/mascotas'),
                    axiosClient.get('/inventario/productos'),
                ]);

                const listaClientes = Array.isArray(resClientes.data) ? resClientes.data : [];
                const listaMascotas = Array.isArray(resMascotas.data) ? resMascotas.data : [];
                const listaProductos = Array.isArray(resProductos.data)
                    ? resProductos.data.map((x) => x.producto || x)
                    : [];
                const atendidas = Array.isArray(resCitas.data)
                    ? resCitas.data.filter((c) => (c.estado || '').toUpperCase() === 'ATENDIDA')
                    : [];

                setClientes(listaClientes);
                setMascotas(listaMascotas);
                setProductos(listaProductos);
                setCitasPorCobrar(atendidas);

                if (citaInicial) {
                    cargarCitaEnCaja(citaInicial, listaMascotas, listaClientes);
                } else {
                    const citaGuardada = sessionStorage.getItem('citaParaCobrar');
                    if (citaGuardada) {
                        try {
                            cargarCitaEnCaja(JSON.parse(citaGuardada), listaMascotas, listaClientes);
                        } finally {
                            sessionStorage.removeItem('citaParaCobrar');
                        }
                    }
                }
            } catch (err) {
                mostrarError(extractError(err));
            } finally {
                setCargandoDatos(false);
            }
        };

        cargarCatalogos();
    }, [citaInicial]); // eslint-disable-line react-hooks/exhaustive-deps

    // Autocompletar cliente al ingresar DNI o RUC
    const handleDocumentoChange = (valor) => {
        const limpio = valor.replace(/\D/g, '');
        setDocumento(limpio);

        const coincidencia = clientes.find(
            (c) => (c.dni || c.ruc || c.numeroDocumento) === limpio
        );
        if (coincidencia) {
            const nombreCompleto =
                coincidencia.razonSocial ||
                [coincidencia.nombres, coincidencia.apellidos].filter(Boolean).join(' ') ||
                coincidencia.nombre ||
                '';
            setNombreCliente(nombreCompleto);
        }
    };

    // Añadir servicio rápido
    const agregarServicioRapido = (servicio) => {
        setComprobanteEmitido(null);
        setItems((prev) => {
            const existe = prev.find((i) => i.key === servicio.id);
            if (existe) {
                return prev.map((i) =>
                    i.key === servicio.id ? { ...i, cantidad: i.cantidad + 1 } : i
                );
            }
            return [
                ...prev,
                {
                    key: servicio.id,
                    tipo: 'SERVICIO',
                    productoId: null,
                    descripcion: servicio.nombre,
                    cantidad: 1,
                    precioUnitario: servicio.precio,
                    stockMax: null,
                },
            ];
        });
    };

    // Añadir producto de farmacia validando stock
    const agregarProducto = () => {
        limpiar();
        const prod = productos.find(
            (p) => String(p.idProducto ?? p.id) === String(productoId)
        );
        if (!prod) return;

        const idReal = prod.idProducto ?? prod.id;
        const cant = Math.max(1, Number(cantidadProd) || 1);
        const stockDisponible = Number(prod.stockActual ?? prod.stock ?? 0);
        const precioProd = Number(prod.precioUnitario ?? prod.precioVenta ?? prod.precio ?? 0);

        const yaEnCarrito = items.find((i) => i.key === `prod-${idReal}`);
        const cantidadTotal = (yaEnCarrito ? yaEnCarrito.cantidad : 0) + cant;

        if (stockDisponible <= 0) {
            mostrarError(`Stock insuficiente: ${prod.nombre} no tiene unidades disponibles.`);
            return;
        }

        if (cantidadTotal > stockDisponible) {
            mostrarError(`Stock insuficiente para ${prod.nombre} (disponible: ${stockDisponible}).`);
            return;
        }

        setComprobanteEmitido(null);
        setItems((prev) => {
            if (yaEnCarrito) {
                return prev.map((i) =>
                    i.key === `prod-${idReal}` ? { ...i, cantidad: cantidadTotal } : i
                );
            }
            return [
                ...prev,
                {
                    key: `prod-${idReal}`,
                    tipo: 'PRODUCTO',
                    productoId: idReal,
                    descripcion: prod.nombre,
                    cantidad: cant,
                    precioUnitario: precioProd,
                    stockMax: stockDisponible,
                },
            ];
        });

        setProductoId('');
        setCantidadProd(1);
    };

    const actualizarCantidad = (key, nuevaCant) => {
        const cant = Number(nuevaCant);
        if (cant <= 0) {
            setItems((prev) => prev.filter((i) => i.key !== key));
            return;
        }
        setItems((prev) =>
            prev.map((i) => {
                if (i.key !== key) return i;
                if (i.stockMax !== null && cant > i.stockMax) return i;
                return { ...i, cantidad: cant };
            })
        );
    };

    const actualizarPrecio = (key, nuevoPrecio) => {
        const precio = Math.max(0, Number(nuevoPrecio) || 0);
        setItems((prev) =>
            prev.map((i) => (i.key === key ? { ...i, precioUnitario: precio } : i))
        );
    };

    const eliminarItem = (key) => {
        setItems((prev) => prev.filter((i) => i.key !== key));
    };

    // Cálculo de totales (precios con IGV incluido)
    const { subtotal, igv, total } = useMemo(() => {
        const sumaTotal = items.reduce(
            (acc, item) => acc + item.cantidad * item.precioUnitario,
            0
        );
        const baseImponible = sumaTotal / 1.18;
        const impuesto = sumaTotal - baseImponible;
        return {
            subtotal: baseImponible,
            igv: impuesto,
            total: sumaTotal,
        };
    }, [items]);

    const limpiarFormulario = () => {
        setDocumento('');
        setNombreCliente('');
        setCitaSeleccionadaId(null);
        setItems([]);
        limpiar();
        setComprobanteEmitido(null);
    };

    const handleEmitirComprobante = async (e) => {
        e.preventDefault();
        limpiar();

        if (items.length === 0) {
            mostrarError('Agrega al menos un servicio o producto antes de emitir.');
            return;
        }

        if (tipoComprobante === 'FACTURA' && documento.length !== 11) {
            mostrarError('Para emitir una Factura debes ingresar un RUC válido de 11 dígitos.');
            return;
        }

        if (tipoComprobante === 'BOLETA' && documento && documento.length !== 8) {
            mostrarError('El DNI debe tener 8 dígitos.');
            return;
        }

        try {
            setEnviando(true);
            // Payload alineado con ComprobanteRequest / ItemComprobanteRequest del backend
            const payload = {
                tipoComprobante,
                dniCliente: documento || '00000000',
                nombreCliente: nombreCliente.trim() || 'CLIENTE VARIOS',
                idCita: citaSeleccionadaId,
                items: items.map((item) => ({
                    idProducto: item.productoId,
                    descripcion: item.descripcion,
                    cantidad: item.cantidad,
                    precioUnitario: item.precioUnitario,
                })),
            };

            const { data } = await axiosClient.post('/inventario/comprobantes', payload);

            // El voucher se arma con lo que el backend registró (número correlativo, fecha y totales)
            setComprobanteEmitido({
                tipoComprobante: data.tipoComprobante,
                numero: data.numeroComprobante,
                fecha: new Date(data.fechaEmision).toLocaleString('es-PE'),
                nombreCliente: data.nombreCliente,
                numeroDocumento: data.dniCliente,
                detalles: data.items.map((d) => ({
                    cantidad: d.cantidad,
                    descripcion: d.descripcion,
                    subtotal: Number((d.cantidad * d.precioUnitario).toFixed(2)),
                })),
                subtotal: Number(data.subtotal),
                igv: Number(data.igv),
                total: Number(data.total),
            });

            if (citaSeleccionadaId) {
                setCitasPorCobrar((prev) =>
                    prev.filter((c) => (c.idCita ?? c.id) !== citaSeleccionadaId)
                );
            }

            ok(`${data.tipoComprobante === 'FACTURA' ? 'Factura' : 'Boleta'} ${data.numeroComprobante} emitida correctamente.`);

            // Refresca el stock mostrado en el selector (el comprobante ya quedó emitido)
            try {
                const resProductos = await axiosClient.get('/inventario/productos');
                setProductos(
                    Array.isArray(resProductos.data) ? resProductos.data.map((x) => x.producto || x) : []
                );
            } catch {
                /* el stock se actualizará al recargar la pantalla */
            }

            setItems([]);
            setDocumento('');
            setNombreCliente('');
            setCitaSeleccionadaId(null);
        } catch (err) {
            mostrarError(extractError(err));
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div>
            <PageHeader
                titulo="Caja y facturación"
                descripcion="Emisión de boletas y facturas electrónicas por servicios veterinarios y farmacia."
            >
                <span className="badge badge-ok">
                    <span className="material-symbols-outlined" aria-hidden="true">receipt_long</span>
                    Punto de venta
                </span>
            </PageHeader>

            <Alerta msg={msg} onCerrar={limpiar} />

            <div className="layout layout-7-5 pos-layout">
                {/* COLUMNA IZQUIERDA (7fr): FORMULARIO POS */}
                <section className="card">
                    <div className="card-header">
                        <h2 className="card-title">
                            <span className="card-title-dot" />
                            Emitir comprobante
                        </h2>
                        <div className="seg-tabs" role="tablist" aria-label="Tipo de comprobante">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={tipoComprobante === 'BOLETA'}
                                className="seg-tab"
                                onClick={() => setTipoComprobante('BOLETA')}
                            >
                                Boleta
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={tipoComprobante === 'FACTURA'}
                                className="seg-tab"
                                onClick={() => setTipoComprobante('FACTURA')}
                            >
                                Factura
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleEmitirComprobante}>
                        {/* Datos del cliente */}
                        <div className="form-grid-2">
                            <div className="form-group">
                                <label htmlFor="pos-doc">
                                    {tipoComprobante === 'FACTURA' ? 'RUC (11 dígitos) *' : 'DNI / CE'}
                                </label>
                                <input
                                    id="pos-doc"
                                    className="is-mono"
                                    type="text"
                                    maxLength={tipoComprobante === 'FACTURA' ? 11 : 8}
                                    value={documento}
                                    onChange={(e) => handleDocumentoChange(e.target.value)}
                                    placeholder={
                                        tipoComprobante === 'FACTURA' ? 'Ej. 20601234567' : 'Ej. 72458912'
                                    }
                                    required={tipoComprobante === 'FACTURA'}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="pos-cliente">
                                    {tipoComprobante === 'FACTURA'
                                        ? 'Razón Social *'
                                        : 'Nombre del Cliente'}
                                </label>
                                <input
                                    id="pos-cliente"
                                    type="text"
                                    value={nombreCliente}
                                    onChange={(e) => setNombreCliente(e.target.value)}
                                    placeholder={
                                        tipoComprobante === 'FACTURA'
                                            ? 'Empresa S.A.C.'
                                            : 'Cliente varios'
                                    }
                                    required={tipoComprobante === 'FACTURA'}
                                />
                            </div>
                        </div>

                        {/* Servicios rápidos */}
                        <div className="sub-box">
                            <div className="sub-box-title">
                                <span>Servicios rápidos</span>
                                <span>Agregar en un clic</span>
                            </div>
                            <div className="pos-quick-services">
                                {SERVICIOS_RAPIDOS.map((srv) => (
                                    <button
                                        key={srv.id}
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        onClick={() => agregarServicioRapido(srv)}
                                    >
                                        + {srv.nombre} (S/ {srv.precio.toFixed(2)})
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Selector de productos de farmacia */}
                        <div className="sub-box">
                            <div className="sub-box-title">
                                <span>Agregar producto de farmacia</span>
                                <span>{productos.length} en catálogo</span>
                            </div>
                            <div className="pos-product-bar">
                                <select
                                    aria-label="Seleccionar producto del inventario"
                                    value={productoId}
                                    onChange={(e) => setProductoId(e.target.value)}
                                >
                                    <option value="">Seleccionar producto del inventario...</option>
                                    {productos.map((prod) => {
                                        const id = prod.idProducto ?? prod.id;
                                        const stock = Number(prod.stockActual ?? prod.stock ?? 0);
                                        const precio = Number(
                                            prod.precioUnitario ?? prod.precioVenta ?? prod.precio ?? 0
                                        );
                                        return (
                                            <option key={id} value={id} disabled={stock <= 0}>
                                                {prod.nombre} — S/ {precio.toFixed(2)} (
                                                {stock <= 0 ? 'sin stock' : `stock: ${stock}`})
                                            </option>
                                        );
                                    })}
                                </select>

                                <input
                                    type="number"
                                    min="1"
                                    className="is-mono"
                                    value={cantidadProd}
                                    onChange={(e) => setCantidadProd(e.target.value)}
                                    aria-label="Cantidad"
                                />

                                <button
                                    type="button"
                                    className="btn btn-outline"
                                    onClick={agregarProducto}
                                    disabled={!productoId}
                                >
                                    + Agregar
                                </button>
                            </div>
                        </div>

                        {/* Tabla de ítems agregados */}
                        <div className="table-wrap pos-items-table">
                            <table>
                                <thead>
                                <tr>
                                    <th>Concepto</th>
                                    <th style={{ width: '90px' }}>Cant.</th>
                                    <th style={{ width: '115px' }}>P. Unit.</th>
                                    <th style={{ width: '105px' }}>Importe</th>
                                    <th style={{ width: '52px' }}></th>
                                </tr>
                                </thead>
                                <tbody>
                                {items.length === 0 ? (
                                    <tr className="is-empty">
                                        <td colSpan={5}>
                                            Selecciona una cita atendida, un servicio rápido o un producto.
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((item) => (
                                        <tr key={item.key}>
                                            <td>
                                                <span className="cell-main">{item.descripcion}</span>
                                                <span
                                                    className={`badge ${
                                                        item.tipo === 'SERVICIO'
                                                            ? 'badge-info'
                                                            : 'badge-ok'
                                                    }`}
                                                >
                                                        {item.tipo === 'SERVICIO' ? 'Servicio' : 'Farmacia'}
                                                    </span>
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={item.stockMax || undefined}
                                                    value={item.cantidad}
                                                    onChange={(e) =>
                                                        actualizarCantidad(item.key, e.target.value)
                                                    }
                                                    className="table-input is-mono"
                                                />
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    step="0.50"
                                                    min="0"
                                                    value={item.precioUnitario}
                                                    onChange={(e) =>
                                                        actualizarPrecio(item.key, e.target.value)
                                                    }
                                                    className="table-input is-mono"
                                                />
                                            </td>
                                            <td className="cell-num">
                                                S/ {(item.cantidad * item.precioUnitario).toFixed(2)}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="btn btn-danger-outline btn-sm"
                                                    onClick={() => eliminarItem(item.key)}
                                                    title="Quitar"
                                                >
                                                    ✕
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                                </tbody>
                            </table>
                        </div>

                        {/* Desglose y acciones */}
                        <div className="pos-footer">
                            <div className="pos-totals">
                                <div className="pos-total-row">
                                    <span>Op. Gravada:</span>
                                    <span className="mono">S/ {subtotal.toFixed(2)}</span>
                                </div>
                                <div className="pos-total-row">
                                    <span>IGV (18%):</span>
                                    <span className="mono">S/ {igv.toFixed(2)}</span>
                                </div>
                                <div className="pos-total-row pos-grand-total">
                                    <span>Total a Pagar:</span>
                                    <span className="mono">S/ {total.toFixed(2)}</span>
                                </div>
                            </div>

                            <div className="pos-actions">
                                <button
                                    type="button"
                                    className="btn btn-outline"
                                    onClick={limpiarFormulario}
                                    disabled={enviando}
                                >
                                    Limpiar
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-accent"
                                    disabled={enviando || items.length === 0}
                                >
                                    <span className="material-symbols-outlined" aria-hidden="true">
                                        receipt_long
                                    </span>
                                    {enviando
                                        ? 'Emitiendo...'
                                        : `Emitir ${tipoComprobante === 'FACTURA' ? 'Factura' : 'Boleta'}`}
                                </button>
                            </div>
                        </div>
                    </form>
                </section>

                {/* COLUMNA DERECHA (5fr): CITAS POR COBRAR + VISTA PREVIA / VOUCHER */}
                <div className="pos-side-column">
                    {/* Panel Superior: Bandeja de citas atendidas */}
                    <section className="card" style={{ marginBottom: 0 }}>
                        <div className="card-header">
                            <h2 className="card-title">
                                <span className="card-title-dot is-accent" />
                                Citas por cobrar
                            </h2>
                            <span className="badge badge-info">{citasPorCobrar.length}</span>
                        </div>

                        {cargandoDatos ? (
                            <p className="card-hint">Cargando atenciones...</p>
                        ) : citasPorCobrar.length === 0 ? (
                            <p className="card-hint">
                                No hay citas atendidas pendientes de cobro.
                            </p>
                        ) : (
                            <div className="pos-citas-list">
                                {citasPorCobrar.map((cita) => {
                                    const idCita = cita.idCita ?? cita.id;
                                    const activa = citaSeleccionadaId === idCita;
                                    const m = mascotaDe(cita);
                                    const cli = clienteDe(m) || cita.cliente;
                                    const nombreMascota =
                                        m?.nombre || cita.mascotaNombre || `Mascota #${cita.idMascota}`;
                                    const dueno =
                                        [cli?.nombres, cli?.apellidos].filter(Boolean).join(' ') ||
                                        cita.clienteNombre ||
                                        'Propietario';

                                    return (
                                        <div
                                            key={idCita}
                                            className={`pos-cita-item ${activa ? 'selected' : ''}`}
                                            onClick={() => cargarCitaEnCaja(cita)}
                                        >
                                            <div>
                                                <span className="cell-main">
                                                    {nombreMascota} — {dueno}
                                                </span>
                                                <span className="cell-sub">
                                                    Turno #{idCita} · {cita.tipoServicio || cita.motivo || 'Consulta'}
                                                </span>
                                            </div>
                                            <button type="button" className="btn btn-outline btn-sm">
                                                {activa ? 'Cargada' : 'Cobrar'}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {/* Panel Inferior: Voucher emitido o Vista previa en vivo */}
                    <section className="card" style={{ marginBottom: 0 }}>
                        <div className="card-header">
                            <h2 className="card-title">
                                <span className="card-title-dot" />
                                {comprobanteEmitido ? 'Comprobante emitido' : 'Vista previa de ticket'}
                            </h2>
                            {comprobanteEmitido && (
                                <span className="badge badge-ok">Emitido</span>
                            )}
                        </div>

                        {comprobanteEmitido ? (
                            <div className="voucher-preview emitido">
                                <div className="voucher-header">
                                    <strong>ARISTOCAT VETERINARIA</strong>
                                    <span>{comprobanteEmitido.tipoComprobante} ELECTRÓNICA</span>
                                    <code className="mono">{comprobanteEmitido.numero}</code>
                                    <small>{comprobanteEmitido.fecha}</small>
                                </div>

                                <div className="voucher-client">
                                    <div>
                                        <strong>Cliente:</strong> {comprobanteEmitido.nombreCliente}
                                    </div>
                                    <div>
                                        <strong>Doc.:</strong> {comprobanteEmitido.numeroDocumento}
                                    </div>
                                </div>

                                <ul className="voucher-items">
                                    {comprobanteEmitido.detalles.map((d, idx) => (
                                        <li key={idx}>
                                            <span>
                                                {d.cantidad}x {d.descripcion}
                                            </span>
                                            <span className="mono">S/ {d.subtotal.toFixed(2)}</span>
                                        </li>
                                    ))}
                                </ul>

                                <div className="voucher-totals">
                                    <div>
                                        <span>Subtotal:</span>
                                        <span className="mono">S/ {comprobanteEmitido.subtotal.toFixed(2)}</span>
                                    </div>
                                    <div>
                                        <span>IGV (18%):</span>
                                        <span className="mono">S/ {comprobanteEmitido.igv.toFixed(2)}</span>
                                    </div>
                                    <div className="voucher-total-final">
                                        <span>TOTAL:</span>
                                        <span className="mono">S/ {comprobanteEmitido.total.toFixed(2)}</span>
                                    </div>
                                </div>

                                <div className="voucher-actions">
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        onClick={() => window.print()}
                                    >
                                        Imprimir
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => setComprobanteEmitido(null)}
                                    >
                                        Nuevo cobro
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="voucher-preview borrador">
                                <div className="voucher-header">
                                    <strong>ARISTOCAT VETERINARIA</strong>
                                    <span>{tipoComprobante} DE VENTA</span>
                                </div>

                                <div className="voucher-client">
                                    <div>
                                        <strong>Cliente:</strong> {nombreCliente || 'CLIENTE VARIOS'}
                                    </div>
                                    <div>
                                        <strong>{tipoComprobante === 'FACTURA' ? 'RUC' : 'DNI'}:</strong>{' '}
                                        {documento || '--------'}
                                    </div>
                                </div>

                                <ul className="voucher-items">
                                    {items.length === 0 ? (
                                        <li className="cell-sub">Sin ítems agregados aún</li>
                                    ) : (
                                        items.map((item) => (
                                            <li key={item.key}>
                                                <span>
                                                    {item.cantidad}x {item.descripcion}
                                                </span>
                                                <span className="mono">
                                                    S/ {(item.cantidad * item.precioUnitario).toFixed(2)}
                                                </span>
                                            </li>
                                        ))
                                    )}
                                </ul>

                                <div className="voucher-totals">
                                    <div>
                                        <span>Op. Gravada:</span>
                                        <span className="mono">S/ {subtotal.toFixed(2)}</span>
                                    </div>
                                    <div>
                                        <span>IGV (18%):</span>
                                        <span className="mono">S/ {igv.toFixed(2)}</span>
                                    </div>
                                    <div className="voucher-total-final">
                                        <span>TOTAL:</span>
                                        <span className="mono">S/ {total.toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}