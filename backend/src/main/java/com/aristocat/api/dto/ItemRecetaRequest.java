package com.aristocat.api.dto;

import lombok.Data;

@Data
public class ItemRecetaRequest {
    private Integer idProducto;
    private String dosis;
    private String frecuencia;
    private Integer dias;
    private Integer cantidad;
}
