/**
 * @fileoverview Cliente de comunicación GraphQL y gestión de sesión JWT en el frontend.
 * Sustituye el almacenamiento local (localStorage/IndexedDB) por peticiones HTTP POST
 * al endpoint único `/graphql`, adjuntando automáticamente el token JWT en `Authorization`.
 *
 * @module public/js/almacenaje
 */

const ENDPOINT_GRAPHQL = "/graphql";
const CLAVE_SESION_USUARIO = "tandemlink_sesion_usuario";
const CLAVE_TOKEN_JWT = "tandemlink_jwt_token";

// ======================================================
// CLIENTE GENÉRICO GRAPHQL CON SOPORTE JWT
// ======================================================

/**
 * Envía una consulta (Query) o mutación (Mutation) al servidor GraphQL.
 * Si existe un token JWT guardado en localStorage, lo incluye en la cabecera
 * `Authorization: Bearer <token>` para autenticar operaciones protegidas.
 *
 * @async
 * @param {string} query - Consulta o mutación en sintaxis GraphQL.
 * @param {Object} [variables={}] - Variables parametrizadas para la operación.
 * @returns {Promise<Object>} Objeto `data` devuelto por el servidor GraphQL.
 * @throws {Error} Si la respuesta HTTP falla o GraphQL devuelve errores de validación/autorización.
 */
export async function ejecutarGraphQL(query, variables = {}) {
    const token = obtenerTokenJWT();

    const headers = {
        "Content-Type": "application/json"
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const respuesta = await fetch(ENDPOINT_GRAPHQL, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables })
    });

    const resultado = await respuesta.json();

    if (!respuesta.ok || (resultado.errors && resultado.errors.length > 0)) {
        const mensajeError = resultado.errors?.[0]?.message || `Error HTTP ${respuesta.status}`;
        throw new Error(mensajeError);
    }

    return resultado.data;
}

// ======================================================
// GESTIÓN DE SESIÓN Y TOKEN JWT
// ======================================================

/**
 * Devuelve el token JWT almacenado de la sesión activa o `null`.
 * @returns {string|null} Token JWT firmado.
 */
export function obtenerTokenJWT() {
    return localStorage.getItem(CLAVE_TOKEN_JWT);
}

/**
 * Devuelve el objeto del usuario autenticado (`{ id, nombre, email }`) o `null`.
 * @returns {Object|null} Datos públicos del usuario activo.
 */
export function obtenerUsuarioSesion() {
    const raw = localStorage.getItem(CLAVE_SESION_USUARIO);
    if (!raw) return null;
    try {
        const usuario = JSON.parse(raw);
        return {
            ...usuario,
            id: Number(usuario.id)
        };
    } catch {
        return null;
    }
}

/**
 * Devuelve el correo del usuario con sesión activa (compatibilidad con módulos previos).
 * @returns {string|null} Correo electrónico activo o `null`.
 */
export function obtenerUsuarioActivo() {
    return obtenerUsuarioSesion()?.email || null;
}

/**
 * Inicia sesión contra la mutación GraphQL `login`, almacena el token JWT
 * y guarda los datos públicos del usuario en localStorage.
 *
 * @async
 * @param {string} email - Correo electrónico del usuario.
 * @param {string} password - Contraseña en texto plano.
 * @returns {Promise<boolean>} `true` si el login fue exitoso; `false` si fallaron las credenciales.
 */
export async function loguearUsuario(email, password) {
    try {
        const query = `
            mutation Login($email: String!, $password: String!) {
                login(email: $email, password: $password) {
                    token
                    usuario {
                        id
                        nombre
                        email
                        rol
                    }
                }
            }
        `;

        const data = await ejecutarGraphQL(query, { email, password });

        if (data?.login?.token && data?.login?.usuario) {
            localStorage.setItem(CLAVE_TOKEN_JWT, data.login.token);
            localStorage.setItem(
                CLAVE_SESION_USUARIO,
                JSON.stringify({
                    ...data.login.usuario,
                    id: Number(data.login.usuario.id)
                })
            );
            return true;
        }
        return false;
    } catch (error) {
        console.warn("Fallo de autenticación:", error.message);
        return false;
    }
}

