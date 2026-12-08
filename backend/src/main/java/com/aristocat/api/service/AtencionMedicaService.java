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
    private final LoteService loteService;

    // CUS-04: Registrar Triaje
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

    // CUS-05: Registrar Historia Clínica y Receta Médica (<<include>> CUS-04)
    @Transactional
    public Map<String, Object> registrarAtencionYReceta(AtencionMedicaRequest request) {
        Cita cita = citaDAO.findById(request.getIdCita())
                .orElseThrow(() -> new IllegalArgumentException("Cita no encontrada."));

        // Regla <<include>> CUS-04: exige triaje previo
        Triaje triaje = triajeDAO.findByCitaIdCita(cita.getIdCita())
                .orElseThrow(() -> new IllegalStateException(
                        "Precondición incumplida (CUS-04): El paciente debe pasar por Triaje antes de la consulta médica."));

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

                int cantDescontar = (item.getCantidad() != null && item.getCantidad() > 0) ? item.getCantidad() : 1;
                if (prod.getStockActual() < cantDescontar) {
                    throw new IllegalStateException("Stock insuficiente en farmacia para: " + prod.getNombre()
                            + " (Disponible: " + prod.getStockActual() + ")");
                }

                prod.setStockActual(prod.getStockActual() - cantDescontar);
                productoDAO.save(prod);
                loteService.descontarPorVencimiento(prod.getIdProducto(), cantDescontar);

                DetalleReceta detalle = DetalleReceta.builder()
                        .recetaMedica(recetaGuardada)
                        .producto(prod)
                        .dosis(item.getDosis())
                        .frecuencia(item.getFrecuencia())
                        .dias(item.getDias())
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

    public Map<String, Object> consultarHistoriaClinica(Integer idMascota) {
        HistoriaClinica hc = historiaClinicaDAO.findByMascotaIdMascota(idMascota)
                .orElseThrow(() -> new IllegalArgumentException("Historia clínica no encontrada para la mascota."));
        List<AtencionMedica> atenciones = atencionMedicaDAO
                .findByHistoriaClinicaIdHistoriaOrderByFechaAtencionDesc(hc.getIdHistoria());
        return Map.of("historiaClinica", hc, "atenciones", atenciones);
    }
}
