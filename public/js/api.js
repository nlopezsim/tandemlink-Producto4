// Cliente de la API del servidor (sesión por cookie + GraphQL).

export class ErrorApi extends Error {
    constructor(mensaje, codigo) {
        super(mensaje);
        this.codigo = codigo;
    }
}

let sesionCache;

// Ejecuta una consulta o mutación GraphQL.
export async function graphql(consulta, variables = {}) {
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

        // Sesión caducada: volver al login.
        if (codigo === "UNAUTHENTICATED") sesionCache = undefined;

        throw new ErrorApi(error.message, codigo);
    }

    return cuerpo.data;
}

// Devuelve el usuario de la sesión ({ id, nombre, email, rol }) o null.
export async function obtenerSesion(forzar = false) {
    if (sesionCache === undefined || forzar) {
        const respuesta = await fetch("/api/auth/me", { credentials: "same-origin" });
        const cuerpo = await respuesta.json();
        sesionCache = cuerpo.usuario;
    }
    return sesionCache;
}

export async function iniciarSesion(email, password) {
    const respuesta = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });
    const cuerpo = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
        throw new ErrorApi(cuerpo.error || "No se ha podido iniciar sesión");
    }

    sesionCache = cuerpo.usuario;
    return cuerpo.usuario;
}

export async function cerrarSesion() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    sesionCache = null;
}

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
