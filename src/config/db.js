import mongoose from "mongoose";

/**
 * Establece la conexión con MongoDB mediante Mongoose.
 *
 * Obtiene la URI de conexión y el nombre de la base de datos
 * desde las variables de entorno. Los modelos de Mongoose utilizan
 * automáticamente esta conexión.
 *
 * @async
 * @returns {Promise<void>} Promesa que finaliza cuando se establece la conexión.
 * @throws {Error} Si falta alguna variable de configuración o se produce un error de conexión.
 */
export async function conectarDB() {
    try {
        // Leemos las variables de entorno cuando ya están cargadas.
        const uri = process.env.MONGODB_URI;
        const nombreBD = process.env.MONGODB_DATABASE;

        // Comprobamos que la configuración existe.
        if (!uri || !nombreBD) {
            throw new Error("Falta la configuración de MongoDB en .env");
        }

        // Conectamos con la base de datos del proyecto.
        await mongoose.connect(uri, { dbName: nombreBD });

        console.log("Conexión con MongoDB establecida correctamente.");
    } catch (error) {
        console.error("Error al conectar con MongoDB:", error.message);
        throw error;
    }
}
