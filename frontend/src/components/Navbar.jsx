const ETIQUETA_ROL = {
  RECEPCIONISTA: 'Recepcionista',
  MEDICO_VETERINARIO: 'Médico Veterinario',
  ASISTENTE_VETERINARIO: 'Asistente Veterinario',
  ESTETISTA: 'Estetista Animal',
  ENCARGADO_FARMACIA: 'Encargado de Farmacia',
  CONDUCTOR: 'Conductor Aristocar',
  ADMINISTRADOR: 'Administrador de Sede',
};

const iniciales = (nombre = '') =>
    nombre
        .split(/[\s._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('') || 'U';

export default function Navbar({ user, tabs = [], activeTab, onSelectTab, onLogout }) {
  const nombreUsuario = user?.username || user?.usuario || '';

  return (
      <header className="topbar">
        {/* Franja institucional */}
        <div className="topbar-banner">
          <div className="topbar-banner-inner">
            <span className="topbar-banner-tag">Clínica Veterinaria Aristocat · Sede Los Olivos</span>
            <span>Av. Universitaria con Av. Santiago Antúnez de Mayolo · Lima Norte</span>
          </div>
        </div>

        {/* Cabecera principal */}
        <div className="topbar-inner">
          <div className="brand-box">
            <img
                className="brand-logo-img"
                src="/images/logo-clinica-veterinaria.png"
                alt="Logo Clínica Veterinaria Aristocat"
            />
            <div className="brand-text">
              <div className="brand-title">
                Aristo<span>cat</span>
              </div>
              <span className="brand-subtitle">Plataforma Clínica y Operativa</span>
            </div>
          </div>

          <div className="topbar-actions" role="region" aria-label="Sesión">
            {user && (
                <>
              <span className="user-pill" title="Rol activo">
                <span className="user-avatar" aria-hidden="true">{iniciales(nombreUsuario)}</span>
                {nombreUsuario}
                <span className="user-role">· {ETIQUETA_ROL[user.rol] || user.rol}</span>
              </span>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={onLogout}>
                    <span className="material-symbols-outlined" aria-hidden="true">logout</span>
                    Cerrar sesión
                  </button>
                </>
            )}
          </div>
        </div>

        {/* Navegación por módulos */}
        {user && tabs.length > 0 && (
            <div className="nav-bar-wrap">
              <nav className="nav-tabs" aria-label="Módulos operativos">
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                      <a
                          key={tab.id}
                          href={tab.path}
                          className={`nav-tab ${isActive ? 'active' : ''}`}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={(e) => {
                            // Permite abrir en otra pestaña con Ctrl/Cmd + clic
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            onSelectTab(tab.id);
                          }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">{tab.icon}</span>
                        {tab.label}
                      </a>
                  );
                })}
              </nav>
            </div>
        )}
      </header>
  );
}