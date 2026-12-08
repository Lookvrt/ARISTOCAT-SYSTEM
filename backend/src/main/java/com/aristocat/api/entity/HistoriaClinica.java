package com.aristocat.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "historia_clinica")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HistoriaClinica {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_historia")
    private Integer idHistoria;

    @OneToOne(optional = false)
    @JoinColumn(name = "id_mascota", unique = true, nullable = false)
    private Mascota mascota;

    @Column(name = "numero_expediente", length = 20, unique = true, nullable = false)
    private String numeroExpediente;

    @Column(name = "fecha_apertura", nullable = false)
    private LocalDate fechaApertura;
}
