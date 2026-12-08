package com.aristocat.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
@AllArgsConstructor
public class LoginResponse {
    private Integer idUsuario;
    private String username;
    private String nombreCompleto;
    private String rol;
    private String token;
}
