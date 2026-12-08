// Barra lateral agrupada por área. En pantallas pequeñas se abre como menú desplegable.
export default function Sidebar({ grupos, activeId, abierto, onNavigate, onCerrar }) {
    return (
        <>
            {abierto && <div className="sidebar-backdrop" onClick={onCerrar} aria-hidden="true" />}
            <aside className={`sidebar ${abierto ? 'is-open' : ''}`} id="menu-lateral" aria-label="Menú principal">
                <nav>
                    {grupos.map((grupo) => (
                        <div key={grupo.nombre} className="sidebar-group">
                            <div className="sidebar-group-title">{grupo.nombre}</div>
                            {grupo.items.map((item) => {
                                const activo = item.id === activeId;
                                return (
                                    <a
                                        key={item.id}
                                        href={item.path}
                                        className={`sidebar-link ${activo ? 'active' : ''}`}
                                        aria-current={activo ? 'page' : undefined}
                                        onClick={(e) => {
                                            // Ctrl/Cmd + clic abre el módulo en otra pestaña
                                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                                            e.preventDefault();
                                            onNavigate(item.id);
                                        }}
                                    >
                                        <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
                                        {item.label}
                                    </a>
                                );
                            })}
                        </div>
                    ))}
                </nav>
            </aside>
        </>
    );
}