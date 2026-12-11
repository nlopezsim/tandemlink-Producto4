/**
 * @fileoverview Punto de entrada principal de la aplicación TandemLink - Producto 4.
 * Configura Express, sirve el frontend estático desde la carpeta public/,
 * conecta GraphQL con Mongoose ODM, inicializa WebSockets (Socket.IO) con canales PUB/SUB
 * e inicia el servidor en modo HTTPS (entorno local) o HTTP (entorno cloud como CodeSandbox).
 */

// Importamos módulos nativos de Node.js para gestión de archivos, rutas y protocolos HTTP/HTTPS.
import fs from 'fs';
import path from 'path';
import http from 'http';
import https from 'https';
import { fileURLToPath } from 'url';

// Importamos Express, dotenv, Socket.IO y el manejador de GraphQL.
import express from 'express';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import { createHandler } from 'graphql-http/lib/use/express';

// Importamos el esquema GraphQL, los resolvers, la conexión Mongoose y el middleware JWT.
import { schema } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';
import { conectarDB } from './config/db.js';
import { verificarTokenDesdeRequest } from './middleware/auth.js';

// Cargamos las variables de entorno definidas en el archivo .env.
dotenv.config();

// Reconstruimos __filename y __dirname, necesarios al trabajar con ES Modules ("type": "module").
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Creamos la instancia de la aplicación Express.
const app = express();

// Definimos el puerto de escucha desde .env o utilizamos el 3000 por defecto.
const PORT = process.env.PORT || 3000;

// Referencia compartida a la instancia de Socket.IO para inyectarla en el contexto GraphQL.
let io;

// Middleware global para analizar cuerpos de petición en formato JSON.
app.use(express.json());

// Servimos de forma segura los archivos estáticos del frontend desde la carpeta public/.
// Al limitar express.static a '../public', protegemos src/, certs/ y .env de accesos externos.
app.use(express.static(path.join(__dirname, '../public')));

/**
 * Endpoint GET /api/health.
 * Permite verificar rápidamente el estado operativo del servidor, el protocolo y WebSockets.
 *
 * @param {import('express').Request} req - Objeto de solicitud HTTP.
 * @param {import('express').Response} res - Objeto de respuesta HTTP.
 * @returns {void}
 */
app.get('/api/health', (req, res) => {
    res.json({
        mensaje: 'API de TandemLink - Producto 4',
        estado: 'Servidor funcionando correctamente',
        protocolo: req.protocol,
        graphql: '/graphql',
        websockets: 'Socket.IO activo'
    });
});

/**
 * Endpoint único /graphql.
 * Gestiona todas las consultas (Queries) y mutaciones (Mutations) de GraphQL.
 * Decodifica el Bearer Token JWT de la cabecera Authorization e inyecta `req`,
 * `usuario` e `io` (Socket.IO) en el contexto de ejecución.
 */
app.all(
    '/graphql',
    createHandler({
        schema,
        rootValue: resolvers,
        context: (req) => {
            const rawReq = req.raw || req;
            const usuario = verificarTokenDesdeRequest(rawReq);
            return { req: rawReq, usuario, io };
        }
    })
);

/**
 * Inicia la aplicación conectando primero con MongoDB mediante Mongoose,
 * levantando después el servidor en modo HTTPS o HTTP según la configuración
 * y acoplando Socket.IO para comunicación PUB/SUB en tiempo real.
 *
 * @async
 * @function iniciarServidor
 * @returns {Promise<void>}
 */
async function iniciarServidor() {
    try {
        // 1. Establecemos la conexión escalable con MongoDB a través de Mongoose ODM.
        await conectarDB();

        // 2. Resolvemos las rutas absolutas hacia el certificado público y la clave privada SSL.
        const certPath = path.join(__dirname, '../certs/cert.pem');
        const keyPath = path.join(__dirname, '../certs/key.pem');

        // 3. Comprobamos si está activado HTTPS en .env y si ambos archivos de certificado existen.
        const usarHttps =
            process.env.USE_HTTPS === 'true' &&
            fs.existsSync(certPath) &&
            fs.existsSync(keyPath);

        // 4. Creamos la instancia del servidor HTTPS o HTTP según el entorno.
        const servidorWeb = usarHttps
            ? https.createServer(
                  {
                      key: fs.readFileSync(keyPath),
                      cert: fs.readFileSync(certPath)
                  },
                  app
              )
            : http.createServer(app);

        // 5. Inicializamos Socket.IO sobre el servidor web para habilitar canales PUB/SUB.
        io = new SocketIOServer(servidorWeb, {
            cors: {
                origin: '*'
            }
        });

        io.on('connection', (socket) => {
            console.log(`🔌 Cliente WebSocket conectado: ${socket.id}`);

            // Permite a cada cliente suscribirse a canales específicos (intercambios / seleccionados)
            socket.on('suscribirCanal', (canal) => {
                if (typeof canal === 'string' && canal.trim()) {
                    socket.join(canal.trim());
                }
            });

            socket.on('disconnect', () => {
                console.log(` Cliente WebSocket desconectado: ${socket.id}`);
            });
        });

        // 6. Ponemos el servidor a la escucha en el puerto configurado.
        servidorWeb.listen(PORT, () => {
            const protocolo = usarHttps ? 'https' : 'http';
            console.log(` Servidor ${protocolo.toUpperCase()} iniciado en ${protocolo}://localhost:${PORT}`);
            console.log(` GraphQL disponible en ${protocolo}://localhost:${PORT}/graphql`);
            console.log(` WebSockets (Socket.IO) activos en tiempo real`);
        });
    } catch (error) {
        // Si falla la conexión a base de datos o el arranque del servidor, detenemos el proceso.
        console.error(' No se pudo iniciar la aplicación:', error.message);
        process.exit(1);
    }
}

// Ejecutamos el arranque de la aplicación.
iniciarServidor();