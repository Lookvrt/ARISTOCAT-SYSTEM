-- Base de datos Clínica Veterinaria Aristocat - Sede Los Olivos
-- Si deseas reiniciar la estructura desde cero, descomenta la siguiente línea:
-- DROP DATABASE IF EXISTS aristocat_db;

CREATE DATABASE IF NOT EXISTS aristocat_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE aristocat_db;

CREATE TABLE IF NOT EXISTS usuario (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    nombre_completo VARCHAR(120) NOT NULL,
    rol VARCHAR(40) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS cliente (
    id_cliente INT AUTO_INCREMENT PRIMARY KEY,
    dni VARCHAR(8) UNIQUE NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    direccion VARCHAR(200),
    telefono VARCHAR(15),
    email VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS mascota (
    id_mascota INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente INT NOT NULL,
    codigo_ficha VARCHAR(20) UNIQUE NOT NULL,
    nombre VARCHAR(50) NOT NULL,
    especie VARCHAR(30) NOT NULL,
    raza VARCHAR(50),
    sexo VARCHAR(1),
    fecha_nacimiento DATE,
    CONSTRAINT fk_mascota_cliente FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente)
);

CREATE TABLE IF NOT EXISTS historia_clinica (
    id_historia INT AUTO_INCREMENT PRIMARY KEY,
    id_mascota INT UNIQUE NOT NULL,
    numero_expediente VARCHAR(20) UNIQUE NOT NULL,
    fecha_apertura DATE NOT NULL,
    CONSTRAINT fk_hc_mascota FOREIGN KEY (id_mascota) REFERENCES mascota(id_mascota)
);

CREATE TABLE IF NOT EXISTS cita (
    id_cita INT AUTO_INCREMENT PRIMARY KEY,
    id_mascota INT NOT NULL,
    fecha_hora DATETIME NOT NULL,
    tipo_servicio VARCHAR(50) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'Programada',
    CONSTRAINT fk_cita_mascota FOREIGN KEY (id_mascota) REFERENCES mascota(id_mascota)
);

CREATE TABLE IF NOT EXISTS triaje (
    id_triaje INT AUTO_INCREMENT PRIMARY KEY,
    id_cita INT UNIQUE NOT NULL,
    peso DECIMAL(5,2) NOT NULL,
    temperatura DECIMAL(4,1) NOT NULL,
    frecuencia_cardiaca INT,
    observaciones VARCHAR(255),
    CONSTRAINT fk_triaje_cita FOREIGN KEY (id_cita) REFERENCES cita(id_cita)
);

CREATE TABLE IF NOT EXISTS atencion_medica (
    id_atencion INT AUTO_INCREMENT PRIMARY KEY,
    id_historia INT NOT NULL,
    id_cita INT UNIQUE,
    fecha_atencion DATETIME NOT NULL,
    anamnesis TEXT,
    diagnostico TEXT NOT NULL,
    tratamiento TEXT,
    CONSTRAINT fk_atencion_hc FOREIGN KEY (id_historia) REFERENCES historia_clinica(id_historia),
    CONSTRAINT fk_atencion_cita FOREIGN KEY (id_cita) REFERENCES cita(id_cita)
);

CREATE TABLE IF NOT EXISTS receta_medica (
    id_receta INT AUTO_INCREMENT PRIMARY KEY,
    id_atencion INT UNIQUE NOT NULL,
    fecha_emision DATETIME NOT NULL,
    indicaciones TEXT,
    CONSTRAINT fk_receta_atencion FOREIGN KEY (id_atencion) REFERENCES atencion_medica(id_atencion)
);

CREATE TABLE IF NOT EXISTS producto (
    id_producto INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(30) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    categoria VARCHAR(50),
    stock_actual INT NOT NULL DEFAULT 0,
    stock_minimo INT NOT NULL DEFAULT 5,
    precio_unitario DECIMAL(10,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS detalle_receta (
    id_detalle INT AUTO_INCREMENT PRIMARY KEY,
    id_receta INT NOT NULL,
    id_producto INT NOT NULL,
    dosis VARCHAR(50),
    frecuencia VARCHAR(50),
    dias INT,
    cantidad INT NOT NULL DEFAULT 1,
    CONSTRAINT fk_detalle_receta FOREIGN KEY (id_receta) REFERENCES receta_medica(id_receta),
    CONSTRAINT fk_detalle_producto FOREIGN KEY (id_producto) REFERENCES producto(id_producto)
);

CREATE TABLE IF NOT EXISTS hoja_ruta (
    id_hoja_ruta INT AUTO_INCREMENT PRIMARY KEY,
    id_cita INT UNIQUE NOT NULL,
    direccion_origen VARCHAR(200) NOT NULL,
    direccion_destino VARCHAR(200) NOT NULL,
    hora_programada DATETIME NOT NULL,
    estado_traslado VARCHAR(30) NOT NULL DEFAULT 'Pendiente',
    CONSTRAINT fk_hoja_ruta_cita FOREIGN KEY (id_cita) REFERENCES cita(id_cita)
);

CREATE TABLE IF NOT EXISTS lote_producto (
    id_lote INT AUTO_INCREMENT PRIMARY KEY,
    id_producto INT NOT NULL,
    codigo_lote VARCHAR(30) NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    cantidad INT NOT NULL,
    CONSTRAINT uq_lote_producto UNIQUE (id_producto, codigo_lote),
    CONSTRAINT fk_lote_producto FOREIGN KEY (id_producto) REFERENCES producto(id_producto)
);

-- Comprobantes de pago emitidos (CUS-08). Serie B001 (boleta) / F001 (factura) + correlativo de 8 dígitos.
CREATE TABLE IF NOT EXISTS comprobante (
    id_comprobante INT AUTO_INCREMENT PRIMARY KEY,
    tipo_comprobante VARCHAR(10) NOT NULL,
    serie VARCHAR(4) NOT NULL,
    correlativo INT NOT NULL,
    numero_comprobante VARCHAR(15) NOT NULL UNIQUE,
    fecha_emision DATETIME NOT NULL,
    documento_cliente VARCHAR(11) NOT NULL,
    nombre_cliente VARCHAR(150) NOT NULL,
    id_cita INT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    igv DECIMAL(10,2) NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    CONSTRAINT uq_comprobante_serie_correlativo UNIQUE (serie, correlativo),
    CONSTRAINT fk_comprobante_cita FOREIGN KEY (id_cita) REFERENCES cita(id_cita)
);

CREATE TABLE IF NOT EXISTS detalle_comprobante (
    id_detalle_comprobante INT AUTO_INCREMENT PRIMARY KEY,
    id_comprobante INT NOT NULL,
    id_producto INT NULL,
    descripcion VARCHAR(200) NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_detalle_comprobante FOREIGN KEY (id_comprobante) REFERENCES comprobante(id_comprobante),
    CONSTRAINT fk_detalle_comprobante_producto FOREIGN KEY (id_producto) REFERENCES producto(id_producto)
);

-- =====================================================================
-- DATOS INICIALES (7 roles operativos - contraseña para todos: 123456)
-- =====================================================================
INSERT IGNORE INTO usuario (username, password_hash, nombre_completo, rol, activo) VALUES
('recepcion', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Camila Torres (Recepción)', 'RECEPCIONISTA', TRUE),
('veterinario', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Dr. Sebastián Vega', 'MEDICO_VETERINARIO', TRUE),
('asistente', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Luis Mendoza (Triaje)', 'ASISTENTE_VETERINARIO', TRUE),
('estetista', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Valeria Ríos (Grooming)', 'ESTETISTA', TRUE),
('farmacia', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Jorge Paredes (Farmacia)', 'ENCARGADO_FARMACIA', TRUE),
('conductor', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Carlos Quispe (Aristocar)', 'CONDUCTOR', TRUE),
('admin', '$2b$10$RVbH.6WcvZcO7K68m9sBh.XifZ/H4IrPHzi0GMUPGepqec2cn2TfG', 'Admin Sede Los Olivos', 'ADMINISTRADOR', TRUE);

-- ---------- Productos ----------
INSERT IGNORE INTO producto (codigo, nombre, categoria, stock_actual, stock_minimo, precio_unitario) VALUES
('MED-001', 'Amoxicilina + Ácido Clavulánico 250mg', 'Antibiótico', 24, 10, 35.00),
('MED-002', 'Meloxicam 2mg Antiinflamatorio', 'Analgésico', 8, 10, 28.50),
('MED-003', 'Metronidazol 250mg', 'Antibiótico', 40, 10, 18.50),
('MED-004', 'Prednisolona 5mg', 'Antiinflamatorio', 14, 10, 22.00),
('MED-005', 'Ivermectina 1% Inyectable', 'Antiparasitario', 6, 6, 31.00),
('MED-006', 'Omeprazol 20mg', 'Gastroprotector', 30, 8, 15.00),
('MED-007', 'Cefalexina 500mg', 'Antibiótico', 3, 8, 26.00),
('INS-001', 'Suero Fisiológico NaCl 0.9% 500ml', 'Insumo', 0, 6, 9.50),
('VAC-001', 'Vacuna Séxtuple Canina Vanguard', 'Vacuna', 4, 8, 65.00),
('VAC-002', 'Vacuna Antirrábica Canina', 'Vacuna', 20, 8, 45.00),
('VAC-003', 'Vacuna Triple Felina', 'Vacuna', 10, 6, 58.00),
('PET-001', 'Shampoo Hipoalergénico Avena 500ml', 'Estética / Higiene', 15, 5, 42.00),
('PET-002', 'Collar Antipulgas Talla M', 'PetShop', 18, 5, 85.00),
('PET-003', 'Alimento Premium Perro Adulto 3kg', 'PetShop', 9, 6, 72.00),
('PET-004', 'Arena Sanitaria para Gatos 10kg', 'PetShop', 25, 8, 38.00),
('PET-005', 'Acondicionador Pelo Largo 500ml', 'Estética / Higiene', 11, 4, 36.00);

-- ---------- Lotes y vencimientos ----------
INSERT IGNORE INTO lote_producto (id_producto, codigo_lote, fecha_vencimiento, cantidad)
SELECT p.id_producto, v.lote, DATE_ADD(CURDATE(), INTERVAL v.dias DAY), v.cantidad
FROM (
    SELECT 'MED-001' AS codigo, 'LT-A101' AS lote, 240 AS dias, 24 AS cantidad
    UNION ALL SELECT 'MED-002', 'LT-B210', 20, 8
    UNION ALL SELECT 'MED-003', 'LT-C330', 12, 15
    UNION ALL SELECT 'MED-003', 'LT-C331', 400, 25
    UNION ALL SELECT 'MED-004', 'LT-D415', 180, 14
    UNION ALL SELECT 'MED-005', 'LT-E502', 25, 6
    UNION ALL SELECT 'MED-006', 'LT-F618', 200, 30
    UNION ALL SELECT 'MED-007', 'LT-G720', 90, 3
    UNION ALL SELECT 'VAC-001', 'LT-V101', 45, 4
    UNION ALL SELECT 'VAC-002', 'LT-V202', 150, 20
    UNION ALL SELECT 'VAC-003', 'LT-V303', -5, 10
    UNION ALL SELECT 'PET-001', 'LT-P001', 500, 15
    UNION ALL SELECT 'PET-003', 'LT-P003', 60, 9
) v
JOIN producto p ON p.codigo = v.codigo;

-- ---------- Clientes ----------
INSERT IGNORE INTO cliente (dni, nombres, apellidos, direccion, telefono, email) VALUES
('70123456', 'Rosa Elena', 'Quispe Huamán', 'Jr. Las Palmeras 420, Los Olivos', '987654321', 'rosa.quispe@correo.com'),
('45678912', 'Miguel Ángel', 'Paredes Soto', 'Av. Carlos Izaguirre 1250, Los Olivos', '956321478', 'miguel.paredes@correo.com'),
('72345198', 'Lucía Fernanda', 'Torres Vega', 'Calle Los Jazmines 315, Independencia', '945123687', 'lucia.torres@correo.com'),
('41236587', 'Jorge Luis', 'Mendoza Rivas', 'Av. Universitaria 5480, Los Olivos', '912345678', 'jorge.mendoza@correo.com'),
('76543210', 'Valeria Sofía', 'Ríos Castillo', 'Jr. Túpac Amaru 190, Comas', '934567821', 'valeria.rios@correo.com'),
('43219876', 'Carlos Alberto', 'Salazar Díaz', 'Av. Alfredo Mendiola 3560, Los Olivos', '965874123', 'carlos.salazar@correo.com'),
('70987654', 'Andrea Milagros', 'Flores Ramos', 'Av. Naranjal 745, San Martín de Porres', '978451236', 'andrea.flores@correo.com'),
('46781234', 'Pedro Pablo', 'Chávez Linares', 'Calle Las Begonias 88, Puente Piedra', '921478563', NULL);

-- ---------- Mascotas ----------
INSERT IGNORE INTO mascota (id_cliente, codigo_ficha, nombre, especie, raza, sexo, fecha_nacimiento)
SELECT c.id_cliente, v.ficha, v.nombre, v.especie, v.raza, v.sexo, v.fnac
FROM (
    SELECT '70123456' AS dni, 'PAC-001' AS ficha, 'Max' AS nombre, 'Canino' AS especie, 'Labrador Retriever' AS raza, 'M' AS sexo, '2021-03-14' AS fnac
    UNION ALL SELECT '70123456', 'PAC-002', 'Luna', 'Felino', 'Siamés', 'H', '2022-07-02'
    UNION ALL SELECT '45678912', 'PAC-003', 'Rocky', 'Canino', 'Bulldog Francés', 'M', '2020-11-23'
    UNION ALL SELECT '72345198', 'PAC-004', 'Mishi', 'Felino', 'Mestizo', 'H', '2019-05-10'
    UNION ALL SELECT '41236587', 'PAC-005', 'Toby', 'Canino', 'Schnauzer', 'M', '2018-09-30'
    UNION ALL SELECT '76543210', 'PAC-006', 'Kira', 'Canino', 'Pastor Alemán', 'H', '2022-01-18'
    UNION ALL SELECT '43219876', 'PAC-007', 'Simba', 'Felino', 'Persa', 'M', '2023-02-09'
    UNION ALL SELECT '43219876', 'PAC-008', 'Nala', 'Canino', 'Golden Retriever', 'H', '2021-12-05'
    UNION ALL SELECT '70987654', 'PAC-009', 'Bruno', 'Canino', 'Cocker Spaniel', 'M', '2017-08-21'
    UNION ALL SELECT '70987654', 'PAC-010', 'Coco', 'Canino', 'Poodle', 'H', '2020-04-16'
    UNION ALL SELECT '46781234', 'PAC-011', 'Michi', 'Felino', 'Angora', 'H', '2021-10-27'
    UNION ALL SELECT '46781234', 'PAC-012', 'Thor', 'Canino', 'Husky Siberiano', 'M', '2022-06-13'
) v
JOIN cliente c ON c.dni = v.dni;

-- ---------- Historias clínicas ----------
INSERT IGNORE INTO historia_clinica (id_mascota, numero_expediente, fecha_apertura)
SELECT m.id_mascota, CONCAT('EXP-', LPAD(m.id_mascota, 4, '0')), DATE_SUB(CURDATE(), INTERVAL 90 DAY)
FROM mascota m
WHERE m.codigo_ficha LIKE 'PAC-%'
  AND NOT EXISTS (SELECT 1 FROM historia_clinica h WHERE h.id_mascota = m.id_mascota);

-- ---------- Citas ----------
INSERT INTO cita (id_mascota, fecha_hora, tipo_servicio, estado)
SELECT m.id_mascota, v.fecha_hora, v.tipo, v.estado
FROM (
    -- Hoy
    SELECT 'PAC-001' AS ficha, TIMESTAMP(CURDATE(), '09:00:00') AS fecha_hora, 'Consulta Médica' AS tipo, 'Atendida' AS estado
    UNION ALL SELECT 'PAC-002', TIMESTAMP(CURDATE(), '10:30:00'), 'Consulta Médica', 'Confirmada'
    UNION ALL SELECT 'PAC-003', TIMESTAMP(CURDATE(), '11:00:00'), 'Consulta Médica', 'Programada'
    UNION ALL SELECT 'PAC-004', TIMESTAMP(CURDATE(), '12:00:00'), 'Estética', 'Programada'
    UNION ALL SELECT 'PAC-005', TIMESTAMP(CURDATE(), '15:00:00'), 'Estética', 'En Proceso'
    UNION ALL SELECT 'PAC-006', TIMESTAMP(CURDATE(), '16:00:00'), 'Consulta Médica', 'Programada'
    -- Días anteriores
    UNION ALL SELECT 'PAC-007', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 'Consulta Médica', 'Atendida'
    UNION ALL SELECT 'PAC-008', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '11:30:00'), 'Estética', 'Atendida'
    UNION ALL SELECT 'PAC-010', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '16:00:00'), 'Consulta Médica', 'Cancelada'
    UNION ALL SELECT 'PAC-009', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 2 DAY), '09:30:00'), 'Vacunación', 'Atendida'
    -- Próximos días
    UNION ALL SELECT 'PAC-011', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'), 'Consulta Médica', 'Programada'
    UNION ALL SELECT 'PAC-012', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 'Estética', 'Confirmada'
    UNION ALL SELECT 'PAC-001', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '11:00:00'), 'Vacunación', 'Programada'
    UNION ALL SELECT 'PAC-002', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '15:30:00'), 'Estética', 'Programada'
    UNION ALL SELECT 'PAC-003', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '09:00:00'), 'Consulta Médica', 'Programada'
) v
JOIN mascota m ON m.codigo_ficha = v.ficha
WHERE NOT EXISTS (SELECT 1 FROM cita c WHERE c.id_mascota = m.id_mascota AND c.fecha_hora = v.fecha_hora);

-- ---------- Triaje ----------
INSERT IGNORE INTO triaje (id_cita, peso, temperatura, frecuencia_cardiaca, observaciones)
SELECT c.id_cita, v.peso, v.temperatura, v.fc, v.obs
FROM (
    SELECT 'PAC-001' AS ficha, TIMESTAMP(CURDATE(), '09:00:00') AS fh, 28.40 AS peso, 39.2 AS temperatura, 110 AS fc, 'Decaído, mucosas rosadas, leve deshidratación.' AS obs
    UNION ALL SELECT 'PAC-002', TIMESTAMP(CURDATE(), '10:30:00'), 3.80, 39.9, 190, 'Apática, con fiebre. Pendiente de consulta.'
    UNION ALL SELECT 'PAC-007', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 4.60, 38.5, 170, 'Sacude la cabeza, secreción en oído derecho.'
    UNION ALL SELECT 'PAC-009', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 2 DAY), '09:30:00'), 11.20, 38.4, 96, 'Buen estado general.'
) v
JOIN mascota m ON m.codigo_ficha = v.ficha
JOIN cita c ON c.id_mascota = m.id_mascota AND c.fecha_hora = v.fh;

