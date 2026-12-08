import { useState, useEffect, useCallback } from 'react';

// Mensaje de la pantalla: los de éxito se cierran solos a los 5 segundos.
export function useMensaje() {
    const [msg, setMsg] = useState({ type: '', text: '' });

    useEffect(() => {
        if (msg.type !== 'success') return undefined;
        const t = setTimeout(() => setMsg({ type: '', text: '' }), 5000);
        return () => clearTimeout(t);
    }, [msg]);

    const ok = useCallback((text) => setMsg({ type: 'success', text }), []);
    const error = useCallback((text) => setMsg({ type: 'error', text }), []);
    const limpiar = useCallback(() => setMsg({ type: '', text: '' }), []);
    return { msg, ok, error, limpiar };
}

export default function Alerta({ msg, onCerrar }) {
    if (!msg?.text) return null;
    const esError = msg.type === 'error';
    return (
        <div className={`alert ${esError ? 'alert-error' : 'alert-success'}`} role={esError ? 'alert' : 'status'}>
            <span className="material-symbols-outlined" aria-hidden="true">{esError ? 'error' : 'check_circle'}</span>
            <span className="alert-text">{msg.text}</span>
            {onCerrar && (
                <button type="button" className="btn btn-outline btn-sm" onClick={onCerrar}>
                    Cerrar
                </button>
            )}
        </div>
    );
}