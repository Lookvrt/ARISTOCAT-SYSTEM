package com.aristocat.api.repository;

import com.aristocat.api.entity.Triaje;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface TriajeDAO extends JpaRepository<Triaje, Integer> {
    Optional<Triaje> findByCitaIdCita(Integer idCita);
}
