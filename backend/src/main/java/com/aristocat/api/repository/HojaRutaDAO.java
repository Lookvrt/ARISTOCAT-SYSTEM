package com.aristocat.api.repository;

import com.aristocat.api.entity.HojaRuta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface HojaRutaDAO extends JpaRepository<HojaRuta, Integer> {
    Optional<HojaRuta> findByCitaIdCita(Integer idCita);
    List<HojaRuta> findByEstadoTrasladoIgnoreCase(String estadoTraslado);
}