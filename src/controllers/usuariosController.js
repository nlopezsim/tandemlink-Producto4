/**
 * @fileoverview Controlador de usuarios de TandemLink migrado a Mongoose ODM y JWT.
 * Gestiona las operaciones CRUD sobre la colección `usuarios`, valida identificadores
 * y unicidad de correo electrónico, delega el cifrado de contraseñas al modelo Mongoose
 * y emite tokens JWT firmados durante el inicio de sesión.
 *
 * @module controllers/usuariosController
 */

// Importamos los modelos de Mongoose necesarios para operar sobre las colecciones.
import { Usuario } from '../models/Usuario.js';
import { Intercambio } from '../models/Intercambio.js';
import { Seleccionado } from '../models/Seleccionado.js';

// Importamos la utilidad para firmar tokens de sesión JWT.
import { generarTokenJWT } from '../middleware/auth.js';

// ======================================================
// VALIDAR IDENTIFICADORES
// ======================================================

/**
 * Valida y convierte un identificador de usuario a número entero positivo.
 *
 * Comprueba que el valor recibido pueda convertirse en un entero mayor que cero.
 * Si no cumple estas condiciones, lanza un error descriptivo.
 *
 * @param {number|string} id - Identificador del usuario que se desea validar.
 * @returns {number} Identificador convertido a número entero positivo.
 * @throws {Error} Si el identificador no es un entero positivo válido.
 */
function validarId(id) {
    const idNumerico = Number(id);

    if (!Number.isInteger(idNumerico) || idNumerico <= 0) {
        throw new Error('El identificador del usuario no es válido');
    }

    return idNumerico;
}

// ======================================================
// CONSULTAR Y BUSCAR USUARIOS
// ======================================================

/**
 * Consulta todos los usuarios almacenados en MongoDB mediante Mongoose.
 *
 * Utiliza `.lean()` para devolver objetos planos de JavaScript más ligeros
 * y listos para ser serializados en GraphQL.
 *
 * @async
 * @returns {Promise<Array<Object>>} Promesa que resuelve en un array de usuarios.
 */
export async function consultarUsuarios() {
    return await Usuario.find({}).lean();
}

/**
 * Busca un usuario por su identificador numérico secuencial (`id`).
 *
 * Valida previamente el identificador recibido y consulta el modelo `Usuario`.
 *
 * @async
 * @param {number|string} id - Identificador numérico del usuario que se busca.
 * @returns {Promise<Object|null>} Documento del usuario encontrado o `null` si no existe.
 * @throws {Error} Si el identificador proporcionado no es válido.
 */
export async function buscarUsuario(id) {
    const idNumerico = validarId(id);

    return await Usuario.findOne({ id: idNumerico }).lean();
}

/**
 * Busca un usuario mediante su dirección de correo electrónico.
 *
 * Comprueba que el correo sea una cadena no vacía, lo normaliza eliminando
 * espacios laterales y pasándolo a minúsculas antes de consultar MongoDB.
 *
 * @async
 * @param {string} email - Correo electrónico del usuario que se busca.
 * @returns {Promise<Object|null>} Documento del usuario encontrado o `null` si no existe.
 * @throws {Error} Si el correo electrónico no se proporciona o está vacío.
 */
export async function buscarUsuarioPorEmail(email) {
    // Comprobamos que el correo sea una cadena de texto válida.
    if (typeof email !== 'string' || !email.trim()) {
        throw new Error('El correo electrónico es obligatorio');
    }

    // Normalizamos el formato del correo electrónico.
    const emailNormalizado = email.trim().toLowerCase();

    return await Usuario.findOne({ email: emailNormalizado }).lean();
}

// ======================================================
// CREAR USUARIOS
// ======================================================

/**
 * Crea y persiste un nuevo usuario en MongoDB usando el modelo Mongoose `Usuario`.
 *
 * Valida los campos obligatorios, comprueba que el correo electrónico no esté
 * duplicado, calcula el siguiente identificador numérico secuencial (`id`) y delega
 * el cifrado seguro con `bcrypt` al hook `pre('save')` definido en el esquema.
 *
 * @async
 * @param {Object} datos - Datos de entrada del nuevo usuario.
 * @param {string} datos.nombre - Nombre visible del usuario.
 * @param {string} datos.email - Correo electrónico único del usuario.
 * @param {string} datos.password - Contraseña en texto plano (se cifrará antes de guardar).
 * @returns {Promise<Object>} Objeto plano con los datos del usuario recién creado.
 * @throws {Error} Si faltan campos obligatorios, los datos son inválidos o el email ya existe.
 */
