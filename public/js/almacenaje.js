// =====================================
// ALMACENAJE: persistencia en el servidor mediante la API fetch
// =====================================
//
// Producto 4: este módulo ya no usa localStorage ni IndexedDB. Todas las
// funciones hacen peticiones HTTP (fetch) al servicio web del Producto 3:
//   - /api/auth/*  -> sesión (login, logout, usuario activo)
//   - /graphql     -> usuarios, intercambios y seleccionados
// La sesión se mantiene en el servidor y viaja en una cookie httpOnly
// (credentials: "same-origin"). Todas las funciones son asíncronas y lanzan
// ErrorApi si el servidor rechaza la operación (p. ej. 401 sin sesión o
// 403 sin permisos); el código del error está en error.codigo.

const CAMPOS_USUARIO = "id nombre email rol";
const CAMPOS_INTERCAMBIO =
    "id tipo usuarioId usuarioNombre idiomaOfrecido idiomaBuscado modalidad descripcion fechaCreacion";

export class ErrorApi extends Error {
    constructor(mensaje, codigo) {
        super(mensaje);
        this.codigo = codigo;
    }
}

// -------------------------------------
// Utilidades de comunicación
// -------------------------------------

// Ejecuta una consulta o mutación GraphQL con fetch.
async function graphql(consulta, variables = {}) {
    const respuesta = await fetch("/graphql", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: consulta, variables })
    });

    let cuerpo;
    try {
        cuerpo = await respuesta.json();
    } catch {
        throw new ErrorApi("Respuesta no válida del servidor");
    }

    if (cuerpo.errors?.length) {
        const error = cuerpo.errors[0];
        const codigo = error.extensions?.code;

        // Sesión caducada: se olvida el usuario guardado en memoria.
        if (codigo === "UNAUTHENTICATED") sesionCache = undefined;

        throw new ErrorApi(error.message, codigo);
    }

    return cuerpo.data;
}

// Petición JSON a los endpoints REST de autenticación.
async function peticionAuth(ruta, opciones = {}) {
    const respuesta = await fetch(`/api/auth/${ruta}`, {
        credentials: "same-origin",
        ...opciones
    });
    const cuerpo = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
        throw new ErrorApi(cuerpo.error || "No se ha podido completar la operación");
    }

    return cuerpo;
}

// Funciones de ayuda para la interfaz
export const esAdmin = usuario => usuario?.rol === "admin";

// Los ID de GraphQL llegan como texto.
export const mismoId = (a, b) => String(a) === String(b);

// Redirige al login si el error indica que no hay sesión.
export function gestionarErrorSesion(error) {
    if (error?.codigo === "UNAUTHENTICATED") {
        window.location.href = "login.html";
        return true;
    }
    return false;
}


// =====================================
// SESIÓN (cookie gestionada por el servidor)
// =====================================

let sesionCache;

// Devuelve el usuario activo ({ id, nombre, email, rol }) o null.
export async function obtenerUsuarioActivo(forzar = false) {
    if (sesionCache === undefined || forzar) {
        sesionCache = (await peticionAuth("me")).usuario;
    }
    return sesionCache;
}

export async function loguearUsuario(email, password) {
    const cuerpo = await peticionAuth("login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });

    sesionCache = cuerpo.usuario;
    return cuerpo.usuario;
}

export async function cerrarSesion() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    sesionCache = null;
}


// =====================================
// USUARIOS
// =====================================

// Un administrador recibe todos los usuarios; un usuario normal, solo el suyo.
export async function consultarUsuarios() {
    const sesion = await obtenerUsuarioActivo();

    if (!sesion) return [];
    if (!esAdmin(sesion)) return [sesion];

    return (await graphql(`{ usuarios { ${CAMPOS_USUARIO} } }`)).usuarios;
}

// usuario: { nombre, email, password, rol? } (el rol solo lo admite un admin)
export async function crearUsuario(usuario) {
    return (await graphql(
        `mutation($datos: UsuarioInput!) { crearUsuario(datos: $datos) { ${CAMPOS_USUARIO} } }`,
        { datos: usuario }
    )).crearUsuario;
}

// usuarioActualizado: { id, nombre?, email?, password?, rol? }
export async function editarUsuario(usuarioActualizado) {
    const { id, ...datos } = usuarioActualizado;

    const usuario = (await graphql(
        `mutation($id: ID!, $datos: UsuarioActualizarInput!) {
            editarUsuario(id: $id, datos: $datos) { ${CAMPOS_USUARIO} }
        }`,
        { id, datos }
    )).editarUsuario;

    // Si se ha editado el usuario activo, se refresca la sesión en memoria.
    if (sesionCache && mismoId(sesionCache.id, id)) sesionCache = usuario;

    return usuario;
}

export async function eliminarUsuario(id) {
    return (await graphql(
        `mutation($id: ID!) { eliminarUsuario(id: $id) { id } }`,
        { id }
    )).eliminarUsuario;
}


// =====================================
// INTERCAMBIOS
// =====================================

// Consultar todos los intercambios
export async function consultarIntercambiosBD() {
    return (await graphql(`{ intercambios { ${CAMPOS_INTERCAMBIO} } }`)).intercambios;
}

// Guardar un intercambio nuevo (el servidor lo asigna al usuario de la sesión)
export async function guardarIntercambioBD(intercambio) {
    return (await graphql(
        `mutation($datos: IntercambioInput!) { crearIntercambio(datos: $datos) { ${CAMPOS_INTERCAMBIO} } }`,
        { datos: intercambio }
    )).crearIntercambio;
}

// Actualizar un intercambio existente: intercambio = { id, ...campos }
export async function actualizarIntercambioBD(intercambio) {
    const { id, ...datos } = intercambio;

    return (await graphql(
        `mutation($id: ID!, $datos: IntercambioActualizarInput!) {
            editarIntercambio(id: $id, datos: $datos) { ${CAMPOS_INTERCAMBIO} }
        }`,
        { id, datos }
    )).editarIntercambio;
}

// Eliminar un intercambio
export async function eliminarIntercambioBD(id) {
    return (await graphql(
        `mutation($id: ID!) { eliminarIntercambio(id: $id) { id } }`,
        { id }
    )).eliminarIntercambio;
}


// =====================================
// INTERCAMBIOS SELECCIONADOS (personales de cada usuario)
// =====================================

// Consultar los intercambios seleccionados del usuario activo
export async function consultarSeleccionados() {
    return (await graphql(`{ seleccionados { ${CAMPOS_INTERCAMBIO} } }`)).seleccionados;
}

// Guardar un intercambio como seleccionado (se indica su id; el servidor guarda la copia)
export async function guardarSeleccionado(id) {
    return (await graphql(
        `mutation($id: ID!) { guardarSeleccionado(id: $id) { id } }`,
        { id }
    )).guardarSeleccionado;
}

// Eliminar un intercambio de la selección
export async function eliminarSeleccionado(id) {
    return (await graphql(
        `mutation($id: ID!) { eliminarSeleccionado(id: $id) { id } }`,
        { id }
    )).eliminarSeleccionado;
}
