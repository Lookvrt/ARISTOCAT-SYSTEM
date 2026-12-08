import { useState, useEffect, useRef, useMemo } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import AuthLogin from './modules/auth/AuthLogin';
import Citas from './modules/recepcion/Citas';
import ClientesMascotas from './modules/recepcion/ClientesMascotas';
import Triaje from './modules/clinica/Triaje';
import ConsultaMedica from './modules/clinica/ConsultaMedica';
import Estetica from './modules/logistica/Estetica';
import RutasAristocar from './modules/logistica/RutasAristocar';
import Inventario from './modules/farmacia/Inventario';
import Comprobantes from './modules/farmacia/Comprobantes';

const REC = 'RECEPCIONISTA';
const MED = 'MEDICO_VETERINARIO';
const ASI = 'ASISTENTE_VETERINARIO';
const EST = 'ESTETISTA';
const FAR = 'ENCARGADO_FARMACIA';
const CON = 'CONDUCTOR';
const ADM = 'ADMINISTRADOR';

// 8 pantallas agrupadas por área funcional (coincide con SecurityConfig del backend)
const PANTALLAS = [
  { id: 'citas', grupo: 'Atención', path: '/recepcion/citas', label: 'Citas', icon: 'calendar_month', roles: [REC, ADM] },
  { id: 'clientes', grupo: 'Atención', path: '/recepcion/clientes', label: 'Clientes y mascotas', icon: 'pets', roles: [REC, ADM] },
  { id: 'triaje', grupo: 'Atención', path: '/clinica/triaje', label: 'Triaje', icon: 'monitor_heart', roles: [ASI, MED, ADM] },
  { id: 'consulta', grupo: 'Atención', path: '/clinica/consulta', label: 'Consulta médica', icon: 'stethoscope', roles: [MED, ADM] },
  { id: 'estetica', grupo: 'Operaciones', path: '/logistica/estetica', label: 'Estética', icon: 'content_cut', roles: [EST, ADM] },
  { id: 'rutas', grupo: 'Operaciones', path: '/logistica/rutas', label: 'Rutas Aristocar', icon: 'local_shipping', roles: [CON, ADM] },
  { id: 'inventario', grupo: 'Farmacia y caja', path: '/farmacia/inventario', label: 'Inventario', icon: 'inventory_2', roles: [FAR, ADM] },
  { id: 'comprobantes', grupo: 'Farmacia y caja', path: '/farmacia/comprobantes', label: 'Comprobantes', icon: 'receipt_long', roles: [REC, FAR, ADM] },
];

const ORDEN_GRUPOS = ['Atención', 'Operaciones', 'Farmacia y caja'];
const RUTA_LOGIN = '/login';
const TITULO_BASE = 'Aristocat · Sede Los Olivos';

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

const pantallasDe = (rol) => PANTALLAS.filter((p) => p.roles.includes(rol));