export async function crearUsuario(datos) {
    // Verificamos que el parámetro recibido sea un objeto válido.
    if (!datos || typeof datos !== 'object') {
        throw new Error('Los datos del usuario no son válidos');
    }

    const { nombre, email, password } = datos;

    // Comprobamos que nombre, email y password sean cadenas no vacías.
    if (
        typeof nombre !== 'string' || !nombre.trim() ||
        typeof email !== 'string' || !email.trim() ||
        typeof password !== 'string' || !password.trim()
    ) {
        throw new Error('Nombre, email y contraseña son obligatorios');
    }

    // Normalizamos el correo electrónico para evitar duplicados por mayúsculas/espacios.
    const emailNormalizado = email.trim().toLowerCase();

    // Comprobamos si ya existe una cuenta asociada a ese correo.
    const emailExiste = await Usuario.findOne({ email: emailNormalizado });
    if (emailExiste) {
        throw new Error('Ya existe un usuario con ese correo electrónico');
    }

    // Calculamos el siguiente identificador numérico secuencial buscando el mayor `id` actual.
    const ultimoUsuario = await Usuario.findOne({}).sort({ id: -1 }).lean();
    const nuevoId = ultimoUsuario ? ultimoUsuario.id + 1 : 1;

    // Creamos el documento con Mongoose; el middleware pre('save') cifrará `password` con bcrypt.
    const nuevoUsuario = await Usuario.create({
        id: nuevoId,
        nombre: nombre.trim(),
        email: emailNormalizado,
        password
    });

    // Convertimos el documento Mongoose a objeto JavaScript estándar antes de devolverlo.
    return nuevoUsuario.toObject();
}

// ======================================================
// EDITAR USUARIOS
// ======================================================

/**
 * Actualiza los datos de un usuario existente en MongoDB mediante Mongoose.
 *
 * Recupera la instancia del documento Mongoose para que, al guardar con `.save()`,
 * se ejecuten las validaciones del esquema, el cifrado `bcrypt` si cambia la contraseña
 * y los hooks de auditoría (`actualizadoEn`).
 *
 * @async
 * @param {number|string} id - Identificador numérico del usuario a modificar.
 * @param {Object} datos - Campos opcionales que se desean actualizar.
 * @param {string} [datos.nombre] - Nuevo nombre del usuario.
 * @param {string} [datos.email] - Nuevo correo electrónico del usuario.
 * @param {string} [datos.password] - Nueva contraseña en texto plano.
 * @returns {Promise<Object>} Objeto plano con los datos actualizados del usuario.
 * @throws {Error} Si el ID es inválido, el usuario no existe, el email está duplicado o no hay cambios.
 */
export async function editarUsuario(id, datos) {
    // Validamos el identificador recibido.
    const idNumerico = validarId(id);

    // Comprobamos que se haya recibido un objeto de datos válido.
    if (!datos || typeof datos !== 'object') {
        throw new Error('Los datos de actualización no son válidos');
    }

    // Recuperamos el documento Mongoose completo (sin .lean()) para poder usar .save().
    const usuario = await Usuario.findOne({ id: idNumerico });
    if (!usuario) {
        throw new Error('Usuario no encontrado');
    }

    // Bandera para comprobar que al menos se modifica un campo.
    let hayCambios = false;

    // Validamos y preparamos el cambio de correo electrónico si se ha enviado.
    if (datos.email !== undefined) {
        if (typeof datos.email !== 'string' || !datos.email.trim()) {
            throw new Error('El correo no puede estar vacío');
        }

        const emailNormalizado = datos.email.trim().toLowerCase();

        // Verificamos que ningún otro usuario distinto utilice ya ese correo.
        const emailExiste = await Usuario.findOne({
            email: emailNormalizado,
            id: { $ne: idNumerico }
        });

        if (emailExiste) {
            throw new Error('Ya existe otro usuario con ese correo electrónico');
        }

        usuario.email = emailNormalizado;
        hayCambios = true;
    }

    // Validamos y preparamos el cambio de nombre si se ha enviado.
    if (datos.nombre !== undefined) {
        if (typeof datos.nombre !== 'string' || !datos.nombre.trim()) {
            throw new Error('El nombre no puede estar vacío');
        }

        usuario.nombre = datos.nombre.trim();
        hayCambios = true;
    }

    // Validamos y preparamos el cambio de contraseña si se ha enviado.
    if (datos.password !== undefined) {
        if (typeof datos.password !== 'string' || !datos.password.trim()) {
            throw new Error('La contraseña no puede estar vacía');
        }

        // Asignamos la nueva contraseña; el hook pre('save') la cifrará automáticamente.
        usuario.password = datos.password;
        hayCambios = true;
    }

    // Evitamos ejecutar un guardado innecesario si no se indicó ningún cambio.
    if (!hayCambios) {
        throw new Error('No se han indicado campos para actualizar');
    }

    // Persistimos los cambios disparando validaciones y hooks de Mongoose.
    await usuario.save();

    return usuario.toObject();
}

