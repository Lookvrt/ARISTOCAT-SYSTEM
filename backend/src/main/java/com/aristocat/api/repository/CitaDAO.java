package com.aristocat.api.repository;

import com.aristocat.api.entity.Cita;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface CitaDAO extends JpaRepository<Cita, Integer> {
    List<Cita> findByTipoServicioIgnoreCase(String tipoServicio);
    List<Cita> findByEstadoIgnoreCase(String estado);
    boolean existsByFechaHoraAndEstadoNot(LocalDateTime fechaHora, String estado);
}
