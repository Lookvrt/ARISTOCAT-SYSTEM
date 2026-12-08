package com.aristocat.api.service;

import com.aristocat.api.dto.CitaRequest;
import com.aristocat.api.dto.MascotaRequest;
import com.aristocat.api.entity.*;
import com.aristocat.api.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class RecepcionCitaService {

    private final ClienteDAO clienteDAO;
    private final MascotaDAO mascotaDAO;
    private final HistoriaClinicaDAO historiaClinicaDAO;
    private final CitaDAO citaDAO;
    private final HojaRutaDAO hojaRutaDAO;

    // CUS-02: Gestionar Cliente y Mascota
    public Cliente registrarCliente(Cliente cliente) {
        if (cliente.getDni() == null || !cliente.getDni().matches("\\d{8}")) {
            throw new IllegalArgumentException("El DNI debe contener exactamente 8 dígitos numéricos.");
        }
        if (cliente.getIdCliente() == null && clienteDAO.existsByDni(cliente.getDni())) {
            throw new IllegalArgumentException("Ya existe un cliente registrado con el DNI " + cliente.getDni());
        }
        return clienteDAO.save(cliente);
    }

    public List<Cliente> listarClientes() {
        return clienteDAO.findAll();
    }

    public Map<String, Object> buscarPorDni(String dni) {
        Cliente cliente = clienteDAO.findByDni(dni)
                .orElseThrow(() -> new IllegalArgumentException("No se encontró ningún cliente con DNI " + dni));
        List<Mascota> mascotas = mascotaDAO.findByClienteIdCliente(cliente.getIdCliente());
        return Map.of("cliente", cliente, "mascotas", mascotas);
    }

    @Transactional
    public Mascota registrarMascota(MascotaRequest request) {
        Cliente cliente = clienteDAO.findById(request.getIdCliente())
                .orElseThrow(() -> new IllegalArgumentException("El cliente seleccionado no existe."));

        String codigoFicha = (request.getCodigoFicha() != null && !request.getCodigoFicha().isBlank())
                ? request.getCodigoFicha().trim().toUpperCase()
                : String.format("FICH-%04d", mascotaDAO.count() + 1);

        Mascota mascota = Mascota.builder()
                .cliente(cliente)
                .codigoFicha(codigoFicha)
                .nombre(request.getNombre())
                .especie(request.getEspecie())
                .raza(request.getRaza())
                .sexo(request.getSexo())
                .fechaNacimiento(request.getFechaNacimiento())
                .build();

        Mascota guardada = mascotaDAO.save(mascota);

        // Apertura automática de Historia Clínica (relación 1:1)
        HistoriaClinica hc = HistoriaClinica.builder()
                .mascota(guardada)
                .numeroExpediente(String.format("EXP-%04d", guardada.getIdMascota()))
                .fechaApertura(LocalDate.now())
                .build();
        historiaClinicaDAO.save(hc);

        return guardada;
    }

    public List<Mascota> listarMascotas() {
        return mascotaDAO.findAll();
    }

    public Mascota buscarPorCodigoFicha(String codigoFicha) {
        return mascotaDAO.findByCodigoFicha(codigoFicha.trim().toUpperCase())
                .orElseThrow(() -> new IllegalArgumentException("No existe mascota con ficha " + codigoFicha));
    }

    // CUS-03: Agendar Cita Médica / Estética (<<include>> CUS-02, <<extend>> CUS-09)
    @Transactional
    public Cita agendarCita(CitaRequest request) {
        Mascota mascota = mascotaDAO.findById(request.getIdMascota())
                .orElseThrow(() -> new IllegalArgumentException("La mascota seleccionada no existe."));

        if (request.getFechaHora() == null) {
            throw new IllegalArgumentException("Debe especificar la fecha y hora de la cita.");
        }

        if (citaDAO.existsByFechaHoraAndEstadoNot(request.getFechaHora(), "Cancelada")) {
            throw new IllegalStateException("Cruce de horario: ya existe una cita programada en esa fecha y hora.");
        }

        Cita cita = Cita.builder()
                .mascota(mascota)
                .fechaHora(request.getFechaHora())
                .tipoServicio(request.getTipoServicio())
                .estado("Programada")
                .build();

        Cita citaGuardada = citaDAO.save(cita);

        // Extensión opcional CUS-09: Transporte Aristocar Deluxe
        if (Boolean.TRUE.equals(request.getIncluirTransporte())) {
            String origen = (request.getDireccionOrigen() != null && !request.getDireccionOrigen().isBlank())
                    ? request.getDireccionOrigen()
                    : mascota.getCliente().getDireccion();
            String destino = (request.getDireccionDestino() != null && !request.getDireccionDestino().isBlank())
                    ? request.getDireccionDestino()
                    : "Veterinaria Aristocat - Sede Los Olivos";

            HojaRuta ruta = HojaRuta.builder()
                    .cita(citaGuardada)
                    .direccionOrigen(origen != null ? origen : "Domicilio Cliente - Lima Norte")
                    .direccionDestino(destino)
                    .horaProgramada(request.getHoraProgramada() != null
                            ? request.getHoraProgramada()
                            : request.getFechaHora().minusMinutes(30))
                    .estadoTraslado("Pendiente")
                    .build();
            hojaRutaDAO.save(ruta);
        }

        return citaGuardada;
    }

    public List<Cita> listarCitas() {
        return citaDAO.findAll();
    }

    // CUS-03: reprogramar una cita verificando disponibilidad horaria
    @Transactional
    public Cita reprogramarCita(Integer idCita, LocalDateTime nuevaFechaHora) {
        Cita cita = citaDAO.findById(idCita)
                .orElseThrow(() -> new IllegalArgumentException("Cita no encontrada."));

        if (nuevaFechaHora == null) {
            throw new IllegalArgumentException("Debe especificar la nueva fecha y hora de la cita.");
        }
        if ("Atendida".equalsIgnoreCase(cita.getEstado()) || "Cancelada".equalsIgnoreCase(cita.getEstado())) {
            throw new IllegalStateException("Solo se pueden reprogramar citas programadas o confirmadas.");
        }
        if (!nuevaFechaHora.equals(cita.getFechaHora())
                && citaDAO.existsByFechaHoraAndEstadoNot(nuevaFechaHora, "Cancelada")) {
            throw new IllegalStateException("Cruce de horario: ya existe una cita programada en esa fecha y hora.");
        }

        cita.setFechaHora(nuevaFechaHora);
        cita.setEstado("Programada"); // la nueva fecha debe confirmarse nuevamente
        return citaDAO.save(cita);
    }

    public Cita actualizarEstadoCita(Integer idCita, String nuevoEstado) {
        Cita cita = citaDAO.findById(idCita)
                .orElseThrow(() -> new IllegalArgumentException("Cita no encontrada."));
        cita.setEstado(nuevoEstado);
        return citaDAO.save(cita);
    }
}