// ======================================================
// ELIMINAR USUARIOS
// ======================================================

/**
 * Elimina un usuario y realiza el borrado en cascada de sus datos asociados.
 *
 * Localiza al usuario por su `id`, elimina de `seleccionados` todos los favoritos
 * vinculados a sus publicaciones, borra sus publicaciones de `intercambios` y
 * finalmente elimina el documento del usuario.
 *
 * @async
 * @param {number|string} id - Identificador numérico del usuario a eliminar.
 * @returns {Promise<Object>} Datos del usuario eliminado antes del borrado.
 * @throws {Error} Si el identificador no es válido o el usuario no existe.
 */
export async function eliminarUsuario(id) {
    const idNumerico = validarId(id);

    // Comprobamos que el usuario exista antes de iniciar el borrado en cascada.
    const usuario = await Usuario.findOne({ id: idNumerico }).lean();
    if (!usuario) {
        throw new Error('Usuario no encontrado');
    }

    // Buscamos todos los intercambios publicados por el usuario.
    const intercambiosUsuario = await Intercambio.find({ usuarioId: usuario.id }).lean();

    // Extraemos los identificadores numéricos de dichos intercambios.
    const idsIntercambios = intercambiosUsuario.map((intercambio) => intercambio.id);

    // Si tenía intercambios publicados, los retiramos también de la colección de favoritos.
    if (idsIntercambios.length > 0) {
        await Seleccionado.deleteMany({ id: { $in: idsIntercambios } });
    }

    // Eliminamos todos los intercambios creados por el usuario.
    await Intercambio.deleteMany({ usuarioId: usuario.id });

    // Eliminamos finalmente el registro del usuario.
    await Usuario.deleteOne({ id: usuario.id });

    return usuario;
}

// ======================================================
// AUTENTICACIÓN CON JWT
// ======================================================

/**
 * Autentica a un usuario mediante correo y contraseña y genera un token JWT firmado.
 *
 * Verifica las credenciales comparando la contraseña recibida contra el hash almacenado
 * mediante el método de instancia `verificarPassword()` del modelo `Usuario`.
 *
 * @async
 * @param {string} email - Correo electrónico introducido en el login.
 * @param {string} password - Contraseña en texto plano introducida en el login.
 * @returns {Promise<{usuario: Object, token: string}>} Perfil del usuario y token JWT firmado.
 * @throws {Error} Si faltan credenciales o si el correo/contraseña son incorrectos.
 */
export async function loginUsuario(email, password) {
    // Comprobamos que ambos campos hayan sido proporcionados.
    if (!email || !password) {
        throw new Error('Correo y contraseña obligatorios');
    }

    // Buscamos el usuario por correo normalizado.
    const usuario = await Usuario.findOne({ email: email.trim().toLowerCase() });
    if (!usuario) {
        throw new Error('Credenciales incorrectas');
    }

    // Comprobamos la contraseña usando el método criptográfico del modelo Mongoose.
    const passwordValida = await usuario.verificarPassword(password);
    if (!passwordValida) {
        throw new Error('Credenciales incorrectas');
    }

    // Firmamos un nuevo token JWT con los datos públicos del usuario.
    const token = generarTokenJWT(usuario);

    return {
        usuario: usuario.toObject(),
        token
    };
}