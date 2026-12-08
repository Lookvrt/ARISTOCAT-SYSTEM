package com.aristocat.api.service;

import com.aristocat.api.dto.HojaRutaRequest;
import com.aristocat.api.entity.Cita;
import com.aristocat.api.entity.HojaRuta;
import com.aristocat.api.repository.CitaDAO;
import com.aristocat.api.repository.HojaRutaDAO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class EsteticaTransporteService {

    private final CitaDAO citaDAO;
    private final HojaRutaDAO hojaRutaDAO;

    // CUS-06: Gestionar Orden de Estética
    public List<Cita> listarOrdenesEstetica() {
        return citaDAO.findAll().stream()
                .filter(c -> c.getTipoServicio() != null && (
                        c.getTipoServicio().toLowerCase().contains("estética") ||
                        c.getTipoServicio().toLowerCase().contains("estetica") ||
                        c.getTipoServicio().toLowerCase().contains("baño") ||
                        c.getTipoServicio().toLowerCase().contains("grooming")
                ))
                .toList();
    }

    public Cita actualizarEstadoEstetica(Integer idCita, String estado) {
        Cita cita = citaDAO.findById(idCita)
                .orElseThrow(() -> new IllegalArgumentException("Orden de estética no encontrada."));
        cita.setEstado(estado);
        return citaDAO.save(cita);
    }

    // CUS-09: Programar Ruta Aristocar Deluxe (<<extend>> CUS-03)
    public HojaRuta programarRuta(HojaRutaRequest request) {
        Cita cita = citaDAO.findById(request.getIdCita())
                .orElseThrow(() -> new IllegalArgumentException("Cita asociada no encontrada."));

        if (hojaRutaDAO.findByCitaIdCita(cita.getIdCita()).isPresent()) {
            throw new IllegalStateException("Esta cita ya tiene una Hoja de Ruta Aristocar asignada.");
        }

        HojaRuta ruta = HojaRuta.builder()
                .cita(cita)
                .direccionOrigen(request.getDireccionOrigen())
                .direccionDestino(request.getDireccionDestino())
                .horaProgramada(request.getHoraProgramada() != null
                        ? request.getHoraProgramada()
                        : cita.getFechaHora().minusMinutes(30))
                .estadoTraslado("Pendiente")
                .build();

        return hojaRutaDAO.save(ruta);
    }

    public List<HojaRuta> listarRutas() {
        return hojaRutaDAO.findAll();
    }

    public HojaRuta actualizarEstadoTraslado(Integer idHojaRuta, String estadoTraslado) {
        HojaRuta ruta = hojaRutaDAO.findById(idHojaRuta)
                .orElseThrow(() -> new IllegalArgumentException("Hoja de ruta no encontrada."));
        ruta.setEstadoTraslado(estadoTraslado);
        return hojaRutaDAO.save(ruta);
    }
}
