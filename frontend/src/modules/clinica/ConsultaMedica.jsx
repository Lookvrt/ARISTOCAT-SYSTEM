import { useState, useEffect, useCallback } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';
import Alerta, { useMensaje } from '../../components/Alerta';
import ColaPacientes from '../../components/ColaPacientes';
import ConstantesVitales from '../../components/ConstantesVitales';
import PageHeader from '../../components/PageHeader';

const ATENCION_VACIA = { idMascota: '', idCita: '', anamnesis: '', diagnostico: '', tratamiento: '', indicacionesReceta: '' };
const MED_VACIO = { idProducto: '', cantidad: 1, dosis: '', frecuencia: '', dias: 3 };
const esEstetica = (c) => /est[eé]tica|baño|grooming/i.test(c.tipoServicio || '');

export default function ConsultaMedica({ triajes = {} }) {
    const [citas, setCitas] = useState([]);
    const [mascotas, setMascotas] = useState([]);
    const [productos, setProductos] = useState([]);
    const [historia, setHistoria] = useState(null);
    const [triajeRemoto, setTriajeRemoto] = useState(null);
    const { msg, ok, error: mostrarError, limpiar } = useMensaje();

    const [atencionForm, setAtencionForm] = useState(ATENCION_VACIA);
    const [detallesReceta, setDetallesReceta] = useState([]);
    const [itemMed, setItemMed] = useState(MED_VACIO);

    const cargarDatos = useCallback(async (silencioso = false) => {
        try {
            const [resC, resM, resP] = await Promise.all([
                axiosClient.get('/recepcion/citas'),
                axiosClient.get('/recepcion/mascotas'),
                axiosClient.get('/inventario/productos'),
            ]);
            setCitas(resC.data);
            setMascotas(resM.data);
            setProductos(resP.data.map((x) => x.producto || x));
        } catch (err) {
            if (!silencioso) mostrarError(extractError(err));
        }
    }, [mostrarError]);

    useEffect(() => {
        cargarDatos();
        const intervalo = setInterval(() => {
            if (document.visibilityState === 'visible') cargarDatos(true);
        }, 12000);
        const alVolver = () => {
            if (document.visibilityState === 'visible') cargarDatos(true);
        };
        document.addEventListener('visibilitychange', alVolver);
        return () => {
            clearInterval(intervalo);
            document.removeEventListener('visibilitychange', alVolver);
        };
    }, [cargarDatos]);

    useEffect(() => {
        if (!atencionForm.idCita) return;
        const sigueEnAtencion = citas.some(
            (c) => String(c.idCita) === String(atencionForm.idCita) && c.estado === 'En Atención' && !esEstetica(c)
        );
        if (!sigueEnAtencion) {
            setAtencionForm((f) => ({ ...f, idCita: '' }));
        }
    }, [citas, atencionForm.idCita]);

    const idMascotaDe = (c) => c.mascota?.idMascota ?? c.idMascota;
    const mascotaDe = (c) => c.mascota || mascotas.find((m) => m.idMascota === c.idMascota);
    const citasPendientes = citas.filter((c) => c.estado === 'En Atención' && !esEstetica(c));
    const listosIds = citasPendientes.map((c) => c.idCita);

    const verHistoria = async (idMascota) => {
        if (!idMascota) {
            setHistoria(null);
            return;
        }
        try {
            const { data } = await axiosClient.get(`/clinica/historias/mascota/${idMascota}`);
            setHistoria(data);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    const seleccionarCita = async (c) => {
        const idMascota = String(idMascotaDe(c) ?? '');
        setAtencionForm((f) => ({ ...f, idCita: String(c.idCita), idMascota }));
        setTriajeRemoto(null);
        verHistoria(idMascota);

        if (!triajes[c.idCita]) {
            try {
                const { data } = await axiosClient.get(`/clinica/triaje/cita/${c.idCita}`);
                setTriajeRemoto(data);
            } catch {
                setTriajeRemoto(null);
            }
        }
    };

    const prodSeleccionado = productos.find((p) => String(p.idProducto) === String(itemMed.idProducto));
    const sinStock = prodSeleccionado && Number(prodSeleccionado.stockActual) <= 0;
    const stockCritico =
        prodSeleccionado && !sinStock && Number(prodSeleccionado.stockActual) <= Number(prodSeleccionado.stockMinimo ?? 0);

    const agregarMedicamento = () => {
        const cant = Math.max(1, parseInt(itemMed.cantidad, 10) || 1);
        if (!itemMed.idProducto || !itemMed.dosis) {
            mostrarError('Selecciona un fármaco e indica la dosis para agregarlo a la receta.');
            return;
        }
        if (sinStock) {
            mostrarError(`Stock insuficiente: ${prodSeleccionado.nombre} no tiene unidades disponibles en farmacia.`);
            return;
        }
        const yaAgregado = detallesReceta
            .filter((d) => String(d.idProducto) === String(itemMed.idProducto))
            .reduce((acc, d) => acc + Number(d.cantidad || 1), 0);

        if (prodSeleccionado && cant + yaAgregado > Number(prodSeleccionado.stockActual)) {
            mostrarError(
                `Stock insuficiente: solo hay ${prodSeleccionado.stockActual} unidades disponibles de ${prodSeleccionado.nombre}.`
            );
            return;
        }
        setDetallesReceta([
            ...detallesReceta,
            {
                ...itemMed,
                idProducto: Number(itemMed.idProducto),
                nombreProducto: prodSeleccionado ? prodSeleccionado.nombre : `Producto #${itemMed.idProducto}`,
                cantidad: cant,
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
            const payloadDetalles = detallesReceta.map(({ idProducto, cantidad, dosis, frecuencia, dias }) => ({
                idProducto,
                cantidad: Number(cantidad) || 1,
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
            ok('Atención médica y receta electrónica registradas correctamente.');
            const mascotaActual = atencionForm.idMascota;
            setDetallesReceta([]);
            setTriajeRemoto(null);
            setAtencionForm({ ...ATENCION_VACIA, idMascota: mascotaActual });
            if (mascotaActual) verHistoria(mascotaActual);
            await cargarDatos(true);
        } catch (err) {
            mostrarError(extractError(err));
        }
    };

    const citaActiva = citasPendientes.find((c) => String(c.idCita) === String(atencionForm.idCita));
    const triajeActivo = triajes[atencionForm.idCita] || triajeRemoto || citaActiva?.triaje;
    const mascotaActiva = mascotas.find((m) => String(m.idMascota) === String(atencionForm.idMascota));
    const atencionesPrevias = historia?.atenciones || historia?.historiaClinica?.atenciones || [];
    const expediente = historia?.historiaClinica || historia;

    return (
        <div>
            <PageHeader
                titulo="Consulta médica y receta electrónica"
                descripcion="Evaluación clínica, revisión de expediente digital y prescripción vinculada a farmacia."
            >
                <span className="badge badge-ok">
                    <span className="material-symbols-outlined" aria-hidden="true">medical_services</span>
                    Consultorio veterinario
                </span>
            </PageHeader>

            <Alerta msg={msg} onCerrar={limpiar} />

            <ColaPacientes
                citas={citasPendientes}
                mascotaDe={mascotaDe}
                seleccionadoId={atencionForm.idCita}
                onSelect={seleccionarCita}
                listos={listosIds}
                etiquetaListo="Triaje listo"
                mensajeVacio="No hay pacientes con triaje completado esperando consulta médica."
            />

            <div className={`layout ${historia ? 'layout-7-5' : ''}`}>
                <section className="card" aria-labelledby="titulo-consulta">
                    <div className="card-header">
                        <h2 className="card-title" id="titulo-consulta">
                            <span className="card-title-dot" />
                            Registro de atención clínica
                        </h2>
                        <span className="card-hint">Descuento de stock al cobrar en Caja</span>
                    </div>

                    <ConstantesVitales triaje={triajeActivo} especie={mascotaActiva?.especie} />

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
                                <label htmlFor="aten-cita">Cita asociada (con triaje)</label>
                                <select
                                    id="aten-cita"
                                    value={atencionForm.idCita}
                                    onChange={(e) => {
                                        const cita = citasPendientes.find((c) => String(c.idCita) === e.target.value);
                                        if (cita) {
                                            seleccionarCita(cita);
                                        } else {
                                            setAtencionForm({ ...atencionForm, idCita: '' });
                                        }
                                    }}
                                    required
                                >
                                    <option value="">-- Seleccione turno en atención --</option>
                                    {citasPendientes.map((c) => (
                                        <option key={c.idCita} value={c.idCita}>
                                            Turno #{c.idCita} - {mascotaDe(c)?.nombre || `Mascota #${c.idMascota}`} ({c.estado})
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

                        <div className="sub-box">
                            <div className="sub-box-title">
                                <span>Prescripción de medicamentos</span>
                                <span>
                                    {detallesReceta.length} {detallesReceta.length === 1 ? 'fármaco añadido' : 'fármacos añadidos'}
                                </span>
                            </div>
                            <div className="rx-row"
                                 style={{ gridTemplateColumns: 'minmax(180px, 2fr) 72px 95px 95px 72px auto' }}>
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
                                    <label htmlFor="rx-cant">Cant.</label>
                                    <input
                                        id="rx-cant"
                                        className="is-mono"
                                        type="number"
                                        min="1"
                                        max={prodSeleccionado?.stockActual || undefined}
                                        value={itemMed.cantidad}
                                        onChange={(e) => setItemMed({ ...itemMed, cantidad: e.target.value })}
                                    />
                                </div>
                                <div className="form-group is-flush">
                                    <label htmlFor="rx-dosis">Dosis</label>
                                    <input
                                        id="rx-dosis"
                                        placeholder="1 tab"
                                        value={itemMed.dosis}
                                        onChange={(e) => setItemMed({ ...itemMed, dosis: e.target.value })}
                                    />
                                </div>
                                <div className="form-group is-flush">
                                    <label htmlFor="rx-frec">Frecuencia</label>
                                    <input
                                        id="rx-frec"
                                        placeholder="c/12h"
                                        value={itemMed.frecuencia}
                                        onChange={(e) => setItemMed({ ...itemMed, frecuencia: e.target.value })}
                                    />
                                </div>
                                <div className="form-group is-flush">
                                    <label htmlFor="rx-dias">Días</label>
                                    <input
                                        id="rx-dias"
                                        className="is-mono"
                                        type="number"
                                        min="1"
                                        value={itemMed.dias}
                                        onChange={(e) => setItemMed({ ...itemMed, dias: e.target.value })}
                                    />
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
                                                <strong>{d.nombreProducto}</strong> (x{d.cantidad}) · Dosis: {d.dosis}
                                                {d.frecuencia ? ` · ${d.frecuencia}` : ''} · {d.dias} {d.dias === 1 ? 'día' : 'días'}
                                                {d.stockBajo && (
                                                    <span className="badge badge-warn" style={{ marginLeft: '0.5rem' }}>
                                                        Stock bajo
                                                    </span>
                                                )}
                                            </span>
                                            <button
                                                type="button"
                                                className="btn btn-danger-outline btn-sm"
                                                onClick={() => quitarMedicamento(idx)}
                                            >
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

                {historia && (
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
        </div>
    );
}