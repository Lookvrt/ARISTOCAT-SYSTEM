import axios from 'axios';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 10000,
});

// Adjunta automáticamente el token JWT guardado tras iniciar sesión
axiosClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('aristocat_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Extrae un mensaje legible desde los errores de Axios o Spring Boot
export function extractError(error) {
    if (!error) return 'Error desconocido.';

    if (error.response) {
        const { data, status } = error.response;

        if (typeof data === 'string' && data.trim().length > 0) {
            return data;
        }

        if (data && typeof data === 'object') {
            if (data.message) return data.message;
            if (data.mensaje) return data.mensaje;
            if (data.detalle) return data.detalle;
            if (data.error) return `${data.error} (${status})`;
        }

        return `Error del servidor (HTTP ${status}).`;
    }

    if (error.request) {
        return 'No se pudo conectar con el servidor. Verifica que el backend esté ejecutándose en el puerto 8080.';
    }

    return error.message || 'Ocurrió un error al procesar la solicitud.';
}

export default axiosClient;