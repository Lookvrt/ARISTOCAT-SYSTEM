package com.aristocat.api.controller;

import com.aristocat.api.dto.HojaRutaRequest;
import com.aristocat.api.entity.Cita;
import com.aristocat.api.entity.HojaRuta;
import com.aristocat.api.service.EsteticaTransporteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/logistica")
@RequiredArgsConstructor
public class EsteticaTransporteController {

    private final EsteticaTransporteService esteticaTransporteService;

    @GetMapping("/estetica")
    public ResponseEntity<List<Cita>> listarOrdenesEstetica() {
        return ResponseEntity.ok(esteticaTransporteService.listarOrdenesEstetica());
    }

    @PatchMapping("/estetica/{idCita}/estado")
    public ResponseEntity<Cita> actualizarEstadoEstetica(@PathVariable Integer idCita, @RequestParam String estado) {
        return ResponseEntity.ok(esteticaTransporteService.actualizarEstadoEstetica(idCita, estado));
    }

    @PostMapping("/rutas")
    public ResponseEntity<HojaRuta> programarRuta(@RequestBody HojaRutaRequest request) {
        return ResponseEntity.ok(esteticaTransporteService.programarRuta(request));
    }

    @GetMapping("/rutas")
    public ResponseEntity<List<HojaRuta>> listarRutas() {
        return ResponseEntity.ok(esteticaTransporteService.listarRutas());
    }

    @PatchMapping("/rutas/{idHojaRuta}/estado")
    public ResponseEntity<HojaRuta> actualizarEstadoRuta(@PathVariable Integer idHojaRuta, @RequestParam String estadoTraslado) {
        return ResponseEntity.ok(esteticaTransporteService.actualizarEstadoTraslado(idHojaRuta, estadoTraslado));
    }
}
