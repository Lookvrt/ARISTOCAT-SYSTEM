import axios from 'axios';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 10000,
});

const esLogin = (config) => (config?.url || '').includes('/auth/login');

// Adjunta el token JWT en cada petición, excepto en el login
axiosClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('aristocat_token');
        if (token && !esLogin(config)) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Si el token expira o no es válido, se cierra la sesión (App.jsx escucha este evento)
axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !esLogin(error.config)) {
            window.dispatchEvent(new Event('aristocat:sesion-expirada'));
        }
        return Promise.reject(error);
    }
);

// Mensaje legible para el usuario. Los fallos de conexión o del servidor no exponen detalles técnicos.
export function extractError(error) {
    if (!error) return 'Error en el servidor.';

    if (error.response) {
        const { data, status } = error.response;

        if (status >= 500) return 'Error en el servidor.';
        if (status === 401) return 'Tu sesión expiró. Inicia sesión nuevamente.';
        if (status === 403) return 'No tienes permisos para realizar esta acción.';

        // Errores de validación o de negocio enviados por el backend (400)
        if (data && typeof data === 'object' && data.error) return data.error;
        if (typeof data === 'string' && data.trim().length > 0) return data;
        return 'No se pudo completar la solicitud.';
    }

    // Sin respuesta: servidor apagado, sin red o tiempo de espera agotado
    return 'Error en el servidor.';
}

export default axiosClient;