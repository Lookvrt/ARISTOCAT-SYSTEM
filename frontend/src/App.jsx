import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import AuthLogin from './modules/AuthLogin';
import RecepcionCitas from './modules/RecepcionCitas';
import AtencionMedica from './modules/AtencionMedica';
import EsteticaTransporte from './modules/EsteticaTransporte';
import InventarioComprobantes from './modules/InventarioComprobantes';

// Roles tal como se guardan en la columna usuario.rol
const REC = 'RECEPCIONISTA';
const MED = 'MEDICO_VETERINARIO';
const ASI = 'ASISTENTE_VETERINARIO';
const EST = 'ESTETISTA';
const FAR = 'ENCARGADO_FARMACIA';
const CON = 'CONDUCTOR';
const ADM = 'ADMINISTRADOR';

// Módulos y roles autorizados (debe coincidir con SecurityConfig en el backend)
const MODULOS = [
  { id: 'recepcion', label: 'Recepción y Citas', icon: 'calendar_month', roles: [REC, ADM] },
  { id: 'clinica', label: 'Atención Médica y Triaje', icon: 'stethoscope', roles: [MED, ASI, ADM] },
  { id: 'logistica', label: 'Estética y Aristocar Deluxe', icon: 'pets', roles: [EST, CON, ADM] },
  { id: 'inventario', label: 'Farmacia y Facturación', icon: 'medication', roles: [REC, FAR, ADM] },
];

const TITULO_BASE = 'Aristocat · Sede Los Olivos';

// Lee el vencimiento (exp) del JWT sin librerías
function tokenVigente(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

function leerSesion() {
  try {
    const saved = JSON.parse(localStorage.getItem('aristocat_user'));
    const token = localStorage.getItem('aristocat_token');
    return saved && token && tokenVigente(token) ? saved : null;
  } catch {
    return null;
  }
}

const modulosDe = (rol) => MODULOS.filter((m) => m.roles.includes(rol));

export default function App() {
  const [user, setUser] = useState(leerSesion);
  const [activeTab, setActiveTab] = useState(() => modulosDe(leerSesion()?.rol)[0]?.id);
  const [aviso, setAviso] = useState('');

  const tabs = modulosDe(user?.rol);
  const tabActiva = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0]?.id;

  const cerrarSesion = (mensaje = '') => {
    localStorage.removeItem('aristocat_user');
    localStorage.removeItem('aristocat_token');
    setUser(null);
    setAviso(mensaje);
  };

  // El backend responde 401 cuando el token venció o no es válido
  useEffect(() => {
    const alExpirar = () => cerrarSesion('Tu sesión expiró. Inicia sesión nuevamente.');
    window.addEventListener('aristocat:sesion-expirada', alExpirar);
    return () => window.removeEventListener('aristocat:sesion-expirada', alExpirar);
  }, []);

  // Título de la pestaña del navegador según el módulo activo
  useEffect(() => {
    const modulo = tabs.find((t) => t.id === tabActiva);
    document.title = user && modulo ? `${modulo.label} | ${TITULO_BASE}` : `Iniciar sesión | ${TITULO_BASE}`;
  }, [user, tabActiva]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogin = (userData) => {
    setAviso('');
    setUser(userData);
    setActiveTab(modulosDe(userData.rol)[0]?.id);
  };

  const puedeCobrar = tabs.some((t) => t.id === 'inventario');

  return (
      <div className="app-shell">
        <Navbar
            user={user}
            tabs={tabs}
            activeTab={tabActiva}
            onSelectTab={setActiveTab}
            onLogout={() => cerrarSesion()}
        />

        {!user ? (
            <AuthLogin onLoginSuccess={handleLogin} aviso={aviso} />
        ) : (
            <main className="main-container">
              {tabs.length === 0 && (
                  <div className="alert alert-warn" role="alert">
                    <span className="material-symbols-outlined" aria-hidden="true">lock</span>
                    <span className="alert-text">Tu rol no tiene módulos asignados. Contacta al administrador de la sede.</span>
                  </div>
              )}
              {tabActiva === 'recepcion' && (
                  <RecepcionCitas onIrAComprobante={puedeCobrar ? () => setActiveTab('inventario') : undefined} />
              )}
              {tabActiva === 'clinica' && <AtencionMedica rol={user.rol} />}
              {tabActiva === 'logistica' && <EsteticaTransporte rol={user.rol} />}
              {tabActiva === 'inventario' && <InventarioComprobantes rol={user.rol} />}
            </main>
        )}
      </div>
  );
}