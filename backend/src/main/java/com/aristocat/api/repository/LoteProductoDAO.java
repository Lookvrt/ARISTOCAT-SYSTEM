package com.aristocat.api.repository;

import com.aristocat.api.entity.LoteProducto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LoteProductoDAO extends JpaRepository<LoteProducto, Integer> {
    List<LoteProducto> findByCantidadGreaterThan(Integer cantidad);
    List<LoteProducto> findByProductoIdProductoAndCantidadGreaterThanOrderByFechaVencimientoAsc(Integer idProducto, Integer cantidad);
    Optional<LoteProducto> findByProductoIdProductoAndCodigoLote(Integer idProducto, String codigoLote);
}