/**
 * @fileoverview Configuración de conexión escalable a MongoDB con Mongoose ODM.
 * Gestiona el pool de conexiones, la creación automática de índices y la
 * compatibilidad temporal con la instancia nativa durante la migración.
 */

// Importamos Mongoose como ODM principal para gestionar esquemas, modelos y conexiones.
import mongoose from 'mongoose';

/**
 * Establece la conexión escalable con MongoDB utilizando Mongoose.
 *
 * Lee la URI y el nombre de la base de datos desde las variables de entorno (.env).
 * Configura un pool de conexiones (maxPoolSize) para soportar múltiples peticiones
 * concurrentes tanto en entorno local (Docker) como en la nube (MongoDB Atlas / CodeSandbox).
 *
 * @async
 * @function conectarDB
 * @returns {Promise<import('mongoose').Connection>} Promesa que resuelve con la conexión activa de Mongoose.
 * @throws {Error} Si falta la variable MONGODB_URI o si falla el enlace con el servidor MongoDB.
 */
export async function conectarDB() {
    try {
        // Obtenemos la cadena de conexión desde el archivo .env.
        const uri = process.env.MONGODB_URI;

        // Obtenemos el nombre de la base de datos o usamos 'tandemlink' por defecto.
        const nombreBD = process.env.MONGODB_DATABASE || 'tandemlink';

        // Validamos que exista la URI antes de intentar abrir la conexión.
        if (!uri) {
            throw new Error('Falta la variable de entorno MONGODB_URI en el archivo .env');
        }

        // Iniciamos la conexión con Mongoose aplicando opciones de rendimiento y escalabilidad.
        await mongoose.connect(uri, {
            dbName: nombreBD,               // Nombre exacto de la base de datos en MongoDB.
            maxPoolSize: 10,                // Máximo de 10 conexiones simultáneas reutilizables en el pool.
            serverSelectionTimeoutMS: 5000, // Tiempo máximo (5s) esperando respuesta del servidor MongoDB.
            socketTimeoutMS: 45000,         // Cierra sockets inactivos tras 45s para liberar recursos.
            autoIndex: true                 // Construye automáticamente los índices definidos en los esquemas.
        });

        // Confirmamos por consola que la conexión está lista y mostramos el nombre de la BD.
        console.log(` Conexión con MongoDB (Mongoose ODM) establecida en BD: ${mongoose.connection.name}`);

        // Devolvemos la instancia de conexión activa.
        return mongoose.connection;

    } catch (error) {
        // Registramos el detalle del fallo y propagamos el error para detener el arranque del servidor.
        console.error(' Error al conectar con MongoDB mediante Mongoose:', error.message);
        throw error;
    }
}

/**
 * Devuelve la instancia nativa de la base de datos subyacente a Mongoose.
 *
 * Esta función garantiza compatibilidad temporal con los controladores heredados
 * del Producto 3 mientras se sustituyen progresivamente por los modelos de Mongoose.
 *
 * @function obtenerDB
 * @returns {import('mongodb').Db} Instancia nativa de la base de datos conectada.
 * @throws {Error} Si se invoca antes de que Mongoose haya completado la conexión (readyState !== 1).
 */
export function obtenerDB() {
    // El estado readyState === 1 indica que la conexión con MongoDB está abierta y operativa.
    if (mongoose.connection.readyState !== 1) {
        throw new Error('La base de datos todavía no está conectada.');
    }

    // Retornamos el objeto Db nativo asociado a la conexión actual de Mongoose.
    return mongoose.connection.db;
}