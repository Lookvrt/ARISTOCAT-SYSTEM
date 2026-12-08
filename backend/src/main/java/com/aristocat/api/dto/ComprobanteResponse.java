package com.aristocat.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@AllArgsConstructor
public class ComprobanteResponse {
    private Integer idComprobante;
    private String numeroComprobante;
    private String tipoComprobante;
    private LocalDateTime fechaEmision;
    private String dniCliente;
    private String nombreCliente;
    private Integer idCita;
    private List<ItemComprobanteRequest> items;
    private BigDecimal subtotal;
    private BigDecimal igv;
    private BigDecimal total;
}
