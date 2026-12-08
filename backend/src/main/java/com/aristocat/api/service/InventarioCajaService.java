package com.aristocat.api.service;

import com.aristocat.api.dto.ComprobanteRequest;
import com.aristocat.api.dto.ComprobanteResponse;
import com.aristocat.api.dto.ItemComprobanteRequest;
import com.aristocat.api.entity.Cita;
import com.aristocat.api.entity.Comprobante;
import com.aristocat.api.entity.DetalleComprobante;
import com.aristocat.api.entity.LoteProducto;
import com.aristocat.api.entity.Producto;
import com.aristocat.api.repository.CitaDAO;
import com.aristocat.api.repository.ComprobanteDAO;
import com.aristocat.api.repository.DetalleComprobanteDAO;
import com.aristocat.api.repository.LoteProductoDAO;
import com.aristocat.api.repository.ProductoDAO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class InventarioCajaService {

    private final ProductoDAO productoDAO;
    private final LoteProductoDAO loteDAO;
    private final LoteService loteService;
    private final ComprobanteDAO comprobanteDAO;
    private final DetalleComprobanteDAO detalleComprobanteDAO;
    private final CitaDAO citaDAO;

    // CUS-07: Controlar Stock e Inventario (con Semáforo Preventivo)
    public List<Map<String, Object>> listarInventarioConSemaforo() {
        // Lote con vencimiento más próximo de cada producto (solo lotes con unidades)
        Map<Integer, LoteProducto> proximoLote = new java.util.HashMap<>();
        for (LoteProducto l : loteDAO.findByCantidadGreaterThan(0)) {
            proximoLote.merge(l.getProducto().getIdProducto(), l,
                    (a, b) -> a.getFechaVencimiento().isAfter(b.getFechaVencimiento()) ? b : a);
        }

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
            LoteProducto lote = proximoLote.get(p.getIdProducto());
            item.put("lote", lote != null ? lote.getCodigoLote() : null);
            item.put("proximoVencimiento", lote != null ? lote.getFechaVencimiento().toString() : null);
            return item;
        }).toList();
    }

    public Producto guardarProducto(Producto producto) {
        if (producto.getIdProducto() == null && productoDAO.findByCodigo(producto.getCodigo()).isPresent()) {
            throw new IllegalArgumentException("Ya existe un producto con el código " + producto.getCodigo());
        }
        return productoDAO.save(producto);
    }

    @Transactional
    public Producto registrarIngresoStock(Integer idProducto, Integer cantidad, String codigoLote, LocalDate fechaVencimiento) {
        if (cantidad == null || cantidad <= 0) {
            throw new IllegalArgumentException("La cantidad de ingreso debe ser mayor a cero.");
        }
        Producto prod = productoDAO.findById(idProducto)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado."));
        loteService.registrarLote(prod, codigoLote, fechaVencimiento, cantidad);
        prod.setStockActual(prod.getStockActual() + cantidad);
        return productoDAO.save(prod);
    }

    // CUS-08: Emitir Comprobante de Pago (<<include>> CUS-07)
    // Todo ocurre en una sola transacción: si algo falla, no se descuenta stock ni se guarda el comprobante.
    @Transactional
    public ComprobanteResponse emitirComprobante(ComprobanteRequest request) {
        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException("El comprobante debe incluir al menos un servicio o producto.");
        }

        String tipo = "FACTURA".equalsIgnoreCase(request.getTipoComprobante()) ? "FACTURA" : "BOLETA";

        String documento = request.getDniCliente() == null ? "" : request.getDniCliente().trim();
        if (documento.isEmpty() && "BOLETA".equals(tipo)) {
            documento = "00000000"; // boleta a cliente varios
        }
        if ("FACTURA".equals(tipo) && !documento.matches("\\d{11}")) {
            throw new IllegalArgumentException("Para emitir una factura se requiere un RUC válido de 11 dígitos.");
        }
        if ("BOLETA".equals(tipo) && !documento.matches("\\d{8}")) {
            throw new IllegalArgumentException("El DNI debe tener 8 dígitos.");
        }

        String nombre = (request.getNombreCliente() == null || request.getNombreCliente().isBlank())
                ? "CLIENTE VARIOS" : request.getNombreCliente().trim();
        if (nombre.length() > 150) {
            throw new IllegalArgumentException("El nombre del cliente no puede superar los 150 caracteres.");
        }

        Cita cita = null;
        if (request.getIdCita() != null) {
            cita = citaDAO.findById(request.getIdCita())
                    .orElseThrow(() -> new IllegalArgumentException("Cita no encontrada."));
            if (comprobanteDAO.existsByCitaIdCita(cita.getIdCita())) {
                throw new IllegalStateException("La cita ya tiene un comprobante emitido.");
            }
        }

        BigDecimal total = BigDecimal.ZERO;
        List<DetalleComprobante> detalles = new ArrayList<>();

        for (ItemComprobanteRequest item : request.getItems()) {
            int cant = (item.getCantidad() != null && item.getCantidad() > 0) ? item.getCantidad() : 1;
            item.setCantidad(cant);

            Producto prod = null;
            if (item.getIdProducto() != null) {
                prod = productoDAO.findById(item.getIdProducto())
                        .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado en inventario."));
                if (prod.getStockActual() < cant) {
                    throw new IllegalStateException("Stock insuficiente para facturar: " + prod.getNombre());
                }
                prod.setStockActual(prod.getStockActual() - cant);
                productoDAO.save(prod);
                loteService.descontarPorVencimiento(prod.getIdProducto(), cant);
            }

            if (item.getDescripcion() == null || item.getDescripcion().isBlank()) {
                if (prod == null) {
                    throw new IllegalArgumentException("Cada servicio del comprobante debe tener una descripción.");
                }
                item.setDescripcion(prod.getNombre());
            }
            if (item.getDescripcion().length() > 200) {
                throw new IllegalArgumentException("La descripción de un ítem no puede superar los 200 caracteres.");
            }
            if (item.getPrecioUnitario() == null) {
                if (prod == null) {
                    throw new IllegalArgumentException("Indica el precio de: " + item.getDescripcion());
                }
                item.setPrecioUnitario(prod.getPrecioUnitario());
            }
            if (item.getPrecioUnitario().signum() < 0) {
                throw new IllegalArgumentException("El precio no puede ser negativo: " + item.getDescripcion());
            }

            BigDecimal precio = item.getPrecioUnitario().setScale(2, RoundingMode.HALF_UP);
            item.setPrecioUnitario(precio);
            BigDecimal linea = precio.multiply(BigDecimal.valueOf(cant));
            total = total.add(linea);

            detalles.add(DetalleComprobante.builder()
                    .producto(prod)
                    .descripcion(item.getDescripcion().trim())
                    .cantidad(cant)
                    .precioUnitario(precio)
                    .subtotal(linea)
                    .build());
        }

        // Los precios incluyen IGV (18%)
        total = total.setScale(2, RoundingMode.HALF_UP);
        BigDecimal subtotal = total.divide(new BigDecimal("1.18"), 2, RoundingMode.HALF_UP);
        BigDecimal igv = total.subtract(subtotal);

        // Numeración correlativa por serie: B001-00000001 (boleta) / F001-00000001 (factura)
        String serie = "FACTURA".equals(tipo) ? "F001" : "B001";
        int correlativo = comprobanteDAO.obtenerUltimoCorrelativo(serie) + 1;
        String numero = serie + "-" + String.format("%08d", correlativo);

        Comprobante comprobante = comprobanteDAO.save(Comprobante.builder()
                .tipoComprobante(tipo)
                .serie(serie)
                .correlativo(correlativo)
                .numeroComprobante(numero)
                .fechaEmision(LocalDateTime.now())
                .documentoCliente(documento)
                .nombreCliente(nombre)
                .cita(cita)
                .subtotal(subtotal)
                .igv(igv)
                .total(total)
                .build());

        detalles.forEach(d -> d.setComprobante(comprobante));
        detalleComprobanteDAO.saveAll(detalles);

        return ComprobanteResponse.builder()
                .numeroComprobante(comprobante.getNumeroComprobante())
                .tipoComprobante(comprobante.getTipoComprobante())
                .fechaEmision(comprobante.getFechaEmision())
                .dniCliente(comprobante.getDocumentoCliente())
                .nombreCliente(comprobante.getNombreCliente())
                .items(request.getItems())
                .subtotal(comprobante.getSubtotal())
                .igv(comprobante.getIgv())
                .total(comprobante.getTotal())
                .build();
    }
}
