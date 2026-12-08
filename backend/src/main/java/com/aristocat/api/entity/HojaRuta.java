package com.aristocat.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "hoja_ruta")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HojaRuta {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_hoja_ruta")
    private Integer idHojaRuta;

    @OneToOne(optional = false)
    @JoinColumn(name = "id_cita", unique = true, nullable = false)
    private Cita cita;

    @Column(name = "direccion_origen", length = 200, nullable = false)
    private String direccionOrigen;

    @Column(name = "direccion_destino", length = 200, nullable = false)
    private String direccionDestino;

    @Column(name = "hora_programada", nullable = false)
    private LocalDateTime horaProgramada;

    @Column(name = "estado_traslado", length = 30, nullable = false)
    private String estadoTraslado = "Pendiente";
}
