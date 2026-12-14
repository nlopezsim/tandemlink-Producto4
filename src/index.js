
/**
 * @fileoverview Punto de entrada de la aplicación TandemLink.
 *
 * Configura Express, sesiones, GraphQL, MongoDB y Socket.IO.
 * Permite la comunicación en tiempo real entre los clientes
 * conectados y comparte las sesiones de usuario.
 */

// Importamos las dependencias principales.
import express from 'express';
import dotenv from 'dotenv';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createHandler } from 'graphql-http/lib/use/express';

// Importamos el esquema, los resolvers y la conexión con MongoDB.
import { schema } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';
import { conectarDB } from './config/db.js';

// Cargamos las variables de entorno.
dotenv.config();

// Calculamos las rutas del proyecto.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Creamos la aplicación Express.
const app = express();

// Creamos el servidor HTTP compartido por Express y Socket.IO.
const servidor = createServer(app);

// Definimos el puerto del servidor.
const PORT = process.env.PORT || 3010;

// Comprobamos que exista el secreto de las sesiones.
if (!process.env.SESSION_SECRET) {
    throw new Error('Falta definir SESSION_SECRET en el archivo .env');
}

// Permitimos recibir datos JSON.
app.use(express.json());

// Configuramos las sesiones almacenadas en MongoDB.
const middlewareSesion = session({
    name: 'tandemlink.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        dbName: process.env.MONGODB_DATABASE,
        collectionName: 'sesiones'
    }),
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24
    }
});

// Aplicamos las sesiones a Express.
app.use(middlewareSesion);

// Configuramos Socket.IO sobre el mismo servidor HTTP.
const io = new Server(servidor);

// Compartimos las sesiones de Express con las conexiones Socket.IO.
io.engine.use(middlewareSesion);

// Permitimos acceder a Socket.IO desde otros módulos mediante Express.
app.set('io', io);

// Gestionamos las conexiones de los clientes.
io.on('connection', socket => {
    console.log(`Cliente conectado mediante Socket.IO: ${socket.id}`);

    socket.on('disconnect', () => {
        console.log(`Cliente desconectado: ${socket.id}`);
    });
});

// Ruta principal de comprobación del servidor.
app.get('/', (req, res) => {
    res.json({
        mensaje: 'API de TandemLink - Producto 4',
        estado: 'Servidor funcionando correctamente',
        graphql: '/graphql',
        socketio: 'Conexión disponible'
    });
});

// Configuramos GraphQL y ponemos la sesión a disposición de los resolvers.
app.all(
    '/graphql',
    createHandler({
        schema,
        rootValue: resolvers,
        context: (req, params) => ({
            req: req.raw,
            res: req.raw.res,
            io
        })
    })
);

// Servimos los archivos del frontend.
app.use(express.static(path.join(__dirname, '../public')));

/**
 * Inicia la aplicación conectando previamente con MongoDB.
 *
 * @async
 * @function iniciarServidor
 * @returns {Promise<void>}
 */
async function iniciarServidor() {
    try {
        // Conectamos con MongoDB.
        await conectarDB();

        // Iniciamos el servidor HTTP.
        servidor.listen(PORT, () => {
            console.log(`Servidor iniciado en http://localhost:${PORT}`);
            console.log(`GraphQL disponible en http://localhost:${PORT}/graphql`);
            console.log(`Socket.IO disponible en http://localhost:${PORT}/socket.io/`);
            console.log(`Frontend disponible en http://localhost:${PORT}/login.html`);
        });

    } catch (error) {
        console.error('No se pudo iniciar la aplicación:', error.message);
        process.exit(1);
    }
}

// Ejecutamos el inicio de la aplicación.
iniciarServidor();