-- ---------- Atención médica ----------
INSERT IGNORE INTO atencion_medica (id_historia, id_cita, fecha_atencion, anamnesis, diagnostico, tratamiento)
SELECT h.id_historia, c.id_cita, DATE_ADD(c.fecha_hora, INTERVAL 40 MINUTE), v.anamnesis, v.diagnostico, v.tratamiento
FROM (
    SELECT 'PAC-001' AS ficha, TIMESTAMP(CURDATE(), '09:00:00') AS fh,
           'Propietaria refiere decaimiento, vómitos y falta de apetito desde hace 2 días.' AS anamnesis,
           'Gastroenteritis aguda' AS diagnostico, 'Dieta blanda, hidratación oral y antibiótico por 5 días.' AS tratamiento
    UNION ALL SELECT 'PAC-007', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '10:00:00'),
           'Se rasca y sacude la cabeza con frecuencia desde hace una semana.',
           'Otitis externa leve', 'Limpieza ótica en consulta y antiinflamatorio por 3 días.'
    UNION ALL SELECT 'PAC-009', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 2 DAY), '09:30:00'),
           'Control anual de rutina, sin molestias.',
           'Paciente sano', 'Aplicación de vacuna séxtuple y desparasitación.'
) v
JOIN mascota m ON m.codigo_ficha = v.ficha
JOIN historia_clinica h ON h.id_mascota = m.id_mascota
JOIN cita c ON c.id_mascota = m.id_mascota AND c.fecha_hora = v.fh;

