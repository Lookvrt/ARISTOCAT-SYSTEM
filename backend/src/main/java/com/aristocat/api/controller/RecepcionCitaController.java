package com.aristocat.api.controller;

import com.aristocat.api.dto.CitaRequest;
import com.aristocat.api.dto.MascotaRequest;
import com.aristocat.api.entity.Cita;
import com.aristocat.api.entity.Cliente;
import com.aristocat.api.entity.Mascota;
import com.aristocat.api.service.RecepcionCitaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/recepcion")
@RequiredArgsConstructor
public class RecepcionCitaController {

    private final RecepcionCitaService recepcionService;

    @PostMapping("/clientes")
    public ResponseEntity<Cliente> registrarCliente(@RequestBody Cliente cliente) {
        return ResponseEntity.ok(recepcionService.registrarCliente(cliente));
    }

    @GetMapping("/clientes")
    public ResponseEntity<List<Cliente>> listarClientes() {
        return ResponseEntity.ok(recepcionService.listarClientes());
    }

    @GetMapping("/clientes/buscar")
    public ResponseEntity<Map<String, Object>> buscarPorDni(@RequestParam String dni) {
        return ResponseEntity.ok(recepcionService.buscarPorDni(dni));
    }

    @PostMapping("/mascotas")
    public ResponseEntity<Mascota> registrarMascota(@RequestBody MascotaRequest request) {
        return ResponseEntity.ok(recepcionService.registrarMascota(request));
    }

    @GetMapping("/mascotas")
    public ResponseEntity<List<Mascota>> listarMascotas() {
        return ResponseEntity.ok(recepcionService.listarMascotas());
    }

    @GetMapping("/mascotas/buscar")
    public ResponseEntity<Mascota> buscarPorFicha(@RequestParam String codigoFicha) {
        return ResponseEntity.ok(recepcionService.buscarPorCodigoFicha(codigoFicha));
    }

    @PostMapping("/citas")
    public ResponseEntity<Cita> agendarCita(@RequestBody CitaRequest request) {
        return ResponseEntity.ok(recepcionService.agendarCita(request));
    }

    @GetMapping("/citas")
    public ResponseEntity<List<Cita>> listarCitas() {
        return ResponseEntity.ok(recepcionService.listarCitas());
    }

    @PatchMapping("/citas/{idCita}/reprogramar")
    public ResponseEntity<Cita> reprogramarCita(@PathVariable Integer idCita, @RequestBody CitaRequest request) {
        return ResponseEntity.ok(recepcionService.reprogramarCita(idCita, request.getFechaHora()));
    }

    @PatchMapping("/citas/{idCita}/estado")
    public ResponseEntity<Cita> actualizarEstado(@PathVariable Integer idCita, @RequestParam String estado) {
        return ResponseEntity.ok(recepcionService.actualizarEstadoCita(idCita, estado));
    }
}