/**
 * Cierra la sesión actual eliminando tanto el token JWT como el perfil guardado.
 * @returns {void}
 */
export function cerrarSesion() {
    localStorage.removeItem(CLAVE_TOKEN_JWT);
    localStorage.removeItem(CLAVE_SESION_USUARIO);
}

// ======================================================
// OPERACIONES GRAPHQL DE USUARIOS
// ======================================================

/**
 * Obtiene todos los usuarios registrados desde MongoDB vía GraphQL.
 * @async
 * @returns {Promise<Array<Object>>} Listado de usuarios con `id` numérico.
 */
export async function consultarUsuarios() {
    const query = `
        query {
            usuarios {
                id
                nombre
                email
                rol
            }
        }
    `;
    const data = await ejecutarGraphQL(query);
    return (data.usuarios || []).map(u => ({
        ...u,
        id: Number(u.id)
    }));
}

/**
 * Registra un nuevo usuario en MongoDB mediante la mutación `crearUsuario`.
 * @async
 * @param {Object} usuario - `{ nombre, email, password }`.
 * @returns {Promise<{ok: boolean, mensaje?: string}>} Resultado de la operación.
 */
export async function crearUsuario(usuario) {
    try {
        const query = `
            mutation CrearUsuario($datos: UsuarioInput!) {
                crearUsuario(datos: $datos) {
                    id
                    nombre
                    email
                }
            }
        `;
        await ejecutarGraphQL(query, { datos: usuario });
        return { ok: true };
    } catch (error) {
        return { ok: false, mensaje: error.message };
    }
}

/**
 * Actualiza un usuario existente mediante la mutación protegida `editarUsuario`.
 * @async
 * @param {Object} usuarioActualizado - `{ id, nombre, email, password? }`.
 * @returns {Promise<{ok: boolean, usuario?: Object, mensaje?: string}>} Resultado de la edición.
 */
export async function editarUsuario(usuarioActualizado) {
    try {
        const { id, ...datos } = usuarioActualizado;
        const query = `
            mutation EditarUsuario($id: ID!, $datos: UsuarioActualizarInput!) {
                editarUsuario(id: $id, datos: $datos) {
                    id
                    nombre
                    email
                }
            }
        `;
        const data = await ejecutarGraphQL(query, { id: String(id), datos });

        // Si el usuario editado es el activo, actualizamos su perfil en localStorage
        const sesionActual = obtenerUsuarioSesion();
        if (sesionActual && sesionActual.id === Number(id) && data?.editarUsuario) {
            localStorage.setItem(
                CLAVE_SESION_USUARIO,
                JSON.stringify({
                    ...data.editarUsuario,
                    id: Number(data.editarUsuario.id)
                })
            );
        }

        return { ok: true, usuario: data.editarUsuario };
    } catch (error) {
        return { ok: false, mensaje: error.message };
    }
}

/**
 * Elimina un usuario mediante la mutación protegida `eliminarUsuario`.
 * @async
 * @param {number|string} id - Identificador del usuario a eliminar.
 * @returns {Promise<void>}
 */
export async function eliminarUsuario(id) {
    const query = `
        mutation EliminarUsuario($id: ID!) {
            eliminarUsuario(id: $id) {
                id
            }
        }
    `;
    await ejecutarGraphQL(query, { id: String(id) });

    // Si eliminó su propia cuenta, cerramos su sesión local
    const sesionActual = obtenerUsuarioSesion();
    if (sesionActual && sesionActual.id === Number(id)) {
        cerrarSesion();
    }
}

// ======================================================
// OPERACIONES GRAPHQL DE INTERCAMBIOS
// ======================================================

/**
 * Consulta todos los intercambios almacenados en MongoDB.
 * @async
 * @returns {Promise<Array<Object>>} Listado de intercambios con IDs numéricos.
 */
