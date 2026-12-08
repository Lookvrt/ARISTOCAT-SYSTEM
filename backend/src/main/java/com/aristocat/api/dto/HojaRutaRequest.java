package com.aristocat.api.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class HojaRutaRequest {
    private Integer idCita;
    private String direccionOrigen;
    private String direccionDestino;
    private LocalDateTime horaProgramada;
}
