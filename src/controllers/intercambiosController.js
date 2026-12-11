/**
 * @fileoverview Controlador CRUD de intercambios lingüísticos migrado a Mongoose ODM.
 * Gestiona la consulta, búsqueda, creación, edición, borrado con limpieza en favoritos
 * y cálculo de estadísticas agregadas por idioma sobre la colección `intercambios`.
 *
 * @module controllers/intercambiosController
 */

// Importamos los modelos Mongoose necesarios para gestionar intercambios y relaciones.
import { Intercambio } from '../models/Intercambio.js';
import { Usuario } from '../models/Usuario.js';
import { Seleccionado } from '../models/Seleccionado.js';

// ======================================================
// CONSULTAR Y BUSCAR INTERCAMBIOS
// ======================================================

/**
 * Obtiene todos los intercambios almacenados en MongoDB mediante Mongoose.
 *
 * Devuelve los documentos como objetos planos de JavaScript usando `.lean()`.
 *
 * @async
 * @returns {Promise<Array<Object>>} Listado completo de intercambios publicados.
 */
export async function consultarIntercambios() {
    return await Intercambio.find({}).lean();
}

/**
 * Busca un intercambio concreto por su identificador numérico (`id`).
 *
 * @async
 * @param {number|string} id - Identificador numérico del intercambio.
 * @returns {Promise<Object|null>} Intercambio encontrado o `null` si no existe.
 */
export async function buscarIntercambio(id) {
    return await Intercambio.findOne({ id: Number(id) }).lean();
}

// ======================================================
// VALIDACIONES DE DOMINIO
// ======================================================

/**
 * Valida y normaliza el tipo de intercambio lingüístico.
 *
 * Admite únicamente `oferta` o `petición` (aceptando esta última con o sin tilde
 * y normalizándola siempre a `'petición'`).
 *
 * @param {string} tipo - Tipo de intercambio recibido.
 * @returns {string} Tipo normalizado (`'oferta'` o `'petición'`).
 * @throws {Error} Si el valor recibido no corresponde a un tipo permitido.
 */
function validarTipo(tipo) {
    const valor = tipo?.trim().toLowerCase();

    if (valor === 'oferta') return 'oferta';

    // Normalizamos tanto "peticion" como "petición" al formato estándar con tilde.
    if (valor === 'petición' || valor === 'peticion') {
        return 'petición';
    }

    throw new Error('El tipo debe ser oferta o petición');
}

/**
 * Valida y normaliza la modalidad en la que se realizará el intercambio.
 *
 * @param {string} modalidad - Modalidad recibida (`presencial`, `online` o `ambas`).
 * @returns {string} Modalidad capitalizada (`'Presencial'`, `'Online'` o `'Ambas'`).
 * @throws {Error} Si la modalidad no coincide con ninguna de las opciones válidas.
 */
function validarModalidad(modalidad) {
    const valor = modalidad?.trim().toLowerCase();

    if (valor === 'presencial') return 'Presencial';
    if (valor === 'online') return 'Online';
    if (valor === 'ambas') return 'Ambas';

    throw new Error('La modalidad debe ser presencial, online o ambas');
}

/**
 * Verifica la integridad referencial comprobando que el usuario autor exista en MongoDB.
 *
 * @async
 * @param {number|string} usuarioId - Identificador numérico del usuario autor.
 * @returns {Promise<void>} Resuelve si el usuario existe.
 * @throws {Error} Si no existe ningún usuario registrado con ese `usuarioId`.
 */
async function validarUsuario(usuarioId) {
    const usuarioExiste = await Usuario.findOne({ id: Number(usuarioId) }).lean();

    if (!usuarioExiste) {
        throw new Error('El usuario asociado no existe');
    }
}

// ======================================================
// CREAR INTERCAMBIOS
// ======================================================

/**
 * Crea y guarda un nuevo intercambio en MongoDB mediante el modelo `Intercambio`.
 *
 * Valida la presencia de todos los campos obligatorios, normaliza tipo y modalidad,
 * verifica que el usuario autor exista, asigna el siguiente `id` secuencial y persiste
 * el documento disparando los hooks de auditoría de Mongoose.
 *
 * @async
 * @param {Object} datos - Datos del nuevo intercambio.
 * @param {string} datos.tipo - Tipo de publicación (`oferta` o `petición`).
 * @param {number|string} datos.usuarioId - Identificador del usuario que publica.
 * @param {string} datos.idiomaOfrecido - Idioma que ofrece el usuario.
 * @param {string} datos.idiomaBuscado - Idioma que desea practicar.
 * @param {string} datos.modalidad - Modalidad (`Presencial`, `Online` o `Ambas`).
 * @param {string} datos.descripcion - Texto descriptivo del intercambio.
 * @returns {Promise<Object>} Objeto plano con el intercambio recién creado.
 * @throws {Error} Si falta algún campo obligatorio o fallan las validaciones.
 */
