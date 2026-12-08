export default function PageHeader({ titulo, descripcion, children }) {
    return (
        <div className="module-header">
            <div>
                <h1 className="module-title">{titulo}</h1>
                {descripcion && <p className="module-desc">{descripcion}</p>}
            </div>
            {children && <div className="btn-group">{children}</div>}
        </div>
    );
}