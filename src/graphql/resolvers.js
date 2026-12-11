/**
 * @fileoverview Resolvers de GraphQL de TandemLink - Producto 4.
 * Conecta las consultas y mutaciones con los controladores de Mongoose ODM
 * y aplica verificación de autorización mediante JWT en operaciones protegidas.
 * @module graphql/resolvers
 */

import {
    consultarUsuarios,
    buscarUsuario,
    buscarUsuarioPorEmail,
    crearUsuario,
    editarUsuario,
    eliminarUsuario,
    loginUsuario
} from '../controllers/usuariosController.js';

import {
    consultarIntercambios,
    buscarIntercambio,
    crearIntercambio,
    editarIntercambio,
    eliminarIntercambio,
    obtenerEstadisticasIdiomas
} from '../controllers/intercambiosController.js';

import {
    consultarSeleccionados,
    guardarSeleccionado,
    eliminarSeleccionado
} from '../controllers/seleccionadosController.js';

import { requerirAutenticacion } from '../middleware/auth.js';

/**
 * Elimina el campo `password` antes de devolver un usuario por GraphQL.
 *
 * @param {Object|null} usuario - Documento de usuario.
 * @returns {Object|null} Usuario sin contraseña.
 */
function usuarioPublico(usuario) {
    if (!usuario) return null;
    const { password, ...datosPublicos } = usuario;
    return {
        ...datosPublicos,
        rol: datosPublicos.rol || 'usuario'
    };
}

/**
 * Comprueba la autorización JWT cuando la cabecera Authorization está presente
 * o cuando está activado el modo estricto (`JWT_STRICT=true` en `.env`).
 *
 * @param {Object} context - Contexto de la petición GraphQL (`{ req, usuario }`).
 */
function verificarAutorizacion(context) {
    const authHeader = context?.req?.headers?.authorization;
    if (authHeader || process.env.JWT_STRICT === 'true') {
        requerirAutenticacion(context);
    }
}

export const resolvers = {
    // ======================================================
    // CONSULTAS
    // ======================================================

    usuarios: async () => {
        const usuarios = await consultarUsuarios();
        return usuarios.map(usuarioPublico);
    },

    usuario: async ({ id }) => {
        const usuario = await buscarUsuario(id);
        return usuarioPublico(usuario);
    },

    usuarioPorEmail: async ({ email }) => {
        const usuario = await buscarUsuarioPorEmail(email);
        return usuarioPublico(usuario);
    },

    intercambios: () => consultarIntercambios(),

    intercambio: ({ id }) => buscarIntercambio(id),

    estadisticasIdiomas: () => obtenerEstadisticasIdiomas(),

    seleccionados: () => consultarSeleccionados(),

    // ======================================================
    // AUTENTICACIÓN JWT
    // ======================================================

    login: async ({ email, password }) => {
        const { usuario, token } = await loginUsuario(email, password);
        return {
            usuario: usuarioPublico(usuario),
            token
        };
    },

    // ======================================================
    // MUTACIONES DE USUARIOS
    // ======================================================

    crearUsuario: async ({ datos }) => {
        const usuario = await crearUsuario(datos);
        return usuarioPublico(usuario);
    },

    editarUsuario: async ({ id, datos }, context) => {
        verificarAutorizacion(context);
        const usuario = await editarUsuario(id, datos);
        return usuarioPublico(usuario);
    },

    eliminarUsuario: async ({ id }, context) => {
        verificarAutorizacion(context);
        const usuario = await eliminarUsuario(id);
        return usuarioPublico(usuario);
    },

    // ======================================================
    // MUTACIONES DE INTERCAMBIOS
    // ======================================================

    crearIntercambio: async ({ datos }, context) => {
        verificarAutorizacion(context);
        const creado = await crearIntercambio(datos);
        context?.io?.to('canal_intercambios').emit('intercambiosActualizados', creado);
        return creado;
    },

    editarIntercambio: async ({ id, datos }, context) => {
        verificarAutorizacion(context);
        const actualizado = await editarIntercambio(id, datos);
        context?.io?.to('canal_intercambios').emit('intercambiosActualizados', actualizado);
        return actualizado;
    },

    eliminarIntercambio: async ({ id }, context) => {
        verificarAutorizacion(context);
        const eliminado = await eliminarIntercambio(id);
        context?.io?.to('canal_intercambios').emit('intercambiosActualizados', eliminado);
        return eliminado;
    },

    // ======================================================
    // MUTACIONES DE FAVORITOS
    // ======================================================

    guardarSeleccionado: async ({ id }, context) => {
        verificarAutorizacion(context);
        const guardado = await guardarSeleccionado(id);
        context?.io?.to('canal_seleccionados').emit('seleccionadosActualizados', guardado);
        return guardado;
    },

    eliminarSeleccionado: async ({ id }, context) => {
        verificarAutorizacion(context);
        const eliminado = await eliminarSeleccionado(id);
        context?.io?.to('canal_seleccionados').emit('seleccionadosActualizados', eliminado);
        return eliminado;
    }
};