package com.aristocat.api.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

// CUS-08: cabecera del comprobante de pago emitido
@Entity
@Table(name = "comprobante", uniqueConstraints = @UniqueConstraint(columnNames = {"serie", "correlativo"}))
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Comprobante {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_comprobante")
    private Integer idComprobante;

    @Column(name = "tipo_comprobante", length = 10, nullable = false)
    private String tipoComprobante;

    @Column(name = "serie", length = 4, nullable = false)
    private String serie;

    @Column(name = "correlativo", nullable = false)
    private Integer correlativo;

    @Column(name = "numero_comprobante", length = 15, unique = true, nullable = false)
    private String numeroComprobante;

    @Column(name = "fecha_emision", nullable = false)
    private LocalDateTime fechaEmision;

    // DNI (boleta) o RUC (factura)
    @Column(name = "documento_cliente", length = 11, nullable = false)
    private String documentoCliente;

    @Column(name = "nombre_cliente", length = 150, nullable = false)
    private String nombreCliente;

    // Opcional: cita atendida que se está cobrando
    @ManyToOne
    @JoinColumn(name = "id_cita")
    private Cita cita;

    @Column(name = "subtotal", precision = 10, scale = 2, nullable = false)
    private BigDecimal subtotal;

    @Column(name = "igv", precision = 10, scale = 2, nullable = false)
    private BigDecimal igv;

    @Column(name = "total", precision = 10, scale = 2, nullable = false)
    private BigDecimal total;
}