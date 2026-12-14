import { Intercambio, Seleccionado } from "../models/Intercambio.js";

// Los favoritos son personales: todas las funciones reciben el id del
// usuario de la sesión y solo operan sobre SUS favoritos.

/**
 * Consulta los intercambios que un usuario ha guardado como favoritos.
 *
 * @async
 * @param {number} usuarioId - Usuario que consulta.
 * @returns {Promise<Array<Object>>} Favoritos del usuario.
 */
export async function consultarSeleccionados(usuarioId) {
    return await Seleccionado.find({ seleccionadoPor: usuarioId }).lean();
}

/**
 * Guarda (o actualiza) un intercambio en los favoritos de un usuario.
 *
 * @async
 * @param {number|string} id - Identificador del intercambio.
 * @param {number} usuarioId - Usuario que lo selecciona.
 * @returns {Promise<Object>} Favorito guardado.
 * @throws {Error} Si el intercambio original no existe.
 */
export async function guardarSeleccionado(id, usuarioId) {
    const intercambio = await Intercambio.findOne({ id: Number(id) }).lean();

    if (!intercambio) {
        throw new Error("El intercambio no existe.");
    }

    const { _id, ...datosIntercambio } = intercambio;
    const seleccionado = { ...datosIntercambio, seleccionadoPor: usuarioId };

    await Seleccionado.replaceOne(
        { id: intercambio.id, seleccionadoPor: usuarioId },
        seleccionado,
        { upsert: true },
    );

    return seleccionado;
}

/**
 * Elimina un intercambio de los favoritos de un usuario.
 *
 * @async
 * @param {number|string} id - Identificador del intercambio.
 * @param {number} usuarioId - Usuario propietario del favorito.
 * @returns {Promise<Object>} Favorito eliminado.
 * @throws {Error} Si el intercambio no está en sus favoritos.
 */
export async function eliminarSeleccionado(id, usuarioId) {
    const seleccionado = await Seleccionado.findOneAndDelete({
        id: Number(id),
        seleccionadoPor: usuarioId,
    }).lean();

    if (!seleccionado) {
        throw new Error("El intercambio no está en favoritos.");
    }

    return seleccionado;
}
