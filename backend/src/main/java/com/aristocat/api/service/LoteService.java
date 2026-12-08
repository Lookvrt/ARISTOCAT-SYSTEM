package com.aristocat.api.service;

import com.aristocat.api.entity.LoteProducto;
import com.aristocat.api.entity.Producto;
import com.aristocat.api.repository.LoteProductoDAO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

// CUS-07: control de lotes y vencimiento
@Service
@RequiredArgsConstructor
public class LoteService {

    private final LoteProductoDAO loteDAO;

    @Transactional
    public void registrarLote(Producto producto, String codigoLote, LocalDate fechaVencimiento, int cantidad) {
        boolean sinLote = codigoLote == null || codigoLote.isBlank();
        if (sinLote && fechaVencimiento == null) {
            return; // ingreso sin datos de lote
        }
        if (sinLote || fechaVencimiento == null) {
            throw new IllegalArgumentException("Indica el código de lote y la fecha de vencimiento.");
        }
        if (!fechaVencimiento.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("La fecha de vencimiento debe ser posterior a hoy.");
        }

        String codigo = codigoLote.trim().toUpperCase();
        LoteProducto lote = loteDAO.findByProductoIdProductoAndCodigoLote(producto.getIdProducto(), codigo)
                .orElse(null);
        if (lote == null) {
            lote = LoteProducto.builder()
                    .producto(producto)
                    .codigoLote(codigo)
                    .fechaVencimiento(fechaVencimiento)
                    .cantidad(cantidad)
                    .build();
        } else {
            lote.setCantidad(lote.getCantidad() + cantidad);
        }
        loteDAO.save(lote);
    }

    // Las salidas descuentan primero del lote que vence antes. El stock sin lote registrado se ignora.
    @Transactional
    public void descontarPorVencimiento(Integer idProducto, int cantidad) {
        int pendiente = cantidad;
        for (LoteProducto lote : loteDAO.findByProductoIdProductoAndCantidadGreaterThanOrderByFechaVencimientoAsc(idProducto, 0)) {
            if (pendiente <= 0) {
                break;
            }
            int tomar = Math.min(pendiente, lote.getCantidad());
            lote.setCantidad(lote.getCantidad() - tomar);
            loteDAO.save(lote);
            pendiente -= tomar;
        }
    }
}