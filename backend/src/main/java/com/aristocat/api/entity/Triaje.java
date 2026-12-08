package com.aristocat.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "triaje")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Triaje {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_triaje")
    private Integer idTriaje;

    @OneToOne(optional = false)
    @JoinColumn(name = "id_cita", unique = true, nullable = false)
    private Cita cita;

    @Column(name = "peso", precision = 5, scale = 2, nullable = false)
    private BigDecimal peso;

    @Column(name = "temperatura", precision = 4, scale = 1, nullable = false)
    private BigDecimal temperatura;

    @Column(name = "frecuencia_cardiaca")
    private Integer frecuenciaCardiaca;

    @Column(name = "observaciones", length = 255)
    private String observaciones;
}