export default function App() {
  const [user, setUser] = useState(leerSesion);
  const [ruta, setRuta] = useState(window.location.pathname);
  const [aviso, setAviso] = useState('');
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [triajesSesion, setTriajesSesion] = useState({});
  const [mascotaCitaPrevia, setMascotaCitaPrevia] = useState('');

  const destino = useRef(['/', RUTA_LOGIN].includes(window.location.pathname) ? null : window.location.pathname);

  const permitidas = useMemo(() => pantallasDe(user?.rol), [user?.rol]);
  const pantallaActiva = permitidas.find((p) => p.path === ruta);

  const gruposSidebar = useMemo(
      () =>
          ORDEN_GRUPOS.map((nombre) => ({
            nombre,
            items: permitidas.filter((p) => p.grupo === nombre),
          })).filter((g) => g.items.length > 0),
      [permitidas]
  );

  const navegar = (path, reemplazar = false) => {
    if (path !== window.location.pathname) {
      window.history[reemplazar ? 'replaceState' : 'pushState'](null, '', path);
    }
    setRuta(path);
    setMenuAbierto(false);
  };

  useEffect(() => {
    const alCambiar = () => {
      setRuta(window.location.pathname);
      setMenuAbierto(false);
    };
    window.addEventListener('popstate', alCambiar);
    return () => window.removeEventListener('popstate', alCambiar);
  }, []);

  useEffect(() => {
    if (!user) {
      if (ruta !== RUTA_LOGIN) {
        if (ruta !== '/') destino.current = ruta;
        navegar(RUTA_LOGIN, true);
      }
      return;
    }
    if (!pantallaActiva && permitidas[0]) {
      navegar(permitidas[0].path, true);
    }
  }, [user, ruta]); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrarSesion = (mensaje = '') => {
    localStorage.removeItem('aristocat_user');
    localStorage.removeItem('aristocat_token');
    destino.current = null;
    setMenuAbierto(false);
    setTriajesSesion({});
    setUser(null);
    setAviso(mensaje);
  };

  useEffect(() => {
    const alExpirar = () => cerrarSesion('Tu sesión expiró. Inicia sesión nuevamente.');
    window.addEventListener('aristocat:sesion-expirada', alExpirar);
    return () => window.removeEventListener('aristocat:sesion-expirada', alExpirar);
  }, []);

  useEffect(() => {
    document.title = user && pantallaActiva ? `${pantallaActiva.label} | ${TITULO_BASE}` : `Iniciar sesión | ${TITULO_BASE}`;
  }, [user, pantallaActiva]);

  const handleLogin = (userData) => {
    const lista = pantallasDe(userData.rol);
    const pedido = lista.find((p) => p.path === destino.current);
    destino.current = null;
    setAviso('');
    setUser(userData);
    if (pedido || lista[0]) navegar((pedido || lista[0]).path, true);
  };

  const irAPantalla = (id) => {
    const p = permitidas.find((item) => item.id === id);
    if (p) navegar(p.path);
  };

  const registrarTriajeEnSesion = (idCita, datosTriaje) => {
    setTriajesSesion((prev) => ({ ...prev, [idCita]: datosTriaje }));
  };

  const puedeCobrar = permitidas.some((p) => p.id === 'comprobantes');
  const activaId = pantallaActiva?.id;

  return (
      <div className="app-shell">
        <Navbar
            user={user}
            menuAbierto={menuAbierto}
            onToggleMenu={() => setMenuAbierto((v) => !v)}
            onLogout={() => cerrarSesion()}
        />

        {!user ? (
            <AuthLogin onLoginSuccess={handleLogin} aviso={aviso} />
        ) : (
            <div className="app-body">
              {gruposSidebar.length > 0 && (
                  <Sidebar
                      grupos={gruposSidebar}
                      activeId={activaId}
                      abierto={menuAbierto}
                      onNavigate={irAPantalla}
                      onCerrar={() => setMenuAbierto(false)}
                  />
              )}

              <main className="main-container">
                {permitidas.length === 0 && (
                    <div className="alert alert-warn" role="alert">
                      <span className="material-symbols-outlined" aria-hidden="true">lock</span>
                      <span className="alert-text">Tu rol no tiene módulos asignados. Contacta al administrador de la sede.</span>
                    </div>
                )}

                {activaId === 'citas' && (
                    <Citas
                        mascotaInicial={mascotaCitaPrevia}
                        onLimpiarMascotaInicial={() => setMascotaCitaPrevia('')}
                        onIrAClientes={() => irAPantalla('clientes')}
                        onIrAComprobante={puedeCobrar ? () => irAPantalla('comprobantes') : undefined}
                    />
                )}

                {activaId === 'clientes' && (
                    <ClientesMascotas
                        onAgendarParaMascota={(idMascota) => {
                          setMascotaCitaPrevia(String(idMascota));
                          irAPantalla('citas');
                        }}
                    />
                )}

                {activaId === 'triaje' && (
                    <Triaje
                        triajes={triajesSesion}
                        onTriajeRegistrado={registrarTriajeEnSesion}
                    />
                )}

                {activaId === 'consulta' && (
                    <ConsultaMedica triajes={triajesSesion} />
                )}

                {activaId === 'estetica' && <Estetica />}
                {activaId === 'rutas' && <RutasAristocar />}
                {activaId === 'inventario' && <Inventario />}
                {activaId === 'comprobantes' && <Comprobantes />}
              </main>
            </div>
        )}
      </div>
  );
}