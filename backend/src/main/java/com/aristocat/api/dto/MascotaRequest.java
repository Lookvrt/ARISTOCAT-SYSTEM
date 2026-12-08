package com.aristocat.api.dto;

import lombok.Data;
import java.time.LocalDate;

@Data
public class MascotaRequest {
    private Integer idCliente;
    private String codigoFicha;
    private String nombre;
    private String especie;
    private String raza;
    private String sexo;
    private LocalDate fechaNacimiento;
}