export async function crearIntercambio(datos) {
    const {
        tipo,
        usuarioId,
        idiomaOfrecido,
        idiomaBuscado,
        modalidad,
        descripcion
    } = datos;

    // Verificamos que ningún campo obligatorio llegue vacío o indefinido.
    if (
        !tipo ||
        usuarioId === undefined ||
        usuarioId === null ||
        !idiomaOfrecido?.trim() ||
        !idiomaBuscado?.trim() ||
        !modalidad ||
        !descripcion?.trim()
    ) {
        throw new Error('Todos los campos del intercambio son obligatorios');
    }

    // Validamos tipo, modalidad y existencia del usuario autor.
    const tipoValidado = validarTipo(tipo);
    const modalidadValidada = validarModalidad(modalidad);
    await validarUsuario(usuarioId);

    // Calculamos el siguiente identificador numérico secuencial.
    const ultimoIntercambio = await Intercambio.findOne({}).sort({ id: -1 }).lean();
    const nuevoId = ultimoIntercambio ? ultimoIntercambio.id + 1 : 1;

    // Creamos el documento en MongoDB a través del modelo Mongoose.
    const creado = await Intercambio.create({
        id: nuevoId,
        tipo: tipoValidado,
        usuarioId: Number(usuarioId),
        idiomaOfrecido: idiomaOfrecido.trim(),
        idiomaBuscado: idiomaBuscado.trim(),
        modalidad: modalidadValidada,
        descripcion: descripcion.trim(),
        fechaCreacion: new Date().toISOString().split('T')[0]
    });

    return creado.toObject();
}

// ======================================================
// EDITAR INTERCAMBIOS
// ======================================================

/**
 * Actualiza los campos indicados de un intercambio existente mediante Mongoose.
 *
 * Recupera el documento completo para aplicar los cambios parciales y ejecutar
 * `.save()`, garantizando la validación del esquema y los hooks de auditoría.
 *
 * @async
 * @param {number|string} id - Identificador numérico del intercambio a editar.
 * @param {Object} datos - Campos opcionales a modificar.
 * @param {string} [datos.tipo] - Nuevo tipo de intercambio.
 * @param {number|string} [datos.usuarioId] - Nuevo usuario autor.
 * @param {string} [datos.idiomaOfrecido] - Nuevo idioma ofrecido.
 * @param {string} [datos.idiomaBuscado] - Nuevo idioma buscado.
 * @param {string} [datos.modalidad] - Nueva modalidad.
 * @param {string} [datos.descripcion] - Nueva descripción.
 * @returns {Promise<Object>} Objeto plano con el intercambio actualizado.
 * @throws {Error} Si el intercambio no existe o alguno de los valores no es válido.
 */
export async function editarIntercambio(id, datos) {
    // Buscamos el documento Mongoose completo para poder modificarlo y validarlo al guardar.
    const intercambio = await Intercambio.findOne({ id: Number(id) });
    if (!intercambio) {
        throw new Error('Intercambio no encontrado');
    }

    // Validamos y aplicamos cada campo opcional si ha sido proporcionado.
    if (datos.tipo !== undefined) {
        intercambio.tipo = validarTipo(datos.tipo);
    }

    if (datos.usuarioId !== undefined) {
        await validarUsuario(datos.usuarioId);
        intercambio.usuarioId = Number(datos.usuarioId);
    }

    if (datos.idiomaOfrecido !== undefined) {
        if (!datos.idiomaOfrecido.trim()) {
            throw new Error('El idioma ofrecido no puede estar vacío');
        }
        intercambio.idiomaOfrecido = datos.idiomaOfrecido.trim();
    }

    if (datos.idiomaBuscado !== undefined) {
        if (!datos.idiomaBuscado.trim()) {
            throw new Error('El idioma buscado no puede estar vacío');
        }
        intercambio.idiomaBuscado = datos.idiomaBuscado.trim();
    }

    if (datos.modalidad !== undefined) {
        intercambio.modalidad = validarModalidad(datos.modalidad);
    }

    if (datos.descripcion !== undefined) {
        if (!datos.descripcion.trim()) {
            throw new Error('La descripción no puede estar vacía');
        }
        intercambio.descripcion = datos.descripcion.trim();
    }

    // Guardamos los cambios ejecutando validadores y hooks pre/post de Mongoose.
    await intercambio.save();

    return intercambio.toObject();
}

// ======================================================
// ELIMINAR INTERCAMBIOS
// ======================================================

/**
 * Elimina un intercambio de MongoDB y retira su copia de favoritos si existía.
 *
 * @async
 * @param {number|string} id - Identificador numérico del intercambio a eliminar.
 * @returns {Promise<Object>} Objeto plano con los datos del intercambio eliminado.
 * @throws {Error} Si el intercambio no existe en la base de datos.
 */
export async function eliminarIntercambio(id) {
    // Comprobamos que el intercambio exista antes de proceder al borrado.
    const intercambio = await Intercambio.findOne({ id: Number(id) }).lean();
    if (!intercambio) {
        throw new Error('Intercambio no encontrado');
    }

    // Eliminamos también su posible registro en la colección de seleccionados.
    await Seleccionado.deleteOne({ id: Number(id) });

    // Eliminamos el intercambio de la colección principal.
    await Intercambio.deleteOne({ id: Number(id) });

    return intercambio;
}

// ======================================================
// AGREGACIONES Y ESTADÍSTICAS
// ======================================================

/**
 * Obtiene estadísticas agregadas de publicaciones agrupadas por idioma ofrecido.
 *
 * Invoca el método estático `obtenerEstadisticasPorIdioma()` del modelo `Intercambio`,
 * que ejecuta un pipeline `.aggregate()` de MongoDB desglosando totales por modalidad.
 *
 * @async
 * @returns {Promise<Array<Object>>} Métricas por idioma ordenadas por volumen de publicaciones.
 */
export async function obtenerEstadisticasIdiomas() {
    return await Intercambio.obtenerEstadisticasPorIdioma();
}