import Intercambio from '../models/intercambio.js';
import Usuario from '../models/usuario.js';
import Seleccionado from '../models/seleccionado.js';

/**
 * Valida un identificador numérico positivo.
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
 * Consulta todos los intercambios publicados.
 *
 * @returns {Promise<Array<Object>>} Lista de intercambios.
 */
export async function consultarIntercambios() {
    return await Intercambio.find().lean();
}

/**
 * Busca un intercambio por su identificador.
 *
 * @param {number} id Identificador.
 * @returns {Promise<Object|null>} Intercambio encontrado.
 */
export async function buscarIntercambio(id) {
    const idNumerico = validarId(id);

    return await Intercambio.findOne({ id: idNumerico }).lean();
}

/**
 * Valida el tipo de intercambio.
 *
 * @param {string} tipo Tipo de publicación.
 */
function validarTipo(tipo) {
    if (!['oferta', 'petición'].includes(tipo)) {
        throw new Error('El tipo debe ser oferta o petición.');
    }
}

/**
 * Valida la modalidad del intercambio.
 *
 * @param {string} modalidad Modalidad.
 */
function validarModalidad(modalidad) {
    if (!['Presencial', 'Online', 'Ambas'].includes(modalidad)) {
        throw new Error('La modalidad no es válida.');
    }
}

/**
 * Comprueba que el usuario propietario exista.
 *
 * @param {number} usuarioId Identificador del usuario.
 */
async function validarUsuario(usuarioId) {
    const usuario = await Usuario.findOne({ id: usuarioId });

    if (!usuario) {
        throw new Error('El usuario indicado no existe.');
    }
}

/**
 * Crea un intercambio asociado al usuario autenticado.
 *
 * @param {Object} datos Datos del intercambio.
 * @param {number} usuarioId Identificador del usuario autenticado.
 * @returns {Promise<Object>} Intercambio creado.
 */
export async function crearIntercambio(datos, usuarioId) {
    const propietarioId = validarId(usuarioId);

    const {
        tipo,
        idiomaOfrecido,
        idiomaBuscado,
        modalidad,
        descripcion
    } = datos;

    if (!tipo || !idiomaOfrecido || !idiomaBuscado || !modalidad || !descripcion) {
        throw new Error('Todos los campos del intercambio son obligatorios.');
    }

    validarTipo(tipo);
    validarModalidad(modalidad);
    await validarUsuario(propietarioId);

    const ultimoIntercambio = await Intercambio.findOne()
        .sort({ id: -1 })
        .lean();

    const nuevoId = ultimoIntercambio ? ultimoIntercambio.id + 1 : 1;

    const intercambio = await Intercambio.create({
        id: nuevoId,
        tipo,
        usuarioId: propietarioId,
        idiomaOfrecido,
        idiomaBuscado,
        modalidad,
        descripcion,
        fechaCreacion: new Date().toISOString().split('T')[0]
    });

    return intercambio.toObject();
}

/**
 * Edita un intercambio si pertenece al usuario autenticado.
 *
 * @param {number} id Identificador del intercambio.
 * @param {Object} datos Nuevos datos.
 * @param {number} usuarioId Identificador del usuario autenticado.
 * @param {boolean} esAdmin Indica si el usuario es administrador.
 * @returns {Promise<Object>} Intercambio actualizado.
 */
export async function editarIntercambio(id, datos, usuarioId, esAdmin = false) {
    const idNumerico = validarId(id);
    const propietarioId = validarId(usuarioId);

    const intercambio = await Intercambio.findOne({ id: idNumerico });

    if (!intercambio) {
        throw new Error('No se ha encontrado el intercambio.');
    }

    if (!esAdmin && intercambio.usuarioId !== propietarioId) {
        throw new Error('No tienes permiso para editar este intercambio.');
    }

    const camposPermitidos = [
        'tipo',
        'idiomaOfrecido',
        'idiomaBuscado',
        'modalidad',
        'descripcion'
    ];

    for (const campo of camposPermitidos) {
        if (datos[campo] !== undefined) {
            intercambio[campo] = datos[campo];
        }
    }

    if (datos.tipo !== undefined) validarTipo(datos.tipo);
    if (datos.modalidad !== undefined) validarModalidad(datos.modalidad);

    await intercambio.save();

    return intercambio.toObject();
}

/**
 * Elimina un intercambio si pertenece al usuario autenticado.
 *
 * También elimina las referencias del intercambio en los favoritos.
 *
 * @param {number} id Identificador del intercambio.
 * @param {number} usuarioId Identificador del usuario autenticado.
 * @param {boolean} esAdmin Indica si el usuario es administrador.
 * @returns {Promise<Object>} Intercambio eliminado.
 */
export async function eliminarIntercambio(id, usuarioId, esAdmin = false) {
    const idNumerico = validarId(id);
    const propietarioId = validarId(usuarioId);

    const intercambio = await Intercambio.findOne({ id: idNumerico });

    if (!intercambio) {
        throw new Error('No se ha encontrado el intercambio.');
    }

    if (!esAdmin && intercambio.usuarioId !== propietarioId) {
        throw new Error('No tienes permiso para eliminar este intercambio.');
    }

    // Eliminamos las referencias del intercambio en los favoritos.
    await Seleccionado.deleteMany({ id: idNumerico });

    // Eliminamos el intercambio de la base de datos.
    await Intercambio.deleteOne({ id: idNumerico });

    // Devolvemos los datos del intercambio eliminado para GraphQL.
    return intercambio.toObject();
}