package com.aristocat.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "mascota")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Mascota {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_mascota")
    private Integer idMascota;

    @ManyToOne(optional = false)
    @JoinColumn(name = "id_cliente", nullable = false)
    private Cliente cliente;

    @Column(name = "codigo_ficha", length = 20, unique = true, nullable = false)
    private String codigoFicha;

    @Column(name = "nombre", length = 50, nullable = false)
    private String nombre;

    @Column(name = "especie", length = 30, nullable = false)
    private String especie;

    @Column(name = "raza", length = 50)
    private String raza;

    @Column(name = "sexo", length = 1)
    private String sexo;

    @Column(name = "fecha_nacimiento")
    private LocalDate fechaNacimiento;
}
