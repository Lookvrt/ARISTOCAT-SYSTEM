import { useState } from 'react';
import axiosClient, { extractError } from '../../api/axiosClient';

export default function AuthLogin({ onLoginSuccess, aviso = '' }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const { data } = await axiosClient.post('/auth/login', {
                username: username.trim(),
                usuario: username.trim(),
                password,
            });
            if (data.token) {
                localStorage.setItem('aristocat_token', data.token);
            }
            localStorage.setItem('aristocat_user', JSON.stringify(data));
            onLoginSuccess(data);
        } catch (err) {
            setError(extractError(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-wrapper">
            <div className="auth-card">
                <section className="auth-hero">
                    <img
                        className="auth-hero-img"
                        src="/images/login-image.jpg"
                        alt="Especialista de Aristocat junto a un perro"
                    />
                    <div className="auth-hero-content">
                        <h1>Cuidado integral y gestión veterinaria en un solo lugar</h1>
                        <p>Plataforma interna para la gestión clínica y operativa de la sede.</p>
                    </div>
                </section>

                <section className="auth-form-pane">
                    <div>
                        <h2>Iniciar sesión</h2>
                        <p>Ingresa tus credenciales institucionales para acceder a tu espacio de trabajo.</p>
                    </div>

                    {aviso && !error && (
                        <div className="alert alert-warn" role="status">
                            <span className="material-symbols-outlined" aria-hidden="true">schedule</span>
                            <span className="alert-text">{aviso}</span>
                        </div>
                    )}

                    {error && (
                        <div className="alert alert-error" role="alert">
                            <span className="material-symbols-outlined" aria-hidden="true">error</span>
                            <span className="alert-text">{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="username">Usuario</label>
                            <div className="input-icon">
                                <span className="material-symbols-outlined" aria-hidden="true">person</span>
                                <input
                                    id="username"
                                    autoComplete="username"
                                    placeholder="Ingresa tu nombre de usuario"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="password">Contraseña</label>
                            <div className="password-wrap">
                                <span className="material-symbols-outlined" aria-hidden="true">lock</span>
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    aria-pressed={showPassword}
                                    onClick={() => setShowPassword((v) => !v)}
                                >
                                    {showPassword ? 'Ocultar' : 'Mostrar'}
                                </button>
                            </div>
                        </div>

                        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                            <span className="material-symbols-outlined" aria-hidden="true">login</span>
                            {loading ? 'Validando credenciales...' : 'Ingresar al sistema'}
                        </button>
                    </form>

                    <div className="auth-secure">
                        <span className="material-symbols-outlined" aria-hidden="true">verified_user</span>
                        Acceso exclusivo para personal autorizado de Clínica Veterinaria Aristocat.
                    </div>
                </section>
            </div>
        </div>
    );
}