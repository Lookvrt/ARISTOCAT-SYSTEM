package com.aristocat.api.controller;

import com.aristocat.api.dto.ComprobanteRequest;
import com.aristocat.api.dto.ComprobanteResponse;
import com.aristocat.api.entity.Producto;
import com.aristocat.api.service.InventarioCajaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/inventario")
@RequiredArgsConstructor
public class InventarioCajaController {

    private final InventarioCajaService inventarioCajaService;

    @GetMapping("/productos")
    public ResponseEntity<List<Map<String, Object>>> listarProductos() {
        return ResponseEntity.ok(inventarioCajaService.listarInventarioConSemaforo());
    }

    @PostMapping("/productos")
    public ResponseEntity<Producto> guardarProducto(@RequestBody Producto producto) {
        return ResponseEntity.ok(inventarioCajaService.guardarProducto(producto));
    }

    @PatchMapping("/productos/{idProducto}/ingreso")
    public ResponseEntity<Producto> ingresarStock(@PathVariable Integer idProducto, @RequestParam Integer cantidad) {
        return ResponseEntity.ok(inventarioCajaService.registrarIngresoStock(idProducto, cantidad));
    }

    @PostMapping("/comprobantes")
    public ResponseEntity<ComprobanteResponse> emitirComprobante(@RequestBody ComprobanteRequest request) {
        return ResponseEntity.ok(inventarioCajaService.emitirComprobante(request));
    }
}
