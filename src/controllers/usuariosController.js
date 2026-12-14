
import Usuario from '../models/usuario.js';
import Intercambio from '../models/intercambio.js';
import Seleccionado from '../models/seleccionado.js';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

/**
 * Valida y convierte un identificador en número entero positivo.
 *
 * @param {number|string} id Identificador que se desea validar.
 * @returns {number} Identificador numérico.
 * @throws {Error} Si el identificador no es válido.
 */
function validarId(id) {
    const idNumerico = Number(id);

    if (!Number.isInteger(idNumerico) || idNumerico <= 0) {
        throw new Error('El identificador no es válido.');
    }

    return idNumerico;
}

/**
 * Consulta todos los usuarios.
 *
 * @returns {Promise<Array<Object>>} Lista de usuarios.
 */
export async function consultarUsuarios() {
    return await Usuario.find().lean();
}

/**
 * Busca un usuario por su identificador numérico.
 *
 * @param {number|string} id Identificador del usuario.
 * @returns {Promise<Object|null>} Usuario encontrado o null.
 */
export async function buscarUsuario(id) {
    const idNumerico = validarId(id);

    return await Usuario.findOne({
        id: idNumerico
    }).lean();
}

/**
 * Busca un usuario por su correo electrónico.
 *
 * @param {string} email Correo electrónico.
 * @returns {Promise<Object|null>} Usuario encontrado o null.
 */
export async function buscarUsuarioPorEmail(email) {
    const emailNormalizado = email.trim().toLowerCase();

    return await Usuario.findOne({
        email: emailNormalizado
    }).lean();
}

/**
 * Crea un usuario nuevo.
 *
 * El rol no se recibe desde el formulario:
 * todos los registros nuevos serán usuarios normales.
 *
 * @param {Object} datos Datos del usuario.
 * @returns {Promise<Object>} Usuario creado.
 */
export async function crearUsuario(datos) {
    const { nombre, email, password } = datos;

    if (!nombre?.trim() || !email?.trim() || !password) {
        throw new Error('Todos los campos son obligatorios.');
    }

    const emailNormalizado = email.trim().toLowerCase();

    const usuarioExistente = await buscarUsuarioPorEmail(emailNormalizado);

    if (usuarioExistente) {
        throw new Error('Ya existe un usuario con ese correo electrónico.');
    }

    const ultimoUsuario = await Usuario.findOne()
        .sort({ id: -1 })
        .lean();

    const nuevoId = ultimoUsuario ? ultimoUsuario.id + 1 : 1;

    const passwordCifrada = await bcrypt.hash(password, SALT_ROUNDS);

    const usuario = await Usuario.create({
        id: nuevoId,
        nombre: nombre.trim(),
        email: emailNormalizado,
        password: passwordCifrada,
        rol: 'usuario'
    });

    return usuario.toObject();
}

/**
 * Edita los datos de un usuario existente.
 *
 * @param {number|string} id Identificador del usuario.
 * @param {Object} datos Campos que se desean modificar.
 * @returns {Promise<Object>} Usuario actualizado.
 */
export async function editarUsuario(id, datos) {
    const idNumerico = validarId(id);

    const usuario = await Usuario.findOne({
        id: idNumerico
    });

    if (!usuario) {
        throw new Error('No se ha encontrado el usuario.');
    }

    if (datos.nombre !== undefined) {
        if (!datos.nombre.trim()) {
            throw new Error('El nombre no puede estar vacío.');
        }

        usuario.nombre = datos.nombre.trim();
    }

    if (datos.email !== undefined) {
        if (!datos.email.trim()) {
            throw new Error('El correo electrónico no puede estar vacío.');
        }

        const emailNormalizado = datos.email.trim().toLowerCase();

        const emailExistente = await Usuario.findOne({
            email: emailNormalizado,
            id: { $ne: idNumerico }
        });

        if (emailExistente) {
            throw new Error('Ya existe otro usuario con ese correo electrónico.');
        }

        usuario.email = emailNormalizado;
    }

    if (datos.password !== undefined) {
        if (!datos.password) {
            throw new Error('La contraseña no puede estar vacía.');
        }

        usuario.password = await bcrypt.hash(
            datos.password,
            SALT_ROUNDS
        );
    }

    await usuario.save();

    return usuario.toObject();
}

/**
 * Elimina un usuario y los datos relacionados con su cuenta.
 *
 * Elimina:
 * - Sus favoritos guardados.
 * - Los favoritos de sus intercambios publicados.
 * - Sus intercambios publicados.
 * - Su cuenta de usuario.
 *
 * @param {number|string} id Identificador del usuario.
 * @returns {Promise<Object>} Usuario eliminado.
 */
export async function eliminarUsuario(id) {
    const idNumerico = validarId(id);

    const usuario = await Usuario.findOne({
        id: idNumerico
    }).lean();

    if (!usuario) {
        throw new Error('No se ha encontrado el usuario.');
    }

    const intercambiosUsuario = await Intercambio.find({
        usuarioId: idNumerico
    }).select({
        id: 1,
        _id: 0
    }).lean();

    const idsIntercambios = intercambiosUsuario.map(
        intercambio => intercambio.id
    );

    // Elimina los favoritos guardados por el usuario
    // y los favoritos de sus propios intercambios.
    await Seleccionado.deleteMany({
        $or: [
            { usuarioFavoritoId: idNumerico },
            { id: { $in: idsIntercambios } }
        ]
    });

    // Elimina los intercambios publicados por el usuario.
    await Intercambio.deleteMany({
        usuarioId: idNumerico
    });

    // Finalmente elimina la cuenta.
    await Usuario.deleteOne({
        id: idNumerico
    });

    return usuario;
}
