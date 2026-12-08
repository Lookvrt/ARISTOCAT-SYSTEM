package com.aristocat.api.dto;

import lombok.Data;
import java.util.List;

@Data
public class AtencionMedicaRequest {
    private Integer idCita;
    private String anamnesis;
    private String diagnostico;
    private String tratamiento;
    private String indicacionesReceta;
    private List<ItemRecetaRequest> medicamentos;
}
