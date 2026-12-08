package com.aristocat.api.repository;

import com.aristocat.api.entity.DetalleComprobante;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DetalleComprobanteDAO extends JpaRepository<DetalleComprobante, Integer> {
    List<DetalleComprobante> findByComprobanteIdComprobante(Integer idComprobante);
}