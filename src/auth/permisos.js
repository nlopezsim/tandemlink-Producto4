/**
 * @fileoverview Roles y permisos de TandemLink (control de acceso basado en roles).
 *
 * Todo usuario autenticado puede gestionar SUS PROPIOS recursos (perfil,
 * intercambios, favoritos). Los permisos de esta tabla son los que
 * permiten actuar sobre recursos AJENOS y solo los tiene el administrador.
 */

/** Roles disponibles. */
export const ROLES = Object.freeze({
    ADMIN: "admin",
    USUARIO: "usuario",
});

export const ROLES_VALIDOS = Object.freeze(Object.values(ROLES));

/** Permisos sobre recursos de otros usuarios. */
export const PERMISOS = Object.freeze({
    USUARIOS_VER_TODOS: "usuarios:ver-todos",
    USUARIOS_EDITAR_CUALQUIERA: "usuarios:editar-cualquiera",
    USUARIOS_ELIMINAR_CUALQUIERA: "usuarios:eliminar-cualquiera",
    USUARIOS_ASIGNAR_ROL: "usuarios:asignar-rol",
    INTERCAMBIOS_VER_TODOS: "intercambios:ver-todos",
    INTERCAMBIOS_EDITAR_CUALQUIERA: "intercambios:editar-cualquiera",
    INTERCAMBIOS_ELIMINAR_CUALQUIERA: "intercambios:eliminar-cualquiera",
    INTERCAMBIOS_ASIGNAR_A_OTROS: "intercambios:asignar-a-otros",
});

const PERMISOS_POR_ROL = {
    [ROLES.ADMIN]: new Set(Object.values(PERMISOS)),
    [ROLES.USUARIO]: new Set(PERMISOS.INTERCAMBIOS_VER_TODOS),
};

/**
 * Devuelve el rol de un usuario. Si no tiene rol válido (por ejemplo,
 * usuarios anteriores a este sistema) se aplica el de menos privilegios.
 * @param {Object|null} usuario
 * @returns {string}
 */
export function rolDe(usuario) {
    return ROLES_VALIDOS.includes(usuario?.rol) ? usuario.rol : ROLES.USUARIO;
}

/**
 * Comprueba si un usuario tiene un permiso.
 * @param {Object|null} usuario
 * @param {string} permiso
 * @returns {boolean}
 */
export function tienePermiso(usuario, permiso) {
    if (!usuario) return false;
    return PERMISOS_POR_ROL[rolDe(usuario)].has(permiso);
}
