package com.aristocat.api.controller;

import com.aristocat.api.dto.ComprobanteRequest;
import com.aristocat.api.dto.ComprobanteResponse;
import com.aristocat.api.entity.Producto;
import com.aristocat.api.service.InventarioCajaService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/inventario")
@RequiredArgsConstructor
public class InventarioCajaController {

    private final InventarioCajaService inventarioCajaService;

    @GetMapping("/productos")
    public ResponseEntity<List> listarProductos() {
        return ResponseEntity.ok(inventarioCajaService.listarInventarioConSemaforo());
    }

    @PostMapping("/productos")
    public ResponseEntity<Producto> guardarProducto(@RequestBody Producto producto) {
        return ResponseEntity.ok(inventarioCajaService.guardarProducto(producto));
    }

    @PutMapping("/productos/{idProducto}")
    public ResponseEntity<Producto> actualizarProducto(@PathVariable Integer idProducto,
                                                       @RequestBody Producto producto) {
        return ResponseEntity.ok(inventarioCajaService.actualizarProducto(idProducto, producto));
    }

    @PatchMapping("/productos/{idProducto}/ingreso")
    public ResponseEntity<Producto> ingresarStock(@PathVariable Integer idProducto,
                                                  @RequestParam Integer cantidad,
                                                  @RequestParam(required = false) String codigoLote,
                                                  @RequestParam(required = false)
                                                  @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaVencimiento) {
        return ResponseEntity.ok(inventarioCajaService.registrarIngresoStock(idProducto, cantidad, codigoLote, fechaVencimiento));
    }

    @GetMapping("/comprobantes")
    public ResponseEntity<List<ComprobanteResponse>> listarComprobantes() {
        return ResponseEntity.ok(inventarioCajaService.listarComprobantes());
    }

    @PostMapping("/comprobantes")
    public ResponseEntity<ComprobanteResponse> emitirComprobante(@RequestBody ComprobanteRequest request) {
        return ResponseEntity.ok(inventarioCajaService.emitirComprobante(request));
    }
}