-- ---------- Receta médica y detalles (con cantidad) ----------
INSERT IGNORE INTO receta_medica (id_atencion, fecha_emision, indicaciones)
SELECT a.id_atencion, a.fecha_atencion, v.indicaciones
FROM (
    SELECT 'PAC-001' AS ficha, TIMESTAMP(CURDATE(), '09:00:00') AS fh, 'Administrar con alimento. Ofrecer agua fresca en pequeñas cantidades.' AS indicaciones
    UNION ALL SELECT 'PAC-007', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 'No mojar los oídos. Control en 7 días.'
) v
JOIN mascota m ON m.codigo_ficha = v.ficha
JOIN cita c ON c.id_mascota = m.id_mascota AND c.fecha_hora = v.fh
JOIN atencion_medica a ON a.id_cita = c.id_cita;

INSERT INTO detalle_receta (id_receta, id_producto, dosis, frecuencia, dias, cantidad)
SELECT r.id_receta, p.id_producto, v.dosis, v.frecuencia, v.dias, v.cantidad
FROM (
    SELECT 'PAC-001' AS ficha, TIMESTAMP(CURDATE(), '09:00:00') AS fh, 'MED-001' AS codigo, '1 tableta' AS dosis, 'Cada 12 horas' AS frecuencia, 5 AS dias, 10 AS cantidad
    UNION ALL SELECT 'PAC-001', TIMESTAMP(CURDATE(), '09:00:00'), 'MED-006', '1 cápsula', 'Cada 24 horas', 5, 5
    UNION ALL SELECT 'PAC-007', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 'MED-002', '0.5 tableta', 'Cada 24 horas', 3, 2
) v
JOIN mascota m ON m.codigo_ficha = v.ficha
JOIN cita c ON c.id_mascota = m.id_mascota AND c.fecha_hora = v.fh
JOIN atencion_medica a ON a.id_cita = c.id_cita
JOIN receta_medica r ON r.id_atencion = a.id_atencion
JOIN producto p ON p.codigo = v.codigo
WHERE NOT EXISTS (
    SELECT 1 FROM detalle_receta d WHERE d.id_receta = r.id_receta AND d.id_producto = p.id_producto
);

