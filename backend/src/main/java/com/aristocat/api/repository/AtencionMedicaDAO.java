package com.aristocat.api.repository;

import com.aristocat.api.entity.AtencionMedica;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface AtencionMedicaDAO extends JpaRepository<AtencionMedica, Integer> {
    List<AtencionMedica> findByHistoriaClinicaIdHistoriaOrderByFechaAtencionDesc(Integer idHistoria);
    boolean existsByCitaIdCita(Integer idCita);
}
