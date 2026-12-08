package com.aristocat.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "receta_medica")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecetaMedica {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_receta")
    private Integer idReceta;

    @OneToOne(optional = false)
    @JoinColumn(name = "id_atencion", unique = true, nullable = false)
    private AtencionMedica atencionMedica;

    @Column(name = "fecha_emision", nullable = false)
    private LocalDateTime fechaEmision;

    @Column(name = "indicaciones", columnDefinition = "TEXT")
    private String indicaciones;
}
