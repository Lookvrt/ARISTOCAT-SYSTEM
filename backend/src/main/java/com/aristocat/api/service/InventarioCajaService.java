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
import java.util.stream.Collectors;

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
        if (producto.getStockActual() == null) {
            producto.setStockActual(0);
        }
        if (producto.getStockMinimo() == null) {
            producto.setStockMinimo(5);
        }
        return productoDAO.save(producto);
    }

    @Transactional
    public Producto actualizarProducto(Integer idProducto, Producto datos) {
        Producto existente = productoDAO.findById(idProducto)
                .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado."));

        if (datos.getNombre() == null || datos.getNombre().isBlank()) {
            throw new IllegalArgumentException("El nombre del producto es obligatorio.");
        }
        if (datos.getPrecioUnitario() == null || datos.getPrecioUnitario().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El precio unitario debe ser mayor a S/ 0.00.");
        }
        if (datos.getStockMinimo() == null || datos.getStockMinimo() < 0) {
            throw new IllegalArgumentException("El stock mínimo no puede ser negativo.");
        }

        if (datos.getCodigo() != null && !datos.getCodigo().isBlank()) {
            String codigoNorm = datos.getCodigo().trim().toUpperCase();
            productoDAO.findByCodigo(codigoNorm).ifPresent(otro -> {
                if (!otro.getIdProducto().equals(idProducto)) {
                    throw new IllegalArgumentException("Ya existe otro producto con el código " + codigoNorm);
                }
            });
            existente.setCodigo(codigoNorm);
        }

        existente.setNombre(datos.getNombre().trim());
        if (datos.getCategoria() != null && !datos.getCategoria().isBlank()) {
            existente.setCategoria(datos.getCategoria().trim());
        }
        existente.setStockMinimo(datos.getStockMinimo());
        existente.setPrecioUnitario(datos.getPrecioUnitario().setScale(2, RoundingMode.HALF_UP));

        return productoDAO.save(existente);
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

    // CUS-08: Historial de comprobantes emitidos (más recientes primero)
    @Transactional(readOnly = true)
    public List<ComprobanteResponse> listarComprobantes() {
        Map<Integer, List<DetalleComprobante>> detallesPorComprobante = detalleComprobanteDAO.findAll().stream()
                .collect(Collectors.groupingBy(d -> d.getComprobante().getIdComprobante()));

        return comprobanteDAO.findAllByOrderByFechaEmisionDescIdComprobanteDesc().stream()
                .map(c -> {
                    List<ItemComprobanteRequest> items = detallesPorComprobante
                            .getOrDefault(c.getIdComprobante(), List.of())
                            .stream()
                            .map(d -> {
                                ItemComprobanteRequest dto = new ItemComprobanteRequest();
                                dto.setIdProducto(d.getProducto() != null ? d.getProducto().getIdProducto() : null);
                                dto.setDescripcion(d.getDescripcion());
                                dto.setCantidad(d.getCantidad());
                                dto.setPrecioUnitario(d.getPrecioUnitario());
                                return dto;
                            })
                            .toList();

                    return ComprobanteResponse.builder()
                            .idComprobante(c.getIdComprobante())
                            .numeroComprobante(c.getNumeroComprobante())
                            .tipoComprobante(c.getTipoComprobante())
                            .fechaEmision(c.getFechaEmision())
                            .dniCliente(c.getDocumentoCliente())
                            .nombreCliente(c.getNombreCliente())
                            .idCita(c.getCita() != null ? c.getCita().getIdCita() : null)
                            .items(items)
                            .subtotal(c.getSubtotal())
                            .igv(c.getIgv())
                            .total(c.getTotal())
                            .build();
                })
                .toList();
    }

    // CUS-08: Emitir Comprobante de Pago (<<include>> CUS-07)
    @Transactional
    public ComprobanteResponse emitirComprobante(ComprobanteRequest request) {
        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException("El comprobante debe incluir al menos un servicio o producto.");
        }

        String tipo = "FACTURA".equalsIgnoreCase(request.getTipoComprobante()) ? "FACTURA" : "BOLETA";

        String documento = request.getDniCliente() == null ? "" : request.getDniCliente().trim();
        if (documento.isEmpty() && "BOLETA".equals(tipo)) {
            documento = "00000000";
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
            BigDecimal precioUnitario;

            if (item.getIdProducto() != null) {
                prod = productoDAO.findById(item.getIdProducto())
                        .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado en inventario."));
                if (prod.getStockActual() < cant) {
                    throw new IllegalStateException("Stock insuficiente para facturar: " + prod.getNombre());
                }
                prod.setStockActual(prod.getStockActual() - cant);
                productoDAO.save(prod);
                loteService.descontarPorVencimiento(prod.getIdProducto(), cant);

                // El precio de productos de inventario se toma siempre del catálogo
                precioUnitario = prod.getPrecioUnitario();
                if (item.getDescripcion() == null || item.getDescripcion().isBlank()) {
                    item.setDescripcion(prod.getNombre());
                }
            } else {
                if (item.getDescripcion() == null || item.getDescripcion().isBlank()) {
                    throw new IllegalArgumentException("Cada servicio del comprobante debe tener una descripción.");
                }
                if (item.getPrecioUnitario() == null) {
                    throw new IllegalArgumentException("Indica el precio de: " + item.getDescripcion());
                }
                precioUnitario = item.getPrecioUnitario();
            }

            if (item.getDescripcion().length() > 200) {
                throw new IllegalArgumentException("La descripción de un ítem no puede superar los 200 caracteres.");
            }
            if (precioUnitario.signum() < 0) {
                throw new IllegalArgumentException("El precio no puede ser negativo: " + item.getDescripcion());
            }

            BigDecimal precio = precioUnitario.setScale(2, RoundingMode.HALF_UP);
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

        total = total.setScale(2, RoundingMode.HALF_UP);
        BigDecimal subtotal = total.divide(new BigDecimal("1.18"), 2, RoundingMode.HALF_UP);
        BigDecimal igv = total.subtract(subtotal);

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
                .idComprobante(comprobante.getIdComprobante())
                .numeroComprobante(comprobante.getNumeroComprobante())
                .tipoComprobante(comprobante.getTipoComprobante())
                .fechaEmision(comprobante.getFechaEmision())
                .dniCliente(comprobante.getDocumentoCliente())
                .nombreCliente(comprobante.getNombreCliente())
                .idCita(cita != null ? cita.getIdCita() : null)
                .items(request.getItems())
                .subtotal(comprobante.getSubtotal())
                .igv(comprobante.getIgv())
                .total(comprobante.getTotal())
                .build();
    }
}
