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

export default function Navbar({ user, menuAbierto = false, onToggleMenu, onLogout }) {
  const nombreUsuario = user?.username || user?.usuario || '';

  return (
      <header className="topbar">
        <div className="topbar-banner">
          <div className="topbar-banner-inner">
            <span className="topbar-banner-tag">Clínica Veterinaria Aristocat · Sede Los Olivos</span>
            <span>Av. Universitaria con Av. Santiago Antúnez de Mayolo · Lima Norte</span>
          </div>
        </div>

        <div className="topbar-inner">
          <div className="brand-box">
            {user && onToggleMenu && (
                <button
                    type="button"
                    className="btn btn-outline btn-sm sidebar-toggle"
                    aria-expanded={menuAbierto}
                    aria-controls="menu-lateral"
                    aria-label={menuAbierto ? 'Cerrar menú de módulos' : 'Abrir menú de módulos'}
                    onClick={onToggleMenu}
                >
              <span className="material-symbols-outlined" aria-hidden="true">
                {menuAbierto ? 'close' : 'menu'}
              </span>
                  Menú
                </button>
            )}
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
      </header>
  );
}