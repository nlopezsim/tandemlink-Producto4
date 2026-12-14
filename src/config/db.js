
import mongoose from 'mongoose';

/**
 * Conecta la aplicación con MongoDB mediante Mongoose.
 *
 * Utiliza las variables MONGODB_URI y MONGODB_DATABASE
 * definidas en el archivo .env.
 *
 * @returns {Promise<void>} Confirma la conexión con MongoDB.
 */
export async function conectarDB() {
    const uri = process.env.MONGODB_URI;
    const nombreBD = process.env.MONGODB_DATABASE;

    if (!uri) {
        throw new Error('No se ha definido MONGODB_URI en el archivo .env');
    }

    if (!nombreBD) {
        throw new Error('No se ha definido MONGODB_DATABASE en el archivo .env');
    }

    try {
        await mongoose.connect(uri, {
            dbName: nombreBD
        });

        console.log(`Conexión con MongoDB establecida: ${nombreBD}`);
    } catch (error) {
        console.error('Error al conectar con MongoDB:', error.message);
        throw error;
    }
}

/**
 * Devuelve la conexión activa de Mongoose.
 *
 * @returns {mongoose.Connection} Conexión actual.
 */
export function obtenerConexion() {
    if (mongoose.connection.readyState !== 1) {
        throw new Error('La base de datos todavía no está conectada');
    }

    return mongoose.connection;
}
