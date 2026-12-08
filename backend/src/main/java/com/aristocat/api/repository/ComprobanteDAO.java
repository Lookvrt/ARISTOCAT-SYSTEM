package com.aristocat.api.repository;

import com.aristocat.api.entity.Comprobante;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ComprobanteDAO extends JpaRepository<Comprobante, Integer> {
    @Query("select coalesce(max(c.correlativo), 0) from Comprobante c where c.serie = :serie")
    Integer obtenerUltimoCorrelativo(@Param("serie") String serie);

    boolean existsByCitaIdCita(Integer idCita);
}