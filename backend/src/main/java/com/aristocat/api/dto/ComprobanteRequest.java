package com.aristocat.api.dto;

import lombok.Data;
import java.util.List;

@Data
public class ComprobanteRequest {
    private String tipoComprobante;
    private String dniCliente;
    private String nombreCliente;
    private List<ItemComprobanteRequest> items;
}
