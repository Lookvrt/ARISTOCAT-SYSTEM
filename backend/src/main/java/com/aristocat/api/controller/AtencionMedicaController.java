package com.aristocat.api.controller;

import com.aristocat.api.dto.AtencionMedicaRequest;
import com.aristocat.api.dto.TriajeRequest;
import com.aristocat.api.entity.Triaje;
import com.aristocat.api.service.AtencionMedicaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/clinica")
@RequiredArgsConstructor
public class AtencionMedicaController {

    private final AtencionMedicaService atencionMedicaService;

    @PostMapping("/triaje")
    public ResponseEntity<Triaje> registrarTriaje(@RequestBody TriajeRequest request) {
        return ResponseEntity.ok(atencionMedicaService.registrarTriaje(request));
    }

    @GetMapping("/triaje/cita/{idCita}")
    public ResponseEntity<Triaje> obtenerTriaje(@PathVariable Integer idCita) {
        return ResponseEntity.ok(atencionMedicaService.obtenerTriajePorCita(idCita));
    }

    @PostMapping("/atenciones")
    public ResponseEntity<Map<String, Object>> registrarAtencion(@RequestBody AtencionMedicaRequest request) {
        return ResponseEntity.ok(atencionMedicaService.registrarAtencionYReceta(request));
    }

    @GetMapping("/historias/mascota/{idMascota}")
    public ResponseEntity<Map<String, Object>> consultarHistoria(@PathVariable Integer idMascota) {
        return ResponseEntity.ok(atencionMedicaService.consultarHistoriaClinica(idMascota));
    }

    @GetMapping("/recetas/cita/{idCita}")
    public ResponseEntity<Map<String, Object>> obtenerRecetaPorCita(@PathVariable Integer idCita) {
        return ResponseEntity.ok(atencionMedicaService.obtenerRecetaPorCita(idCita));
    }
}
