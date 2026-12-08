package com.aristocat.api.service;

import com.aristocat.api.dto.ComprobanteRequest;
import com.aristocat.api.dto.ComprobanteResponse;
import com.aristocat.api.dto.ItemComprobanteRequest;
import com.aristocat.api.entity.Producto;
import com.aristocat.api.repository.ProductoDAO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class InventarioCajaService {

    private final ProductoDAO productoDAO;

    // CUS-07: Controlar Stock e Inventario (con Semáforo Preventivo)
    public List<Map<String, Object>> listarInventarioConSemaforo() {
        return productoDAO.findAll().stream().map(p -> {
            String estadoStock;
            if (p.getStockActual() <= p.getStockMinimo()) {
                estadoStock = "CRITICO";
            } else if (p.getStockActual() <= p.getStockMinimo() + 5) {
                estadoStock = "BAJO";
            } else {
                estadoStock = "OPTIMO";
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("producto", p);
            item.put("semaforo", estadoStock);
            return item;
        }).toList();
    }

    public Producto guardarProducto(Producto producto) {
        if (producto.getIdProducto() == null && productoDAO.findByCodigo(producto.getCodigo()).isPresent()) {
            throw new IllegalArgumentException("Ya existe un producto con el código " + producto.getCodigo());
        }
        return productoDAO.save(producto);
    }

    public Producto registrarIngresoStock(Integer idProducto, Integer cantidad) {
        if (cantidad == null || cantidad <= 0) {
            throw new IllegalArgumentException("La cantidad de ingreso debe ser mayor a cero.");
        }
        Producto prod = productoDAO.findById(idProducto)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado."));
        prod.setStockActual(prod.getStockActual() + cantidad);
        return productoDAO.save(prod);
    }

    // CUS-08: Emitir Comprobante de Pago (<<include>> CUS-07)
    @Transactional
    public ComprobanteResponse emitirComprobante(ComprobanteRequest request) {
        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException("El comprobante debe incluir al menos un servicio o producto.");
        }

        BigDecimal total = BigDecimal.ZERO;

        for (ItemComprobanteRequest item : request.getItems()) {
            int cant = (item.getCantidad() != null && item.getCantidad() > 0) ? item.getCantidad() : 1;
            item.setCantidad(cant);

            if (item.getIdProducto() != null) {
                Producto prod = productoDAO.findById(item.getIdProducto())
                        .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado en inventario."));
                if (prod.getStockActual() < cant) {
                    throw new IllegalStateException("Stock insuficiente para facturar: " + prod.getNombre());
                }
                prod.setStockActual(prod.getStockActual() - cant);
                productoDAO.save(prod);

                if (item.getDescripcion() == null || item.getDescripcion().isBlank()) {
                    item.setDescripcion(prod.getNombre());
                }
                if (item.getPrecioUnitario() == null) {
                    item.setPrecioUnitario(prod.getPrecioUnitario());
                }
            }

            BigDecimal linea = item.getPrecioUnitario().multiply(BigDecimal.valueOf(cant));
            total = total.add(linea);
        }

        BigDecimal subtotal = total.divide(BigDecimal.valueOf(1.18), 2, RoundingMode.HALF_UP);
        BigDecimal igv = total.subtract(subtotal);
        String prefijo = "FACTURA".equalsIgnoreCase(request.getTipoComprobante()) ? "F001-" : "B001-";
        String numero = prefijo + String.format("%06d", System.currentTimeMillis() % 1000000);

        return ComprobanteResponse.builder()
                .numeroComprobante(numero)
                .tipoComprobante(request.getTipoComprobante() != null ? request.getTipoComprobante().toUpperCase() : "BOLETA")
                .fechaEmision(LocalDateTime.now())
                .dniCliente(request.getDniCliente())
                .nombreCliente(request.getNombreCliente())
                .items(request.getItems())
                .subtotal(subtotal)
                .igv(igv)
                .total(total.setScale(2, RoundingMode.HALF_UP))
                .build();
    }
}
