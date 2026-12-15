# TandemLink – Producto 4

TandemLink es una aplicación web desarrollada como solución full stack para facilitar la búsqueda, publicación y gestión de intercambios de idiomas entre usuarios.

Este proyecto corresponde al **Producto 4 del ciclo de desarrollo de TandemLink** y amplía la aplicación desarrollada en el Producto 2, integrándola con el backend implementado en el Producto 3. El objetivo es evolucionar hacia una arquitectura más completa, segura y dinámica, conectando el frontend con un servicio web y una base de datos MongoDB.

## Objetivos y funcionalidades

- **Gestión de usuarios:** registro, autenticación y administración de cuentas.
- **Gestión de intercambios:** publicación, consulta y selección de intercambios de idiomas.
- **Persistencia de datos:** almacenamiento de la información en MongoDB mediante Mongoose.
- **Autenticación y autorización:** gestión de sesiones en el servidor y control de acceso según roles (administrador y usuario).
- **Comunicación con el backend:** utilización de la API mediante peticiones HTTP con Fetch.
- **Actualizaciones en tiempo real:** integración de WebSockets mediante Socket.IO para actualizar el panel de control cuando se producen cambios en los intercambios.

## Tecnologías utilizadas

- JavaScript
- Node.js
- Express
- MongoDB
- Mongoose
- GraphQL
- Fetch API
- Socket.IO
- HTML5 y CSS3

## Organización del proyecto

El proyecto se estructura en dos partes principales:

- **Frontend:** páginas HTML, hojas de estilo CSS y código JavaScript encargado de la interfaz y la interacción con el usuario.
- **Backend:** servidor Node.js y Express, gestión de datos, lógica de negocio, autenticación y servicios GraphQL.

## Equipo de desarrollo

Proyecto realizado por el equipo **MANU Code**:

- Mercè Pinar García
- Ariadna Carrillo Aubó
- Nicolás López Simón
- Unai Romero Espinosa

---

## Ejecución local

1. Copiar `.env.example` como `.env` y configurar `MONGODB_URI`.
2. Instalar dependencias con `npm install`.
3. Iniciar MongoDB y ejecutar `node src/index.js`.
4. Abrir `http://localhost:3000`.

Credenciales iniciales:

- Administrador: `admin@tandemlink.es` / `admin123`
- Usuarios de ejemplo: `ana@example.com`, `carlos@example.com` o `lucia@example.com` / contraseña correspondiente (`ana123`, `carlos123`, `lucia123`).

Para HTTPS, establecer `HTTPS_ENABLED=true` y las rutas `HTTPS_KEY` y `HTTPS_CERT` a certificados válidos.

**Proyecto académico – UOC**  
FP450 · Desarrollo full stack de soluciones web JavaScript y servicios web.
