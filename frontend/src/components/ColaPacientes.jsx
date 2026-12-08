const claseEstado = (estado) =>
    estado === 'Atendida'
        ? 'badge-ok'
        : estado === 'Cancelada'
            ? 'badge-danger'
            : estado === 'Confirmada' || estado === 'En Atención'
                ? 'badge-info'
                : 'badge-warn';

// Pacientes en espera. Al elegir uno, la pantalla carga su información.
export default function ColaPacientes({
                                          citas,
                                          mascotaDe,
                                          seleccionadoId,
                                          onSelect,
                                          listos = [],
                                          etiquetaListo = 'Triaje listo',
                                          mensajeVacio = 'No hay pacientes en espera en esta etapa.',
                                      }) {
    if (citas.length === 0) {
        return (
            <div className="hint hint-ok" role="status">
                <span className="material-symbols-outlined" aria-hidden="true">task_alt</span>
                {mensajeVacio}
            </div>
        );
    }
    return (
        <div className="queue-grid" role="group" aria-label="Pacientes en espera">
            {citas.map((c) => {
                const m = mascotaDe(c);
                const seleccionado = String(c.idCita) === String(seleccionadoId);
                return (
                    <button
                        key={c.idCita}
                        type="button"
                        className={`queue-card ${seleccionado ? 'selected' : ''}`}
                        aria-pressed={seleccionado}
                        onClick={() => onSelect(c)}
                    >
                        <span className="queue-row">
                            <span className="queue-name">
                                {m?.nombre || `Mascota #${c.idMascota}`}
                                {m?.especie ? ` · ${m.especie}` : ''}
                            </span>
                            <span className="cell-code">#{c.idCita}</span>
                        </span>
                        <span className="queue-row">
                            <span className="queue-meta">
                                {c.tipoServicio} · {c.fechaHora?.replace('T', ' ').slice(11, 16)}
                            </span>
                            {listos.includes(c.idCita) ? (
                                <span className="badge badge-ok">{etiquetaListo}</span>
                            ) : (
                                <span className={`badge ${seleccionado ? 'badge-info' : claseEstado(c.estado)}`}>
                                    {seleccionado ? 'Seleccionado' : c.estado}
                                </span>
                            )}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}