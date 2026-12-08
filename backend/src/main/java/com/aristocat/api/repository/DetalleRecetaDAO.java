package com.aristocat.api.repository;

import com.aristocat.api.entity.DetalleReceta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface DetalleRecetaDAO extends JpaRepository<DetalleReceta, Integer> {
    List<DetalleReceta> findByRecetaMedicaIdReceta(Integer idReceta);
}