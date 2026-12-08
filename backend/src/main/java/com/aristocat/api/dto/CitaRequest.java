package com.aristocat.api.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class CitaRequest {
    private Integer idMascota;
    private LocalDateTime fechaHora;
    private String tipoServicio;
    private Boolean incluirTransporte;
    private String direccionOrigen;
    private String direccionDestino;
    private LocalDateTime horaProgramada;
}