-- ---------- Hojas de ruta Aristocar Deluxe ----------
INSERT IGNORE INTO hoja_ruta (id_cita, direccion_origen, direccion_destino, hora_programada, estado_traslado)
SELECT c.id_cita, v.origen, 'Veterinaria Aristocat - Sede Los Olivos', DATE_SUB(c.fecha_hora, INTERVAL 30 MINUTE), v.estado_traslado
FROM (
    SELECT 'PAC-005' AS ficha, TIMESTAMP(CURDATE(), '15:00:00') AS fh, 'Av. Universitaria 5480, Los Olivos' AS origen, 'En Camino' AS estado_traslado
    UNION ALL SELECT 'PAC-008', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '11:30:00'), 'Av. Alfredo Mendiola 3560, Los Olivos', 'Completado'
    UNION ALL SELECT 'PAC-012', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 'Calle Las Begonias 88, Puente Piedra', 'Pendiente'
) v
JOIN mascota m ON m.codigo_ficha = v.ficha
JOIN cita c ON c.id_mascota = m.id_mascota AND c.fecha_hora = v.fh;

-- ---------- Comprobantes de prueba (CUS-08) ----------
-- Nota: la cita atendida de PAC-007 se deja intencionalmente sin comprobante para probar su cobro en Caja.
INSERT IGNORE INTO comprobante (tipo_comprobante, serie, correlativo, numero_comprobante, fecha_emision, documento_cliente, nombre_cliente, id_cita, subtotal, igv, total)
SELECT 'BOLETA', 'B001', 1, 'B001-00000001', DATE_ADD(c.fecha_hora, INTERVAL 50 MINUTE),
       cl.dni, CONCAT(cl.nombres, ' ', cl.apellidos), c.id_cita, 72.03, 12.97, 85.00
