package com.aristocat.api.service;

import com.aristocat.api.dto.LoginRequest;
import com.aristocat.api.dto.LoginResponse;
import com.aristocat.api.entity.Usuario;
import com.aristocat.api.repository.UsuarioDAO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsuarioDAO usuarioDAO;

    // CUS-01: Autenticar Usuario
    public LoginResponse autenticar(LoginRequest request) {
        if (request.getUsername() == null || request.getPassword() == null) {
            throw new IllegalArgumentException("Debe ingresar usuario y contraseña.");
        }

        Usuario usuario = usuarioDAO.findByUsernameAndActivoTrue(request.getUsername().trim())
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado o inactivo."));

        String hashIngresado = sha256(request.getPassword());
        if (!usuario.getPasswordHash().equalsIgnoreCase(hashIngresado)) {
            throw new IllegalArgumentException("Contraseña incorrecta.");
        }

        String rawToken = usuario.getUsername() + ":" + usuario.getRol() + ":" + System.currentTimeMillis();
        String token = Base64.getEncoder().encodeToString(rawToken.getBytes(StandardCharsets.UTF_8));

        return LoginResponse.builder()
                .idUsuario(usuario.getIdUsuario())
                .username(usuario.getUsername())
                .nombreCompleto(usuario.getNombreCompleto())
                .rol(usuario.getRol())
                .token(token)
                .build();
    }

    public List<Usuario> listarUsuariosActivos() {
        return usuarioDAO.findAll();
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Error al cifrar contraseña.", e);
        }
    }
}
