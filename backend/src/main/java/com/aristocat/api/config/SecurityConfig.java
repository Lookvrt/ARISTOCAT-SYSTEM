package com.aristocat.api.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;

import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.List;

/**
 * CUS-01: control de acceso por rol. Los nombres de rol son los guardados en la columna usuario.rol.
 */
@Configuration
public class SecurityConfig {

    private static final String RECEPCIONISTA = "RECEPCIONISTA";
    private static final String MEDICO = "MEDICO_VETERINARIO";
    private static final String ASISTENTE = "ASISTENTE_VETERINARIO";
    private static final String ESTETISTA = "ESTETISTA";
    private static final String FARMACIA = "ENCARGADO_FARMACIA";
    private static final String CONDUCTOR = "CONDUCTOR";
    private static final String ADMIN = "ADMINISTRADOR";

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers("/api/auth/usuarios").hasRole(ADMIN)

                        // Recepción y citas (CUS-02, CUS-03): consultar lo puede cualquier usuario autenticado
                        .requestMatchers(HttpMethod.GET, "/api/recepcion/**").authenticated()
                        .requestMatchers("/api/recepcion/**").hasAnyRole(RECEPCIONISTA, ADMIN)

                        // Triaje (CUS-04) y atención médica (CUS-05)
                        .requestMatchers("/api/clinica/triaje", "/api/clinica/triaje/**")
                        .hasAnyRole(ASISTENTE, MEDICO, ADMIN)
                        .requestMatchers(HttpMethod.GET, "/api/clinica/recetas/**")
                        .hasAnyRole(RECEPCIONISTA, FARMACIA, MEDICO, ADMIN)
                        .requestMatchers("/api/clinica/**").hasAnyRole(MEDICO, ADMIN)

                        // Estética (CUS-06) y Aristocar Deluxe (CUS-09)
                        .requestMatchers("/api/logistica/estetica", "/api/logistica/estetica/**")
                        .hasAnyRole(ESTETISTA, ADMIN)
                        .requestMatchers("/api/logistica/rutas", "/api/logistica/rutas/**")
                        .hasAnyRole(CONDUCTOR, ADMIN)

                        // Inventario (CUS-07) y comprobantes (CUS-08)
                        .requestMatchers(HttpMethod.GET, "/api/inventario/productos").authenticated()
                        .requestMatchers("/api/inventario/comprobantes", "/api/inventario/comprobantes/**")
                        .hasAnyRole(RECEPCIONISTA, FARMACIA, ADMIN)
                        .requestMatchers("/api/inventario/**").hasAnyRole(FARMACIA, ADMIN)

                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
                        .authenticationEntryPoint(entryPoint())
                        .accessDeniedHandler(accessDeniedHandler()));

        return http.build();
    }

    // El rol viaja firmado dentro del token (claim "rol") y se convierte en ROLE_<rol>.
    private JwtAuthenticationConverter jwtAuthenticationConverter() {
        Converter<Jwt, Collection<GrantedAuthority>> authorities = jwt -> {
            String rol = jwt.getClaimAsString("rol");
            return rol == null
                    ? List.<GrantedAuthority>of()
                    : List.<GrantedAuthority>of(new SimpleGrantedAuthority("ROLE_" + rol));
        };
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }

    private AuthenticationEntryPoint entryPoint() {
        return (request, response, ex) -> {
            response.setStatus(401);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write("{\"error\":\"Sesión no válida o expirada. Inicia sesión nuevamente.\"}");
        };
    }

    private AccessDeniedHandler accessDeniedHandler() {
        return (request, response, ex) -> {
            response.setStatus(403);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write("{\"error\":\"No tienes permisos para realizar esta acción.\"}");
        };
    }
}