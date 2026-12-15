
import mongoose from 'mongoose';

/**
 * Establece la conexión con MongoDB y selecciona la base de datos.
 *
 * Obtiene la URI de conexión y el nombre de la base de datos
 * desde las variables de entorno. Crea un cliente de MongoDB,
 * establece la conexión y guarda la instancia de la base de datos
 * para que pueda utilizarse desde otros módulos.
 *
 * @async
 * @returns {Promise<import('mongodb').Db>} Promesa que devuelve la instancia de la base de datos conectada.
 * @throws {Error} Si falta alguna variable de configuración o se produce un error de conexión.
 */
export async function conectarDB() {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('Falta MONGODB_URI en .env');
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
        dbName: process.env.MONGODB_DATABASE,
        serverSelectionTimeoutMS: 10000
    });
    console.log('Conexión con MongoDB mediante Mongoose establecida.');
    return mongoose.connection;
}

/**
 * Devuelve la instancia de la base de datos previamente conectada.
 *
 * Permite acceder a MongoDB desde los controladores y otros módulos
 * sin tener que crear una nueva conexión cada vez.
 *
 * @returns {import('mongodb').Db} Instancia de la base de datos conectada.
 * @throws {Error} Si se intenta acceder a la base de datos antes de establecer la conexión.
 */
export function obtenerDB() {
    if (mongoose.connection.readyState !== 1) throw new Error('La base de datos todavía no está conectada.');
    return mongoose.connection;
}
