
/**
 * @fileoverview Módulo centralizado de acceso a datos de TandemLink.
 * Todas las operaciones se realizan mediante Fetch y la API GraphQL
 * del servidor. La sesión se mantiene mediante cookies.
 */

/**
 * Ejecuta una petición GraphQL al servidor.
 *
 * @param {string} query Consulta o mutación GraphQL.
 * @param {Object} variables Variables de la operación.
 * @returns {Promise<Object>} Datos devueltos por GraphQL.
 * @throws {Error} Si la petición o la operación falla.
 */
export async function ejecutarGraphQL(query, variables = {}) {
    const respuesta = await fetch("/graphql", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({ query, variables })
    });

    if (!respuesta.ok) {
        throw new Error(`Error del servidor: ${respuesta.status}`);
    }

    const resultado = await respuesta.json();

    if (resultado.errors && resultado.errors.length > 0) {
        throw new Error(resultado.errors[0].message);
    }

    return resultado.data;
}

/**
 * Consulta los datos del usuario que tiene la sesión activa.
 *
 * @returns {Promise<Object|null>} Usuario autenticado o null.
 */
export async function consultarSesionActual() {
    const datos = await ejecutarGraphQL(`
        query {
            sesionActual {
                id
                nombre
                email
                rol
            }
        }
    `);

    return datos.sesionActual;
}

/**
 * Consulta todos los usuarios. Requiere permisos de administrador.
 *
 * @returns {Promise<Array<Object>>} Lista de usuarios.
 */
export async function consultarUsuarios() {
    const datos = await ejecutarGraphQL(`
        query {
            usuarios {
                id
                nombre
                email
                rol
            }
        }
    `);

    return datos.usuarios;
}

/**
 * Consulta todos los intercambios.
 *
 * @returns {Promise<Array<Object>>} Lista de intercambios.
 */
export async function consultarIntercambios() {
    const datos = await ejecutarGraphQL(`
        query {
            intercambios {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `);

    return datos.intercambios;
}

/**
 * Alias para mantener compatibilidad con el dashboard.
 *
 * @returns {Promise<Array<Object>>} Lista de intercambios.
 */
export async function consultarIntercambiosBD() {
    return consultarIntercambios();
}

/**
 * Consulta los intercambios guardados como favoritos por el usuario activo.
 *
 * @returns {Promise<Array<Object>>} Lista de intercambios favoritos.
 */
export async function consultarSeleccionados() {
    const datos = await ejecutarGraphQL(`
        query {
            seleccionados {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `);

    return datos.seleccionados;
}

/**
 * Registra un usuario nuevo.
 *
 * @param {Object} usuario Datos del usuario.
 * @returns {Promise<Object>} Usuario creado.
 */
export async function crearUsuario(usuario) {
    const datos = await ejecutarGraphQL(`
        mutation CrearUsuario($datos: UsuarioInput!) {
            crearUsuario(datos: $datos) {
                id
                nombre
                email
                rol
            }
        }
    `, { datos: usuario });

    return datos.crearUsuario;
}

/**
 * Actualiza los datos de un usuario.
 *
 * @param {Object} usuario Datos actualizados.
 * @returns {Promise<Object>} Usuario actualizado.
 */
export async function editarUsuario(usuario) {
    const datosUsuario = {
        nombre: usuario.nombre,
        email: usuario.email
    };

    if (usuario.password && usuario.password.trim() !== "") {
        datosUsuario.password = usuario.password;
    }

    const datos = await ejecutarGraphQL(`
        mutation EditarUsuario(
            $id: ID!,
            $datos: UsuarioActualizarInput!
        ) {
            editarUsuario(id: $id, datos: $datos) {
                id
                nombre
                email
                rol
            }
        }
    `, {
        id: String(usuario.id),
        datos: datosUsuario
    });

    return datos.editarUsuario;
}

/**
 * Elimina un usuario. Requiere permisos de administrador.
 *
 * @param {number|string} id Identificador del usuario.
 * @returns {Promise<Object>} Usuario eliminado.
 */
export async function eliminarUsuario(id) {
    const datos = await ejecutarGraphQL(`
        mutation EliminarUsuario($id: ID!) {
            eliminarUsuario(id: $id) {
                id
                nombre
                email
                rol
            }
        }
    `, { id: String(id) });

    return datos.eliminarUsuario;
}

/**
 * Crea un intercambio asociado al usuario de la sesión activa.
 *
 * El identificador se obtiene del servidor y no se confía en el
 * identificador que pudiera enviar el navegador.
 *
 * @param {Object} intercambio Datos del intercambio.
 * @returns {Promise<Object>} Intercambio creado.
 */
export async function crearIntercambio(intercambio) {
    const usuario = await consultarSesionActual();

    if (!usuario) {
        throw new Error("Debes iniciar sesión para crear un intercambio.");
    }

    const datosIntercambio = {
        ...intercambio,
        usuarioId: String(usuario.id)
    };

    const datos = await ejecutarGraphQL(`
        mutation CrearIntercambio($datos: IntercambioInput!) {
            crearIntercambio(datos: $datos) {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `, { datos: datosIntercambio });

    return datos.crearIntercambio;
}

/**
 * Edita un intercambio existente.
 *
 * @param {number|string} id Identificador del intercambio.
 * @param {Object} cambios Datos que se desean modificar.
 * @returns {Promise<Object>} Intercambio actualizado.
 */
export async function editarIntercambio(id, cambios) {
    const datos = await ejecutarGraphQL(`
        mutation EditarIntercambio(
            $id: ID!,
            $datos: IntercambioActualizarInput!
        ) {
            editarIntercambio(id: $id, datos: $datos) {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `, {
        id: String(id),
        datos: cambios
    });

    return datos.editarIntercambio;
}

/**
 * Elimina un intercambio existente.
 *
 * @param {number|string} id Identificador del intercambio.
 * @returns {Promise<Object>} Intercambio eliminado.
 */
export async function eliminarIntercambio(id) {
    const datos = await ejecutarGraphQL(`
        mutation EliminarIntercambio($id: ID!) {
            eliminarIntercambio(id: $id) {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `, { id: String(id) });

    return datos.eliminarIntercambio;
}

/**
 * Guarda un intercambio en los favoritos del usuario autenticado.
 *
 * @param {Object|number|string} intercambio Intercambio o identificador.
 * @returns {Promise<Object>} Intercambio guardado.
 */
export async function guardarSeleccionado(intercambio) {
    const id = typeof intercambio === "object"
        ? intercambio.id
        : intercambio;

    const datos = await ejecutarGraphQL(`
        mutation GuardarSeleccionado($id: ID!) {
            guardarSeleccionado(id: $id) {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `, { id: String(id) });

    return datos.guardarSeleccionado;
}

/**
 * Elimina un intercambio de los favoritos del usuario autenticado.
 *
 * @param {number|string} id Identificador del intercambio.
 * @returns {Promise<Object>} Intercambio eliminado de favoritos.
 */
export async function eliminarSeleccionado(id) {
    const datos = await ejecutarGraphQL(`
        mutation EliminarSeleccionado($id: ID!) {
            eliminarSeleccionado(id: $id) {
                id
                tipo
                usuarioId
                idiomaOfrecido
                idiomaBuscado
                modalidad
                descripcion
                fechaCreacion
            }
        }
    `, { id: String(id) });

    return datos.eliminarSeleccionado;
}
