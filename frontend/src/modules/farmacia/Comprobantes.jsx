import { useState, useEffect, useMemo } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import TicketModal from '../../components/TicketModal';

function formatearFechaHora(valor) {
    if (!valor) return '—';
    const d = new Date(valor);
    if (Number.isNaN(d.getTime())) return String(valor);
    return d.toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
    });
}

function precioReferencialServicio(servicio = '') {
    if (/vacuna|desparasit/i.test(servicio)) return 65.0;
    if (/est[eé]tica|baño|grooming/i.test(servicio)) return 45.0;
    return 50.0;
}

export default function Comprobantes({ citaInicial = null }) {
    // Catálogos y bandeja
    const [clientes, setClientes] = useState([]);
    const [mascotas, setMascotas] = useState([]);
    const [productos, setProductos] = useState([]);
    const [citas, setCitas] = useState([]);
    const [historial, setHistorial] = useState([]);
    const [endpointComprobantes, setEndpointComprobantes] = useState('/inventario/comprobantes');
    const [cargandoDatos, setCargandoDatos] = useState(true);

    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    // Estado del formulario POS
    const [tipoComprobante, setTipoComprobante] = useState('BOLETA');
    const [documento, setDocumento] = useState('');
    const [nombreCliente, setNombreCliente] = useState('');
    const [citaSeleccionadaId, setCitaSeleccionadaId] = useState(null);

    // Selector de producto del inventario
    const [productoId, setProductoId] = useState('');
    const [cantidadProd, setCantidadProd] = useState(1);

    // Detalle de comprobante
    const [items, setItems] = useState([]);

    // Estado de emisión y modales
    const [enviando, setEnviando] = useState(false);
    const [modalHistorial, setModalHistorial] = useState(false);
    const [busquedaHistorial, setBusquedaHistorial] = useState('');
    const [detalleSeleccionado, setDetalleSeleccionado] = useState(null);
    const [ticketActivo, setTicketActivo] = useState(null);
    const [esReimpresion, setEsReimpresion] = useState(false);

    const mascotaDe = (c, listaMascotas = mascotas) =>
        c.mascota || listaMascotas.find((m) => m.idMascota === c.idMascota);

    const clienteDe = (m, listaClientes = clientes) =>
        m?.cliente || listaClientes.find((cli) => cli.idCliente === m?.idCliente);

    const obtenerHistorial = async () => {
        const rutas = ['/inventario/comprobantes', '/caja/comprobantes', '/farmacia/comprobantes'];
        for (const ruta of rutas) {
            try {
                const { data } = await axiosClient.get(ruta);
                setEndpointComprobantes(ruta);
                setHistorial(Array.isArray(data) ? data : []);
                return;
            } catch (err) {
                if (err?.response?.status !== 404) throw err;
            }
        }
    };

    // Cargar una cita atendida + sus medicamentos recetados hacia el formulario de cobro
    const cargarCitaEnCaja = async (
        cita,
        listaMascotas = mascotas,
        listaClientes = clientes,
        listaProductos = productos
    ) => {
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

        const nuevosItems = [
            {
                key: `cita-${idCita}`,
                tipo: 'SERVICIO',
                productoId: null,
                descripcion: `Atención Veterinaria - ${servicio}`,
                cantidad: 1,
                precioUnitario: precioReferencialServicio(servicio),
                stockMax: null,
            },
        ];

        try {
            const { data: recetaData } = await axiosClient.get(`/clinica/recetas/cita/${idCita}`);
            const detallesReceta = recetaData?.items || [];
            const advertenciasStock = [];

            detallesReceta.forEach((det) => {
                const idProd = det.idProducto;
                if (!idProd) return;

                const prodCatalogo = listaProductos.find(
                    (p) => String(p.idProducto ?? p.id) === String(idProd)
                );
                if (!prodCatalogo) return;

                const stockDisponible = Number(prodCatalogo.stockActual ?? prodCatalogo.stock ?? 0);
                const cantSolicitada = Math.max(1, Number(det.cantidad) || 1);
                const precioProd = Number(
                    prodCatalogo.precioUnitario ?? prodCatalogo.precioVenta ?? prodCatalogo.precio ?? 0
                );

                if (stockDisponible <= 0) {
                    advertenciasStock.push(`${prodCatalogo.nombre} (sin stock)`);
                    return;
                }

                nuevosItems.push({
                    key: `prod-${idProd}`,
                    tipo: 'PRODUCTO',
                    productoId: idProd,
                    descripcion: prodCatalogo.nombre,
                    cantidad: Math.min(cantSolicitada, stockDisponible),
                    precioUnitario: precioProd,
                    stockMax: stockDisponible,
                });

                if (cantSolicitada > stockDisponible) {
                    advertenciasStock.push(
                        `${prodCatalogo.nombre} (recetado: ${cantSolicitada}, disponible: ${stockDisponible})`
                    );
                }
            });

            if (advertenciasStock.length > 0) {
                mostrarError(`Revisa el stock de la receta: ${advertenciasStock.join(', ')}.`);
            }
        } catch (err) {
            if (err?.response?.status !== 400 && err?.response?.status !== 404) {
                mostrarError(extractError(err));
            }
        }

        setItems(nuevosItems);
    };

    // Carga inicial de datos desde el backend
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
                const listaCitas = Array.isArray(resCitas.data) ? resCitas.data : [];

                setClientes(listaClientes);
                setMascotas(listaMascotas);
                setProductos(listaProductos);
                setCitas(listaCitas);

                await obtenerHistorial();

                if (citaInicial) {
                    await cargarCitaEnCaja(citaInicial, listaMascotas, listaClientes, listaProductos);
                } else {
                    const citaGuardada = sessionStorage.getItem('citaParaCobrar');
                    if (citaGuardada) {
                        try {
                            await cargarCitaEnCaja(
                                JSON.parse(citaGuardada),
                                listaMascotas,
                                listaClientes,
                                listaProductos
                            );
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

    // Citas atendidas que aún no tienen comprobante emitido
    const citasPorCobrar = useMemo(() => {
        const citasYaCobradas = new Set(
            historial
                .map((h) => h.idCita ?? h.citaId ?? h.cita?.idCita)
                .filter((id) => id != null)
                .map(String)
        );
        return citas.filter((c) => {
            const idCita = c.idCita ?? c.id;
            return (
                (c.estado || '').toUpperCase() === 'ATENDIDA' &&
                !citasYaCobradas.has(String(idCita))
            );
        });
    }, [citas, historial]);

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

    // Añadir producto/ítem del inventario validando stock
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

    const eliminarItem = (key) => {
        if (String(key).startsWith('cita-')) {
            setCitaSeleccionadaId(null);
        }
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
    };

    // Cierra el modal del historial antes de abrir el ticket térmico 80mm
    const abrirTicketDesdeHistorial = (comprobante) => {
        setModalHistorial(false);
        setEsReimpresion(true);
        setTicketActivo(comprobante);
    };

    const handleEmitirComprobante = async (e) => {
        e.preventDefault();
        limpiar();

        if (items.length === 0) {
            mostrarError('Agrega al menos una cita atendida o un producto antes de emitir.');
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

        const docFinal = documento || '00000000';
        const clienteFinal = nombreCliente.trim() || 'CLIENTE VARIOS';

        const detallesPayload = items.map((item) => ({
            idProducto: item.productoId,
            descripcion: item.descripcion,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
            subtotal: Number((item.cantidad * item.precioUnitario).toFixed(2)),
        }));

        const payload = {
            tipoComprobante,
            dniCliente: docFinal,
            documentoCliente: docFinal,
            nombreCliente: clienteFinal,
            clienteNombre: clienteFinal,
            idCita: citaSeleccionadaId,
            subtotal: Number(subtotal.toFixed(2)),
            igv: Number(igv.toFixed(2)),
            total: Number(total.toFixed(2)),
            items: detallesPayload,
            detalles: detallesPayload,
        };

        try {
            setEnviando(true);
            const { data } = await axiosClient.post(endpointComprobantes, payload);

            const ticketGenerado = {
                ...payload,
                ...data,
                numeroDocumento: data?.dniCliente || data?.documentoCliente || docFinal,
                fechaEmision: data?.fechaEmision || data?.fecha || new Date().toISOString(),
            };

            ok(
                `${ticketGenerado.tipoComprobante === 'FACTURA' ? 'Factura' : 'Boleta'} ${
                    ticketGenerado.numeroComprobante || ticketGenerado.numero || ''
                } emitida correctamente.`
            );

            setEsReimpresion(false);
            setTicketActivo(ticketGenerado);

            // Refresca productos e historial en segundo plano
            try {
                const [resProductos] = await Promise.all([
                    axiosClient.get('/inventario/productos'),
                    obtenerHistorial(),
                ]);
                setProductos(
                    Array.isArray(resProductos.data)
                        ? resProductos.data.map((x) => x.producto || x)
                        : []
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

    const historialFiltrado = useMemo(() => {
        const q = busquedaHistorial.trim().toLowerCase();
        if (!q) return historial;
        return historial.filter((comp) => {
            const num = (comp.numeroComprobante || comp.numero || '').toLowerCase();
            const cli = (comp.clienteNombre || comp.nombreCliente || comp.cliente || '').toLowerCase();
            const doc = (comp.documentoCliente || comp.dniCliente || comp.documento || '').toLowerCase();
            return num.includes(q) || cli.includes(q) || doc.includes(q);
        });
    }, [historial, busquedaHistorial]);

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
                <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                        setDetalleSeleccionado(null);
                        setModalHistorial(true);
                    }}
                >
                    <span className="material-symbols-outlined" aria-hidden="true">history</span>
                    Historial emitidos ({historial.length})
                </button>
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
                        <div
                            className="seg-tabs"
                            style={{ marginBottom: 0 }}
                            role="tablist"
                            aria-label="Tipo de comprobante"
                        >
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
                                    inputMode="numeric"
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

                        {/* Selector de productos del inventario */}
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
                                    <th style={{ width: '105px' }}>P. Unit.</th>
                                    <th style={{ width: '105px' }}>Importe</th>
                                    <th style={{ width: '52px' }}></th>
                                </tr>
                                </thead>
                                <tbody>
                                {items.length === 0 ? (
                                    <tr className="is-empty">
                                        <td colSpan={5}>
                                            Selecciona una cita atendida o un producto del inventario.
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
                                            <td className="cell-num">
                                                S/ {Number(item.precioUnitario).toFixed(2)}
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

                {/* COLUMNA DERECHA (5fr): CITAS POR COBRAR */}
                <div className="pos-side-column">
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
                </div>
            </div>

            {/* MODAL ENSANCHADO (xl): Historial de comprobantes emitidos */}
            {modalHistorial && (
                <Modal
                    titulo="Historial de comprobantes emitidos"
                    onCerrar={() => setModalHistorial(false)}
                    xl
                >
                    <div className="toolbar">
                        <div className="input-icon">
                            <span className="material-symbols-outlined" aria-hidden="true">search</span>
                            <input
                                type="search"
                                placeholder="Buscar por número (ej. B001-00000001) o nombre de cliente..."
                                value={busquedaHistorial}
                                onChange={(e) => setBusquedaHistorial(e.target.value)}
                                autoFocus
                            />
                        </div>
                    </div>

                    <div className="table-wrap">
                        <table>
                            <thead>
                            <tr>
                                <th>Número</th>
                                <th>Tipo</th>
                                <th>Fecha</th>
                                <th>Cliente</th>
                                <th>Documento</th>
                                <th>Total</th>
                                <th>Acciones</th>
                            </tr>
                            </thead>
                            <tbody>
                            {historialFiltrado.length === 0 ? (
                                <tr className="is-empty">
                                    <td colSpan={7}>
                                        {historial.length === 0
                                            ? 'Aún no se han emitido comprobantes.'
                                            : 'Ningún comprobante coincide con la búsqueda.'}
                                    </td>
                                </tr>
                            ) : (
                                historialFiltrado.map((comp, idx) => {
                                    const num = comp.numeroComprobante || comp.numero || `COMP-${idx + 1}`;
                                    const tipo = (comp.tipoComprobante || comp.tipo || 'BOLETA').toUpperCase();
                                    const citaId = comp.idCita ?? comp.citaId ?? comp.cita?.idCita;
                                    return (
                                        <tr
                                            key={comp.idComprobante || comp.id || num}
                                            style={{ cursor: 'pointer' }}
                                            onClick={() =>
                                                setDetalleSeleccionado(
                                                    detalleSeleccionado === comp ? null : comp
                                                )
                                            }
                                        >
                                            <td className="cell-code">{num}</td>
                                            <td>
                                                <span className={`badge ${tipo === 'FACTURA' ? 'badge-info' : 'badge-ok'}`}>
                                                    {tipo}
                                                </span>
                                            </td>
                                            <td className="cell-num">
                                                {formatearFechaHora(comp.fechaEmision || comp.fecha)}
                                            </td>
                                            <td>
                                                <span className="cell-main">
                                                    {comp.clienteNombre || comp.nombreCliente || comp.cliente || 'Cliente General'}
                                                </span>
                                                {citaId && <span className="cell-sub">Cita #{citaId}</span>}
                                            </td>
                                            <td className="cell-num">
                                                {comp.documentoCliente || comp.dniCliente || comp.documento || '—'}
                                            </td>
                                            <td className="cell-num">
                                                <strong>S/ {Number(comp.total || 0).toFixed(2)}</strong>
                                            </td>
                                            <td className="cell-actions">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        abrirTicketDesdeHistorial(comp);
                                                    }}
                                                >
                                                    <span className="material-symbols-outlined" aria-hidden="true">print</span>
                                                    Reimprimir
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                            </tbody>
                        </table>
                    </div>

                    {detalleSeleccionado ? (
                        <div className="voucher-box">
                            <div className="card-header" style={{ marginBottom: '0.6rem' }}>
                                <span className="voucher-title">
                                    Desglose de {detalleSeleccionado.numeroComprobante || detalleSeleccionado.numero}
                                </span>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => abrirTicketDesdeHistorial(detalleSeleccionado)}
                                >
                                    <span className="material-symbols-outlined" aria-hidden="true">print</span>
                                    Ver ticket 80mm / Imprimir
                                </button>
                            </div>
                            <ul className="voucher-items">
                                {(detalleSeleccionado.detalles || detalleSeleccionado.items || []).map((d, i) => (
                                    <li key={d.idDetalle || i}>
                                        <span>{d.cantidad}x {d.descripcion}</span>
                                        <span className="mono">
                                            S/ {Number(d.subtotal ?? Number(d.cantidad) * Number(d.precioUnitario || 0)).toFixed(2)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <p className="card-hint" style={{ marginTop: '0.85rem' }}>
                            Haz clic sobre un comprobante de la lista para ver sus ítems y desglose de importes.
                        </p>
                    )}

                    <div className="modal-actions">
                        <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => setModalHistorial(false)}
                        >
                            Cerrar
                        </button>
                    </div>
                </Modal>
            )}

            {/* Modal de Ticket térmico 80mm */}
            <TicketModal
                comprobante={ticketActivo}
                esReimpresion={esReimpresion}
                onClose={() => setTicketActivo(null)}
            />
        </div>
    );
}