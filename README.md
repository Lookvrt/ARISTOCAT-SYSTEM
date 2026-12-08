# 🐾 Aristocat System — Sistema de Gestión Veterinaria

Sistema de información web integral diseñado para optimizar la gestión operativa, clínica, logística y de inventarios de la **Clínica Veterinaria Aristocat (Sede Los Olivos)**.

---

## 📋 Descripción General

El sistema digitaliza y centraliza los procesos clave de la clínica mediante una arquitectura cliente-servidor desacoplada, permitiendo trazabilidad completa desde el registro del propietario y su mascota hasta la emisión de historias clínicas digitales, recetas electrónicas, control de inventario farmacéutico y programación de traslados del servicio **Aristocar Deluxe**.

---

## 🏗️ Arquitectura y Stack Tecnológico

El proyecto está organizado como un monorepo dividido en **Frontend SPA** y **Backend API REST**, bajo una **Arquitectura en N-Capas** aplicando los patrones **MVC**, **DTO** y **DAO / Repository**:

| Capa / Componente | Tecnología | Descripción |
| :--- | :--- | :--- |
| **Frontend (Presentación)** | React + Vite + Axios | Interfaz web SPA responsiva para los distintos perfiles operativos. |
| **Backend (Lógica y Acceso a Datos)** | Java 21 + Spring Boot + Spring Data JPA | API REST con controladores, servicios de negocio, seguridad JWT y repositorios DAO. |
| **Base de Datos (Persistencia)** | MySQL Server 8.0 (`aristocat_db`) | Base de datos relacional normalizada en 3FN (14 tablas). |

---

## 📁 Estructura del Proyecto

```text
aristocat-system/
├── backend/          # API REST en Java 21 con Spring Boot y Spring Data JPA
│   ├── database/     # Scripts SQL y respaldos de aristocat_db
│   ├── src/          # Código fuente (Controllers, Services, Repositories, Entities, DTOs)
│   └── pom.xml       # Dependencias y configuración Maven
├── frontend/         # Aplicación web SPA desarrollada en React + Vite
│   ├── public/       # Recursos estáticos públicos
│   ├── src/          # Componentes, páginas, servicios Axios y estilos
│   └── package.json  # Dependencias y scripts de Node.js
├── .gitignore        # Exclusiones globales de IDEs y sistema operativo
└── README.md         # Documentación general del sistema
```

---

## 🧩 Módulos Funcionales

1. **Seguridad y Control de Accesos (`CUS-01`):** Autenticación y permisos por rol para los 7 perfiles operativos (Recepcionista, Médico Veterinario, Asistente Veterinario, Estetista Animal, Encargado de Farmacia, Conductor Aristocar y Administrador de Sede).
2. **Recepción y Agendamiento de Citas (`CUS-02`, `CUS-03`):** Registro de clientes y mascotas con ficha única, y gestión de disponibilidad de citas médicas y estéticas.
3. **Atención Médica y Triaje (`CUS-04`, `CUS-05`):** Registro previo de signos vitales, historial clínico cronológico y emisión de recetas médicas electrónicas.
4. **Estética y Transporte Aristocar Deluxe (`CUS-06`, `CUS-09`):** Control de órdenes de baño/peluquería y gestión de hojas de ruta de recojo y entrega a domicilio.
5. **Farmacia, Inventario y Facturación (`CUS-07`, `CUS-08`):** Control de stock, alertas de stock mínimo/caducidad y emisión de comprobantes de pago.

---

## 🚀 Ejecución en Entorno Local

### 1. Base de Datos (`MySQL 8.0`)
1. Crear la base de datos `aristocat_db` en MySQL Server (puedes usar los scripts ubicados en `backend/database/`).
2. Configurar las credenciales de conexión en `backend/src/main/resources/application.properties`.

### 2. Backend (`Spring Boot`)
```bash
cd backend
./mvnw spring-boot:run
```
*El servidor API iniciará por defecto en `http://localhost:8080`.*

### 3. Frontend (`React + Vite`)
1. Crear un archivo `.env` dentro de `frontend/` con la URL del backend (por ejemplo: `VITE_API_URL=http://localhost:8080/api`).
2. Instalar dependencias y levantar el servidor de desarrollo:
```bash
cd frontend
npm install
npm run dev
```
*La interfaz web estará disponible en `http://localhost:5173`.*