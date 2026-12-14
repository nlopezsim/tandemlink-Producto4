/**
 * @fileoverview Punto de entrada de la aplicación TandemLink.
 * Configura Express, conecta GraphQL y MongoDB e inicia el servidor.
 */

// Importamos Express y GraphQL.
import express from "express";
import dotenv from "dotenv";
import { createHandler } from "graphql-http/lib/use/express";

// Importamos el esquema, los resolvers y la conexión con MongoDB.
import { schema } from "./graphql/schema.js";
import { resolvers } from "./graphql/resolvers.js";
import { conectarDB } from "./config/db.js";
import { prepararBaseDatos } from "./config/inicializacion.js";
import { crearMiddlewareSesion, cargarUsuario, requerirSesionPagina } from "./auth/sesion.js";
import { authRouter } from "./routes/authRoutes.js";

import path from "node:path";
import http from "node:http";
import { iniciarTiempoReal } from "./realtime/tiempoReal.js";

// Cargamos las variables de entorno definidas en el archivo .env.
dotenv.config();

// Páginas que requieren sesión (se comprueba en el servidor, no solo en el cliente).
const PAGINAS_PROTEGIDAS = ["/", "/index.html", "/intercambios.html"];

/**
 * Crea la aplicación Express. Debe llamarse con MongoDB ya conectado,
 * porque las sesiones se guardan en la base de datos.
 *
 * @returns {import('node:http').Server}
 */
function crearApp() {
    const app = express();

    if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

    app.use(express.json());

    // Sesión + usuario de la sesión, solo donde hace falta (no en los estáticos).
    const sesion = crearMiddlewareSesion();
    const conSesion = [sesion, cargarUsuario];

    app.use("/api/auth", ...conSesion, authRouter);

    // Páginas protegidas: antes de servir los estáticos.
    app.get(PAGINAS_PROTEGIDAS, ...conSesion, requerirSesionPagina);

    app.use(express.static(path.join(import.meta.dirname, "../public")));

    app.get("/status", (req, res) => {
        res.json({
            mensaje: "API de TandemLink - Producto 4",
            estado: "Servidor funcionando correctamente",
            graphql: "/graphql",
        });
    });

    // GraphQL: el contexto lleva el usuario de la sesión para autorizar en los resolvers.
    app.all(
        "/graphql",
        ...conSesion,
        createHandler({
            schema,
            rootValue: resolvers,
            context: (req) => ({ usuario: req.raw.usuario ?? null, req: req.raw }),
        }),
    );

    // Servidor HTTP compartido por Express y Socket.IO (tiempo real).
    const servidor = http.createServer(app);
    iniciarTiempoReal(servidor, sesion);

    return servidor;
}

// Definimos el puerto del servidor a partir de las variables de entorno.
const PORT = process.env.PORT || 3000;

/**
 * Inicia la aplicación conectando previamente con MongoDB.
 *
 * Primero establece la conexión con la base de datos y, si es
 * correcta, inicia el servidor Express en el puerto configurado.
 *
 * Si la conexión falla, muestra el error y finaliza el proceso.
 *
 * @async
 * @function iniciarServidor
 * @returns {Promise<void>}
 */
async function iniciarServidor() {
    try {
        // Primero conectamos con MongoDB.
        await conectarDB();
        await prepararBaseDatos();
        const servidor = crearApp();

        // Después iniciamos Express + Socket.IO.
        servidor.listen(PORT, () => {
            console.log(`Servidor iniciado en http://localhost:${PORT}`);
            console.log(
                `GraphQL disponible en http://localhost:${PORT}/graphql`,
            );
        });
    } catch (error) {
        // Si falla MongoDB, no iniciamos el servidor.
        console.error("No se pudo iniciar la aplicación:", error.message);
        process.exit(1);
    }
}

// Ejecutamos el inicio de la aplicación.
iniciarServidor();
