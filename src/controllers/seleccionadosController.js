/**
 * @fileoverview Controlador de intercambios seleccionados (favoritos) migrado a Mongoose ODM.
 * Gestiona la consulta, guardado sin duplicados (upsert) y eliminación de intercambios
 * marcados como favoritos sobre la colección `seleccionados`.
 *
 * @module controllers/seleccionadosController
 */

// Importamos los modelos Mongoose de Intercambio y Seleccionado.
import { Intercambio } from '../models/Intercambio.js';
import { Seleccionado } from '../models/Seleccionado.js';

// ======================================================
// CONSULTAR INTERCAMBIOS SELECCIONADOS
// ======================================================

/**
 * Consulta todos los intercambios guardados en la colección de favoritos.
 *
 * @async
 * @returns {Promise<Array<Object>>} Lista de intercambios seleccionados.
 */
export async function consultarSeleccionados() {
    return await Seleccionado.find({}).lean();
}

// ======================================================
// GUARDAR UN INTERCAMBIO COMO FAVORITO
// ======================================================

/**
 * Guarda o actualiza un intercambio dentro de la colección `seleccionados`.
 *
 * Verifica primero que el intercambio original exista en `intercambios`,
 * limpia los metadatos internos de Mongoose (`_id`, `__v`, marcas de auditoría)
 * y realiza una operación atómica `findOneAndUpdate` con `upsert: true` para
 * evitar duplicados y mantener sincronizados sus datos.
 *
 * @async
 * @param {number|string} id - Identificador numérico del intercambio a guardar en favoritos.
 * @returns {Promise<Object>} Documento del intercambio guardado en seleccionados.
 * @throws {Error} Si el intercambio original no existe en la colección `intercambios`.
 */
export async function guardarSeleccionado(id) {
    // Buscamos el intercambio original en la colección principal.
    const intercambio = await Intercambio.findOne({ id: Number(id) }).lean();
    if (!intercambio) {
        throw new Error('El intercambio no existe.');
    }

    // Extraemos y descartamos los metadatos internos de MongoDB/Mongoose antes de copiar.
    const { _id, __v, creadoEn, actualizadoEn, ...datosIntercambio } = intercambio;

    // Insertamos o actualizamos de forma atómica el favorito garantizando unicidad por `id`.
    const actualizado = await Seleccionado.findOneAndUpdate(
        { id: intercambio.id },
        { $set: datosIntercambio },
        {
            upsert: true,
            new: true,
            runValidators: true
        }
    ).lean();

    return actualizado;
}

// ======================================================
// ELIMINAR UN INTERCAMBIO DE FAVORITOS
// ======================================================

/**
 * Elimina un intercambio de la colección de favoritos por su identificador numérico.
 *
 * @async
 * @param {number|string} id - Identificador numérico del intercambio a retirar de favoritos.
 * @returns {Promise<Object>} Documento del favorito que ha sido eliminado.
 * @throws {Error} Si el intercambio no se encontraba guardado en favoritos.
 */
export async function eliminarSeleccionado(id) {
    // Buscamos y eliminamos el registro en una sola operación atómica.
    const seleccionado = await Seleccionado.findOneAndDelete({ id: Number(id) }).lean();

    if (!seleccionado) {
        throw new Error('El intercambio no está en favoritos.');
    }

    return seleccionado;
}