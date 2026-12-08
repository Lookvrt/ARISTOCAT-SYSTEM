import { useState, useEffect, useRef } from 'react';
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
  { id: 'recepcion', path: '/recepcion', label: 'Recepción y Citas', icon: 'calendar_month', roles: [REC, ADM] },
  { id: 'clinica', path: '/atencion-medica', label: 'Atención Médica y Triaje', icon: 'stethoscope', roles: [MED, ASI, ADM] },
  { id: 'logistica', path: '/estetica-transporte', label: 'Estética y Aristocar Deluxe', icon: 'pets', roles: [EST, CON, ADM] },
  { id: 'inventario', path: '/inventario', label: 'Farmacia y Facturación', icon: 'medication', roles: [REC, FAR, ADM] },
];

const RUTA_LOGIN = '/login';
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
  const [ruta, setRuta] = useState(window.location.pathname);
  const [aviso, setAviso] = useState('');
  // Si entran a /inventario sin sesión, se recuerda para abrirla después del login
  const destino = useRef(['/', RUTA_LOGIN].includes(window.location.pathname) ? null : window.location.pathname);

  const tabs = modulosDe(user?.rol);
  const moduloActivo = tabs.find((t) => t.path === ruta);

  const navegar = (path, reemplazar = false) => {
    if (path !== window.location.pathname) {
      window.history[reemplazar ? 'replaceState' : 'pushState'](null, '', path);
    }
    setRuta(path);
  };

  // Botones atrás/adelante del navegador
  useEffect(() => {
    const alCambiar = () => setRuta(window.location.pathname);
    window.addEventListener('popstate', alCambiar);
    return () => window.removeEventListener('popstate', alCambiar);
  }, []);

  // Sin sesión → /login. Con sesión y ruta inexistente o no permitida → primer módulo del rol.
  useEffect(() => {
    if (!user) {
      if (ruta !== RUTA_LOGIN) {
        if (ruta !== '/') destino.current = ruta;
        navegar(RUTA_LOGIN, true);
      }
      return;
    }
    if (!moduloActivo && tabs[0]) navegar(tabs[0].path, true);
  }, [user, ruta]); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrarSesion = (mensaje = '') => {
    localStorage.removeItem('aristocat_user');
    localStorage.removeItem('aristocat_token');
    destino.current = null;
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
    document.title = user && moduloActivo ? `${moduloActivo.label} | ${TITULO_BASE}` : `Iniciar sesión | ${TITULO_BASE}`;
  }, [user, moduloActivo]);

  const handleLogin = (userData) => {
    const permitidos = modulosDe(userData.rol);
    const pedido = permitidos.find((m) => m.path === destino.current);
    destino.current = null;
    setAviso('');
    setUser(userData);
    if (pedido || permitidos[0]) navegar((pedido || permitidos[0]).path, true);
  };

  const irAModulo = (id) => {
    const modulo = tabs.find((t) => t.id === id);
    if (modulo) navegar(modulo.path);
  };

  const puedeCobrar = tabs.some((t) => t.id === 'inventario');
  const tabActiva = moduloActivo?.id;

  return (
      <div className="app-shell">
        <Navbar
            user={user}
            tabs={tabs}
            activeTab={tabActiva}
            onSelectTab={irAModulo}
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
                  <RecepcionCitas onIrAComprobante={puedeCobrar ? () => irAModulo('inventario') : undefined} />
              )}
              {tabActiva === 'clinica' && <AtencionMedica rol={user.rol} />}
              {tabActiva === 'logistica' && <EsteticaTransporte rol={user.rol} />}
              {tabActiva === 'inventario' && <InventarioComprobantes rol={user.rol} />}
            </main>
        )}
      </div>
  );
}