export async function consultarIntercambiosBD() {
    const query = `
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
    `;
    const data = await ejecutarGraphQL(query);
    return (data.intercambios || []).map(i => ({
        ...i,
        id: Number(i.id),
        usuarioId: Number(i.usuarioId)
    }));
}

/**
 * Crea un nuevo intercambio en MongoDB mediante la mutación protegida `crearIntercambio`.
 * @async
 * @param {Object} intercambio - Datos del nuevo intercambio.
 * @returns {Promise<Object>} Intercambio creado.
 */
export async function guardarIntercambioBD(intercambio) {
    const query = `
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
    `;
    const datos = {
        tipo: intercambio.tipo,
        usuarioId: String(intercambio.usuarioId),
        idiomaOfrecido: intercambio.idiomaOfrecido,
        idiomaBuscado: intercambio.idiomaBuscado,
        modalidad: intercambio.modalidad,
        descripcion: intercambio.descripcion
    };
    const data = await ejecutarGraphQL(query, { datos });
    return data.crearIntercambio;
}

/**
 * Actualiza un intercambio existente mediante la mutación protegida `editarIntercambio`.
 * @async
 * @param {Object} intercambio - Objeto con `id` y los campos modificados.
 * @returns {Promise<Object>} Intercambio actualizado.
 */
export async function actualizarIntercambioBD(intercambio) {
    const query = `
        mutation EditarIntercambio($id: ID!, $datos: IntercambioActualizarInput!) {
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
    `;
    const datos = {
        tipo: intercambio.tipo,
        idiomaOfrecido: intercambio.idiomaOfrecido,
        idiomaBuscado: intercambio.idiomaBuscado,
        modalidad: intercambio.modalidad,
        descripcion: intercambio.descripcion
    };
    const data = await ejecutarGraphQL(query, { id: String(intercambio.id), datos });
    return data.editarIntercambio;
}

/**
 * Elimina un intercambio mediante la mutación protegida `eliminarIntercambio`.
 * @async
 * @param {number|string} id - Identificador del intercambio.
 * @returns {Promise<void>}
 */
export async function eliminarIntercambioBD(id) {
    const query = `
        mutation EliminarIntercambio($id: ID!) {
            eliminarIntercambio(id: $id) {
                id
            }
        }
    `;
    await ejecutarGraphQL(query, { id: String(id) });
}

// ======================================================
// OPERACIONES GRAPHQL DE FAVORITOS / SELECCIONADOS
// ======================================================

/**
 * Consulta todos los intercambios guardados como favoritos en MongoDB.
 * @async
 * @returns {Promise<Array<Object>>} Lista de seleccionados.
 */
export async function consultarSeleccionados() {
    const query = `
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
    `;
    const data = await ejecutarGraphQL(query);
    return (data.seleccionados || []).map(s => ({
        ...s,
        id: Number(s.id),
        usuarioId: Number(s.usuarioId)
    }));
}

/**
 * Guarda un intercambio en la colección `seleccionados` de MongoDB.
 * @async
 * @param {Object|number|string} intercambioOId - Objeto intercambio o su `id`.
 * @returns {Promise<Object>} Favorito guardado.
 */
export async function guardarSeleccionado(intercambioOId) {
    const id = typeof intercambioOId === "object" ? intercambioOId.id : intercambioOId;
    const query = `
        mutation GuardarSeleccionado($id: ID!) {
            guardarSeleccionado(id: $id) {
                id
            }
        }
    `;
    const data = await ejecutarGraphQL(query, { id: String(id) });
    return data.guardarSeleccionado;
}

/**
 * Elimina un intercambio de favoritos en MongoDB.
 * @async
 * @param {number|string} id - Identificador del intercambio.
 * @returns {Promise<void>}
 */
export async function eliminarSeleccionado(id) {
    const query = `
        mutation EliminarSeleccionado($id: ID!) {
            eliminarSeleccionado(id: $id) {
                id
            }
        }
    `;
    await ejecutarGraphQL(query, { id: String(id) });
}