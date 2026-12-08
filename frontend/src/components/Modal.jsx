import { useEffect, useRef, useId } from 'react';
import Alerta from './Alerta';

// Ventana modal sobre el elemento <dialog> del navegador (maneja Esc y el foco).
// Se muestra al montarse: el padre la renderiza solo cuando debe estar abierta.
export default function Modal({ titulo, onCerrar, error = '', ancho = false, children }) {
    const ref = useRef(null);
    const tituloId = useId();

    useEffect(() => {
        const dialog = ref.current;
        if (dialog && !dialog.open) dialog.showModal();
        return () => {
            if (dialog?.open) dialog.close();
        };
    }, []);

    return (
        <dialog
            ref={ref}
            className={`modal ${ancho ? 'modal-wide' : ''}`}
            aria-labelledby={tituloId}
            onCancel={(e) => {
                e.preventDefault();
                onCerrar();
            }}
            onClick={(e) => {
                if (e.target === ref.current) onCerrar(); // clic en el fondo oscuro
            }}
        >
            <div className="modal-inner">
                <div className="modal-header">
                    <h2 className="modal-title" id={tituloId}>{titulo}</h2>
                    <button type="button" className="btn btn-outline btn-sm" aria-label="Cerrar ventana" onClick={onCerrar}>
                        <span className="material-symbols-outlined" aria-hidden="true">close</span>
                    </button>
                </div>
                <div className="modal-body">
                    {error && <Alerta msg={{ type: 'error', text: error }} />}
                    {children}
                </div>
            </div>
        </dialog>
    );
}

export function ModalConfirmar({ titulo, mensaje, textoConfirmar = 'Confirmar', peligro = false, error = '', onConfirmar, onCerrar }) {
    return (
        <Modal titulo={titulo} onCerrar={onCerrar} error={error}>
            <p>{mensaje}</p>
            <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={onCerrar}>
                    Volver
                </button>
                <button type="button" className={`btn ${peligro ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirmar}>
                    {textoConfirmar}
                </button>
            </div>
        </Modal>
    );
}