-- Base de datos Clínica Veterinaria Aristocat - Sede Los Olivos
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
    sexo CHAR(1),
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

-- Datos iniciales (7 roles operativos + catálogo base Sede Los Olivos)
-- Contraseña de prueba para todos los usuarios: 123456 (hash SHA-256)
INSERT IGNORE INTO usuario (username, password_hash, nombre_completo, rol, activo) VALUES
('recepcion', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Camila Torres (Recepción)', 'RECEPCIONISTA', TRUE),
('veterinario', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Dr. Sebastián Vega', 'MEDICO_VETERINARIO', TRUE),
('asistente', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Luis Mendoza (Triaje)', 'ASISTENTE_VETERINARIO', TRUE),
('estetista', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Valeria Ríos (Grooming)', 'ESTETISTA', TRUE),
('farmacia', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Jorge Paredes (Farmacia)', 'ENCARGADO_FARMACIA', TRUE),
('conductor', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Carlos Quispe (Aristocar)', 'CONDUCTOR', TRUE),
('admin', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'Admin Sede Los Olivos', 'ADMINISTRADOR', TRUE);

INSERT IGNORE INTO producto (codigo, nombre, categoria, stock_actual, stock_minimo, precio_unitario) VALUES
('MED-001', 'Amoxicilina + Ácido Clavulánico 250mg', 'Antibiótico', 24, 10, 35.00),
('MED-002', 'Meloxicam 2mg Antiinflamatorio', 'Analgésico', 8, 10, 28.50),
('VAC-001', 'Vacuna Séxtuple Canina Vanguard', 'Vacuna', 4, 8, 65.00),
('PET-001', 'Shampoo Hipoalergénico Avena 500ml', 'Estética / Higiene', 15, 5, 42.00);