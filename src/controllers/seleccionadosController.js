
import Seleccionado from '../models/seleccionado.js';
import Intercambio from '../models/intercambio.js';

/**
 * Valida que un identificador sea un número entero positivo.
 *
 * @param {number|string} id Identificador.
 * @returns {number} Identificador validado.
 */
function validarId(id) {
    const idNumerico = Number(id);

    if (!Number.isInteger(idNumerico) || idNumerico < 1) {
        throw new Error('El identificador debe ser un número entero positivo.');
    }

    return idNumerico;
}

/**
 * Consulta los favoritos de un usuario.
 *
 * @param {number} usuarioFavoritoId Identificador del usuario.
 * @returns {Promise<Array<Object>>} Favoritos del usuario.
 */
export async function consultarSeleccionados(usuarioFavoritoId) {
    const usuarioId = validarId(usuarioFavoritoId);

    return await Seleccionado.find({
        usuarioFavoritoId: usuarioId
    }).lean();
}

/**
 * Guarda un intercambio en los favoritos de un usuario.
 *
 * @param {number} id Identificador del intercambio.
 * @param {number} usuarioFavoritoId Identificador del usuario.
 * @returns {Promise<Object>} Favorito guardado.
 */
export async function guardarSeleccionado(id, usuarioFavoritoId) {
    const idNumerico = validarId(id);
    const usuarioId = validarId(usuarioFavoritoId);

    const intercambio = await Intercambio.findOne({
        id: idNumerico
    }).lean();

    if (!intercambio) {
        throw new Error('No se ha encontrado el intercambio.');
    }

    if (intercambio.usuarioId === usuarioId) {
        throw new Error('No puedes guardar tu propio intercambio como favorito.');
    }

    const favorito = {
        ...intercambio,
        usuarioFavoritoId: usuarioId
    };

    return await Seleccionado.findOneAndUpdate(
        {
            id: idNumerico,
            usuarioFavoritoId: usuarioId
        },
        {
            $set: favorito
        },
        {
            upsert: true,
            new: true,
            runValidators: true
        }
    ).lean();
}


/**
 * Elimina un intercambio de los favoritos de un usuario.
 *
 * Devuelve los datos del intercambio eliminado para que
 * GraphQL pueda completar el tipo Intercambio.
 *
 * @param {number} id Identificador del intercambio.
 * @param {number} usuarioFavoritoId Identificador del usuario.
 * @returns {Promise<Object>} Intercambio eliminado.
 */
export async function eliminarSeleccionado(id, usuarioFavoritoId) {
    const idNumerico = validarId(id);
    const usuarioId = validarId(usuarioFavoritoId);

    const intercambioEliminado = await Seleccionado.findOneAndDelete({
        id: idNumerico,
        usuarioFavoritoId: usuarioId
    }).lean();

    if (!intercambioEliminado) {
        throw new Error(
            'El intercambio no estaba guardado en tus favoritos.'
        );
    }

    return intercambioEliminado;
}
