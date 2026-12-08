package com.aristocat.api.repository;

import com.aristocat.api.entity.Mascota;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface MascotaDAO extends JpaRepository<Mascota, Integer> {
    Optional<Mascota> findByCodigoFicha(String codigoFicha);
    List<Mascota> findByClienteIdCliente(Integer idCliente);
}
