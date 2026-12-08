import { useState } from 'react';
import Navbar from './components/Navbar';
import AuthLogin from './modules/AuthLogin';
import RecepcionCitas from './modules/RecepcionCitas';
import AtencionMedica from './modules/AtencionMedica';
import EsteticaTransporte from './modules/EsteticaTransporte';
import InventarioComprobantes from './modules/InventarioComprobantes';

const TAB_POR_ROL = {
  Recepcionista: 'recepcion',
  'Médico Veterinario': 'clinica',
  'Asistente Veterinario': 'clinica',
  'Estetista Animal': 'logistica',
  'Conductor Aristocar': 'logistica',
  'Encargado de Farmacia': 'inventario',
  Administrador: 'recepcion',
  'Administrador de Sede': 'recepcion',
};

function leerSesion() {
  try {
    const saved = localStorage.getItem('aristocat_user');
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(leerSesion);
  const [activeTab, setActiveTab] = useState(() => TAB_POR_ROL[leerSesion()?.rol] || 'recepcion');

  const handleLogin = (userData) => {
    setUser(userData);
    setActiveTab(TAB_POR_ROL[userData.rol] || 'recepcion');
  };

  const handleLogout = () => {
    localStorage.removeItem('aristocat_user');
    localStorage.removeItem('aristocat_token');
    setUser(null);
  };

  return (
      <div className="app-shell">
        <Navbar
            user={user}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onLogout={handleLogout}
        />

        {!user ? (
            <AuthLogin onLoginSuccess={handleLogin} />
        ) : (
            <main className="main-container">
              {activeTab === 'recepcion' && <RecepcionCitas onIrAComprobante={() => setActiveTab('inventario')} />}
              {activeTab === 'clinica' && <AtencionMedica />}
              {activeTab === 'logistica' && <EsteticaTransporte />}
              {activeTab === 'inventario' && <InventarioComprobantes />}
            </main>
        )}
      </div>
  );
}