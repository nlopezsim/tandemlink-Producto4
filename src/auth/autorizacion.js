/**
 * @fileoverview Funciones de autorización para los resolvers de GraphQL.
 * Lanzan GraphQLError con código UNAUTHENTICATED o FORBIDDEN.
 */
import { GraphQLError } from "graphql";
import { tienePermiso } from "./permisos.js";

function error(mensaje, code) {
    return new GraphQLError(mensaje, { extensions: { code } });
}

/**
 * Exige una sesión iniciada y devuelve el usuario de la sesión.
 * @param {{usuario: Object|null}} contexto
 * @returns {Object}
 */
export function exigirAutenticado(contexto) {
    if (!contexto?.usuario) {
        throw error("Debes iniciar sesión", "UNAUTHENTICATED");
    }
    return contexto.usuario;
}

/**
 * Exige que el usuario de la sesión tenga un permiso.
 * @param {{usuario: Object|null}} contexto
 * @param {string} permiso
 * @returns {Object} Usuario de la sesión.
 */
export function exigirPermiso(contexto, permiso) {
    const usuario = exigirAutenticado(contexto);
    if (!tienePermiso(usuario, permiso)) {
        throw error("No tienes permisos para realizar esta acción", "FORBIDDEN");
    }
    return usuario;
}

/**
 * Exige ser el propietario del recurso o tener el permiso indicado.
 * @param {{usuario: Object|null}} contexto
 * @param {number} propietarioId - Id del usuario dueño del recurso.
 * @param {string} permiso - Permiso que permite actuar sobre recursos ajenos.
 * @returns {Object} Usuario de la sesión.
 */
export function exigirPropietarioOPermiso(contexto, propietarioId, permiso) {
    const usuario = exigirAutenticado(contexto);
    if (usuario.id === Number(propietarioId)) return usuario;
    return exigirPermiso(contexto, permiso);
}
