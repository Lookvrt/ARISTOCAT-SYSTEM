package com.aristocat.api.service;

import com.aristocat.api.dto.LoginRequest;
import com.aristocat.api.dto.LoginResponse;
import com.aristocat.api.entity.Usuario;
import com.aristocat.api.repository.UsuarioDAO;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsuarioDAO usuarioDAO;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    // CUS-01: Autenticar Usuario
    public LoginResponse autenticar(LoginRequest request) {
        if (request.getUsername() == null || request.getPassword() == null) {
            throw new IllegalArgumentException("Debe ingresar usuario y contraseña.");
        }

        Usuario usuario = usuarioDAO.findByUsernameAndActivoTrue(request.getUsername().trim())
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado o inactivo."));

        if (!contrasenaValida(request.getPassword(), usuario)) {
            throw new IllegalArgumentException("Contraseña incorrecta.");
        }

        String token = jwtService.generarToken(usuario);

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

    // Contraseñas con BCrypt. Si el usuario aún tiene el hash SHA-256 anterior, se acepta una vez
    // y se convierte automáticamente a BCrypt (se puede quitar esta rama cuando todos hayan migrado).
    private boolean contrasenaValida(String passwordIngresada, Usuario usuario) {
        String almacenado = usuario.getPasswordHash();
        if (almacenado.startsWith("$2")) {
            return passwordEncoder.matches(passwordIngresada, almacenado);
        }
        if (almacenado.equalsIgnoreCase(sha256(passwordIngresada))) {
            usuario.setPasswordHash(passwordEncoder.encode(passwordIngresada));
            usuarioDAO.save(usuario);
            return true;
        }
        return false;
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
