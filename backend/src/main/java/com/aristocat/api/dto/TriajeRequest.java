package com.aristocat.api.dto;

import lombok.Data;
import java.math.BigDecimal;

@Data
public class TriajeRequest {
    private Integer idCita;
    private BigDecimal peso;
    private BigDecimal temperatura;
    private Integer frecuenciaCardiaca;
    private String observaciones;
}
