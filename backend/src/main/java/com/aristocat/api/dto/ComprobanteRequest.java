package com.aristocat.api.dto;

import lombok.Data;
import java.util.List;

@Data
public class ComprobanteRequest {
    private String tipoComprobante;
    private String dniCliente; // DNI (boleta) o RUC (factura)
    private String nombreCliente;
    private Integer idCita;    // opcional: cita atendida que se cobra
    private List<ItemComprobanteRequest> items;
}
