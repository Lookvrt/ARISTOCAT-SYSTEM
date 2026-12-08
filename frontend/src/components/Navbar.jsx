const TABS = [
  { id: 'recepcion', label: 'Recepción y Citas', icon: 'calendar_month' },
  { id: 'clinica', label: 'Atención Médica y Triaje', icon: 'stethoscope' },
  { id: 'logistica', label: 'Estética y Aristocar Deluxe', icon: 'pets' },
  { id: 'inventario', label: 'Farmacia y Facturación', icon: 'medication' },
];

const iniciales = (nombre = '') =>
    nombre
        .split(/[\s._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('') || 'U';

export default function Navbar({ user, activeTab, onSelectTab, onLogout }) {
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
                <span className="user-role">· {user.rol}</span>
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
        {user && (
            <div className="nav-bar-wrap">
              <nav className="nav-tabs" aria-label="Módulos operativos">
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                      <button
                          key={tab.id}
                          type="button"
                          className={`nav-tab ${isActive ? 'active' : ''}`}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => onSelectTab(tab.id)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">{tab.icon}</span>
                        {tab.label}
                      </button>
                  );
                })}
              </nav>
            </div>
        )}
      </header>
  );
}