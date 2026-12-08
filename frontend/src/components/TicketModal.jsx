function formatearFechaTicket(valor) {
    if (!valor) return '-';
    const d = new Date(valor);
    if (Number.isNaN(d.getTime())) return String(valor);
    return d.toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
    });
}

export default function TicketModal({ comprobante, esReimpresion = false, onClose }) {
    if (!comprobante) return null;

    const items = comprobante.detalles || comprobante.items || [];
    const total = Number(comprobante.total || 0);
    const opGravada =
        comprobante.subtotal != null ? Number(comprobante.subtotal) : total / 1.18;
    const igv = comprobante.igv != null ? Number(comprobante.igv) : total - opGravada;

    const tipo = (comprobante.tipoComprobante || comprobante.tipo || 'BOLETA').toUpperCase();
    const esFactura = tipo === 'FACTURA';
    const tituloDoc = esFactura ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA';
    const numeroDoc =
        comprobante.numeroComprobante || comprobante.numero || comprobante.correlativo || 'B001-00000001';
    const cliente =
        comprobante.clienteNombre || comprobante.nombreCliente || comprobante.cliente || 'Cliente General';
    const documento =
        comprobante.documentoCliente || comprobante.numeroDocumento || comprobante.documento || '-';
    const citaRef = comprobante.idCita || comprobante.citaId;

    return (
        <div
            className="ticket-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Vista previa del comprobante"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="ticket-modal-card">
                <div className="ticket-modal-header no-print">
                    <div>
                        <h3 className="ticket-modal-title">
                            {esReimpresion ? 'Reimpresión de comprobante' : 'Comprobante emitido'}
                        </h3>
                        <span className="ticket-modal-subtitle">Formato ticket térmico 80mm</span>
                    </div>
                    <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        aria-label="Cerrar vista previa"
                        onClick={onClose}
                    >
                        <span className="material-symbols-outlined" aria-hidden="true">close</span>
                    </button>
                </div>

                <div className="ticket-modal-body">
                    <div id="zona-impresion-ticket" className="ticket-80mm">
                        <div className="ticket-center">
                            <div className="ticket-brand">CLÍNICA VETERINARIA ARISTOCAT</div>
                            <div>RUC: 20601234567</div>
                            <div>Av. Universitaria / Antúnez de Mayolo</div>
                            <div>Los Olivos · Lima Norte</div>
                        </div>

                        {esReimpresion && (
                            <div className="ticket-reprint-banner">
                                *** COPIA / REIMPRESIÓN ***
                            </div>
                        )}

                        <hr className="ticket-linea" />

                        <div className="ticket-center">
                            <strong>{tituloDoc}</strong>
                            <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>
                                {numeroDoc}
                            </div>
                        </div>

                        <hr className="ticket-linea" />

                        <div className="ticket-meta">
                            <div><strong>Fecha:</strong> {formatearFechaTicket(comprobante.fechaEmision || comprobante.fecha)}</div>
                            <div><strong>Cliente:</strong> {cliente}</div>
                            <div><strong>{esFactura ? 'RUC:' : 'DNI:'}</strong> {documento}</div>
                            {citaRef && <div><strong>Ref.:</strong> Cita #{citaRef}</div>}
                            {comprobante.metodoPago && <div><strong>Pago:</strong> {comprobante.metodoPago}</div>}
                        </div>

                        <hr className="ticket-linea" />

                        <table className="ticket-table">
                            <thead>
                            <tr>
                                <th style={{ textAlign: 'left', width: '36px' }}>CANT</th>
                                <th style={{ textAlign: 'left' }}>DESCRIPCIÓN</th>
                                <th style={{ textAlign: 'right' }}>TOTAL</th>
                            </tr>
                            </thead>
                            <tbody>
                            {items.map((item, idx) => {
                                const cant = Number(item.cantidad || 1);
                                const pUnit = Number(item.precioUnitario ?? item.precio ?? 0);
                                const sub = Number(item.subtotal ?? cant * pUnit);
                                return (
                                    <tr key={item.idDetalle || item.id || idx}>
                                        <td style={{ verticalAlign: 'top' }}>{cant}</td>
                                        <td style={{ verticalAlign: 'top', paddingRight: '4px' }}>
                                            {item.descripcion || item.nombre}
                                        </td>
                                        <td style={{ verticalAlign: 'top', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                            {sub.toFixed(2)}
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>

                        <hr className="ticket-linea" />

                        <div className="ticket-totales">
                            <div className="ticket-total-row">
                                <span>OP. GRAVADA:</span>
                                <span>S/ {opGravada.toFixed(2)}</span>
                            </div>
                            <div className="ticket-total-row">
                                <span>IGV (18%):</span>
                                <span>S/ {igv.toFixed(2)}</span>
                            </div>
                            <div className="ticket-total-final">
                                <span>TOTAL A PAGAR:</span>
                                <span>S/ {total.toFixed(2)}</span>
                            </div>
                        </div>

                        <hr className="ticket-linea" />

                        <div className="ticket-foot-note">
                            <div>Representación impresa del comprobante</div>
                            <div style={{ fontWeight: 700, marginTop: '4px' }}>¡Gracias por su preferencia!</div>
                        </div>
                    </div>
                </div>

                <div className="ticket-modal-footer no-print">
                    <button type="button" className="btn btn-outline" onClick={onClose}>
                        Cerrar
                    </button>
                    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                        <span className="material-symbols-outlined" aria-hidden="true">print</span>
                        Imprimir / Guardar PDF
                    </button>
                </div>
            </div>
        </div>
    );
}