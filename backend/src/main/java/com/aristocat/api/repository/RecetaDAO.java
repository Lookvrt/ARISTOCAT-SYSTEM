package com.aristocat.api.repository;

import com.aristocat.api.entity.RecetaMedica;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface RecetaDAO extends JpaRepository<RecetaMedica, Integer> {
    Optional<RecetaMedica> findByAtencionMedicaIdAtencion(Integer idAtencion);
    Optional<RecetaMedica> findByAtencionMedicaCitaIdCita(Integer idCita);
}