FROM mascota m
JOIN cliente cl ON cl.id_cliente = m.id_cliente
JOIN cita c ON c.id_mascota = m.id_mascota AND c.fecha_hora = TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 2 DAY), '09:30:00')
WHERE m.codigo_ficha = 'PAC-009';

INSERT INTO detalle_comprobante (id_comprobante, id_producto, descripcion, cantidad, precio_unitario, subtotal)
SELECT comp.id_comprobante, p.id_producto, p.nombre, 1, 65.00, 65.00
FROM comprobante comp
JOIN producto p ON p.codigo = 'VAC-001'
WHERE comp.numero_comprobante = 'B001-00000001'
  AND NOT EXISTS (SELECT 1 FROM detalle_comprobante d WHERE d.id_comprobante = comp.id_comprobante AND d.id_producto = p.id_producto);

INSERT INTO detalle_comprobante (id_comprobante, id_producto, descripcion, cantidad, precio_unitario, subtotal)
SELECT comp.id_comprobante, NULL, 'Servicio de Vacunación y Control', 1, 20.00, 20.00
FROM comprobante comp
WHERE comp.numero_comprobante = 'B001-00000001'
  AND NOT EXISTS (SELECT 1 FROM detalle_comprobante d WHERE d.id_comprobante = comp.id_comprobante AND d.id_producto IS NULL);