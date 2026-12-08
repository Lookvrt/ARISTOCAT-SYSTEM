package com.aristocat.api.dto;

import lombok.Data;
import java.math.BigDecimal;

@Data
public class ItemComprobanteRequest {
    private Integer idProducto;
    private String descripcion;
    private Integer cantidad;
    private BigDecimal precioUnitario;
}
