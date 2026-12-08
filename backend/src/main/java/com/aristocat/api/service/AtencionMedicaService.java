package com.aristocat.api.service;

import com.aristocat.api.dto.AtencionMedicaRequest;
import com.aristocat.api.dto.ItemRecetaRequest;
import com.aristocat.api.dto.TriajeRequest;
import com.aristocat.api.entity.*;
import com.aristocat.api.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AtencionMedicaService {

    private final CitaDAO citaDAO;
    private final TriajeDAO triajeDAO;
    private final HistoriaClinicaDAO historiaClinicaDAO;
    private final AtencionMedicaDAO atencionMedicaDAO;
    private final RecetaDAO recetaDAO;
    private final DetalleRecetaDAO detalleRecetaDAO;
    private final ProductoDAO productoDAO;

    // Registrar Triaje (solo para citas confirmadas en recepción)
    @Transactional
    public Triaje registrarTriaje(TriajeRequest request) {
        Cita cita = citaDAO.findById(request.getIdCita())
                .orElseThrow(() -> new IllegalArgumentException("Cita no encontrada."));

        if ("Cancelada".equalsIgnoreCase(cita.getEstado())) {
            throw new IllegalStateException("No se puede registrar triaje para una cita cancelada.");
        }

        if (triajeDAO.findByCitaIdCita(cita.getIdCita()).isPresent()) {
            throw new IllegalStateException("Esta cita ya cuenta con un registro de triaje.");
        }

        if (!"Confirmada".equalsIgnoreCase(cita.getEstado())) {
            throw new IllegalStateException(
                    "La cita debe estar confirmada en recepción antes de pasar a triaje.");
        }

        Triaje triaje = Triaje.builder()
                .cita(cita)
                .peso(request.getPeso())
                .temperatura(request.getTemperatura())
                .frecuenciaCardiaca(request.getFrecuenciaCardiaca())
                .observaciones(request.getObservaciones())
                .build();

        cita.setEstado("En Atención");
        citaDAO.save(cita);

        return triajeDAO.save(triaje);
    }

    public Triaje obtenerTriajePorCita(Integer idCita) {
        return triajeDAO.findByCitaIdCita(idCita)
                .orElseThrow(() -> new IllegalArgumentException("La cita aún no tiene triaje registrado."));
    }

    // Registrar Historia Clínica y Receta Médica
    @Transactional
    public Map<String, Object> registrarAtencionYReceta(AtencionMedicaRequest request) {
        Cita cita = citaDAO.findById(request.getIdCita())
                .orElseThrow(() -> new IllegalArgumentException("Cita no encontrada."));

        Triaje triaje = triajeDAO.findByCitaIdCita(cita.getIdCita())
                .orElseThrow(() -> new IllegalStateException(
                        "El paciente debe pasar primero por triaje antes de registrar la consulta médica."));

        if (atencionMedicaDAO.existsByCitaIdCita(cita.getIdCita())) {
            throw new IllegalStateException("Esta cita ya tiene una atención médica registrada.");
        }

        Mascota mascota = cita.getMascota();
        HistoriaClinica hc = historiaClinicaDAO.findByMascotaIdMascota(mascota.getIdMascota())
                .orElseGet(() -> historiaClinicaDAO.save(HistoriaClinica.builder()
                        .mascota(mascota)
                        .numeroExpediente(String.format("EXP-%04d", mascota.getIdMascota()))
                        .fechaApertura(LocalDate.now())
                        .build()));

        AtencionMedica atencion = AtencionMedica.builder()
                .historiaClinica(hc)
                .cita(cita)
                .fechaAtencion(LocalDateTime.now())
                .anamnesis(request.getAnamnesis())
                .diagnostico(request.getDiagnostico())
                .tratamiento(request.getTratamiento())
                .build();
        AtencionMedica atencionGuardada = atencionMedicaDAO.save(atencion);

        RecetaMedica recetaGuardada = null;
        List<DetalleReceta> detallesGuardados = new ArrayList<>();

        if (request.getMedicamentos() != null && !request.getMedicamentos().isEmpty()) {
            recetaGuardada = recetaDAO.save(RecetaMedica.builder()
                    .atencionMedica(atencionGuardada)
                    .fechaEmision(LocalDateTime.now())
                    .indicaciones(request.getIndicacionesReceta())
                    .build());

            for (ItemRecetaRequest item : request.getMedicamentos()) {
                Producto prod = productoDAO.findById(item.getIdProducto())
                        .orElseThrow(() -> new IllegalArgumentException("Producto farmacéutico no encontrado."));

                int cantRecetada = (item.getCantidad() != null && item.getCantidad() > 0) ? item.getCantidad() : 1;
                if (prod.getStockActual() < cantRecetada) {
                    throw new IllegalStateException("Stock insuficiente en farmacia para: " + prod.getNombre()
                            + " (Disponible: " + prod.getStockActual() + ")");
                }

                // No se descuenta stock ni lotes aquí; se descuenta al emitir el comprobante en Caja
                DetalleReceta detalle = DetalleReceta.builder()
                        .recetaMedica(recetaGuardada)
                        .producto(prod)
                        .dosis(item.getDosis())
                        .frecuencia(item.getFrecuencia())
                        .dias(item.getDias())
                        .cantidad(cantRecetada)
                        .build();
                detallesGuardados.add(detalleRecetaDAO.save(detalle));
            }
        }

        cita.setEstado("Atendida");
        citaDAO.save(cita);

        return Map.of(
                "atencion", atencionGuardada,
                "triaje", triaje,
                "receta", recetaGuardada != null ? recetaGuardada : "Sin receta emitida",
                "detallesReceta", detallesGuardados
        );
    }

    public Map<String, Object> obtenerRecetaPorCita(Integer idCita) {
        RecetaMedica receta = recetaDAO.findByAtencionMedicaCitaIdCita(idCita)
                .orElseThrow(() -> new IllegalArgumentException("La cita no tiene receta médica registrada."));

        List<Map<String, Object>> items = detalleRecetaDAO.findByRecetaMedicaIdReceta(receta.getIdReceta())
                .stream()
                .map(d -> {
                    Producto prod = d.getProducto();
                    return Map.<String, Object>of(
                            "idDetalle", d.getIdDetalle(),
                            "idProducto", prod != null ? prod.getIdProducto() : 0,
                            "descripcion", prod != null && prod.getNombre() != null ? prod.getNombre() : "Sin descripción",
                            "cantidad", d.getCantidad() != null && d.getCantidad() > 0 ? d.getCantidad() : 1,
                            "dosis", d.getDosis() != null ? d.getDosis() : "",
                            "frecuencia", d.getFrecuencia() != null ? d.getFrecuencia() : "",
                            "dias", d.getDias() != null ? d.getDias() : 0
                    );
                })
                .toList();

        return Map.of(
                "idReceta", receta.getIdReceta(),
                "indicaciones", receta.getIndicaciones() != null ? receta.getIndicaciones() : "",
                "items", items
        );
    }


    public Map<String, Object> consultarHistoriaClinica(Integer idMascota) {
        HistoriaClinica hc = historiaClinicaDAO.findByMascotaIdMascota(idMascota)
                .orElseThrow(() -> new IllegalArgumentException("Historia clínica no encontrada para la mascota."));
        List<AtencionMedica> atenciones = atencionMedicaDAO
                .findByHistoriaClinicaIdHistoriaOrderByFechaAtencionDesc(hc.getIdHistoria());
        return Map.of("historiaClinica", hc, "atenciones", atenciones);
    }
}
