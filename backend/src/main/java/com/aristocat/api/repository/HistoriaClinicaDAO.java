package com.aristocat.api.repository;

import com.aristocat.api.entity.HistoriaClinica;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface HistoriaClinicaDAO extends JpaRepository<HistoriaClinica, Integer> {
    Optional<HistoriaClinica> findByMascotaIdMascota(Integer idMascota);
}
