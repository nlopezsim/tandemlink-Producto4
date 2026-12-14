import {
    consultarUsuarios,
    buscarUsuario,
    buscarUsuarioPorEmail,
    crearUsuario,
    editarUsuario,
    eliminarUsuario
} from '../controllers/usuariosController.js';

import {
    consultarIntercambios,
    buscarIntercambio,
    crearIntercambio,
    editarIntercambio,
    eliminarIntercambio
} from '../controllers/intercambiosController.js';

import {
    consultarSeleccionados,
    guardarSeleccionado,
    eliminarSeleccionado
} from '../controllers/seleccionadosController.js';

import bcrypt from 'bcrypt';
import Usuario from '../models/usuario.js';

// ======================================================
// TRANSFORMACIÓN DE DATOS
// ======================================================

/**
 * Elimina los datos privados de un usuario.
 *
 * @param {Object|null} usuario Usuario recuperado.
 * @returns {Object|null} Datos públicos del usuario.
 */
function usuarioPublico(usuario) {
    if (!usuario) return null;

    const datos = typeof usuario.toObject === 'function'
        ? usuario.toObject()
        : usuario;

    const { password, _id, ...datosPublicos } = datos;

    return datosPublicos;
}

// ======================================================
// NOTIFICACIONES EN TIEMPO REAL
// ======================================================

/**
 * Notifica a los clientes conectados que los intercambios
 * han cambiado y que deben actualizar su información.
 *
 * @param {Object} io Servidor Socket.IO.
 */
function notificarIntercambiosActualizados(io) {
    if (io) {
        io.emit('intercambios:actualizados');
    }
}

// ======================================================
// COMPROBACIÓN DE PERMISOS
// ======================================================

/**
 * Recupera el usuario autenticado a partir de la sesión.
 *
 * @param {Object} req Petición HTTP.
 * @returns {Promise<Object>} Usuario autenticado.
 */
async function obtenerUsuarioAutenticado(req) {
    if (!req.session?.usuarioId) {
        throw new Error('Debes iniciar sesión para realizar esta operación.');
    }

    const usuario = await Usuario.findOne({
        id: req.session.usuarioId
    }).lean();

    if (!usuario) {
        throw new Error('La sesión no es válida. Inicia sesión de nuevo.');
    }

    return usuario;
}

/**
 * Comprueba que el usuario tenga permisos de administrador.
 *
 * @param {Object} req Petición HTTP.
 * @returns {Promise<Object>} Administrador autenticado.
 */
async function exigirAdmin(req) {
    const usuario = await obtenerUsuarioAutenticado(req);

    if (usuario.rol !== 'admin') {
        throw new Error('No tienes permisos de administrador.');
    }

    return usuario;
}

/**
 * Comprueba que el usuario pueda gestionar una cuenta.
 *
 * Puede gestionar su propia cuenta o cualquier cuenta si es admin.
 *
 * @param {Object} req Petición HTTP.
 * @param {number|string} id Identificador de la cuenta.
 * @returns {Promise<Object>} Usuario autenticado.
 */
async function exigirPropietarioOAdmin(req, id) {
    const usuario = await obtenerUsuarioAutenticado(req);

    if (usuario.rol !== 'admin' && usuario.id !== Number(id)) {
        throw new Error('No tienes permiso para modificar esta cuenta.');
    }

    return usuario;
}

// ======================================================
// GESTIÓN DE SESIONES
// ======================================================

/**
 * Regenera la sesión actual.
 *
 * @param {Object} req Petición HTTP.
 * @returns {Promise<void>}
 */
function regenerarSesion(req) {
    return new Promise((resolve, reject) => {
        req.session.regenerate(error => {
            if (error) reject(error);
            else resolve();
        });
    });
}

/**
 * Guarda la sesión en MongoDB.
 *
 * @param {Object} req Petición HTTP.
 * @returns {Promise<void>}
 */
function guardarSesion(req) {
    return new Promise((resolve, reject) => {
        req.session.save(error => {
            if (error) reject(error);
            else resolve();
        });
    });
}

/**
 * Destruye la sesión actual.
 *
 * @param {Object} req Petición HTTP.
 * @returns {Promise<void>}
 */
function destruirSesion(req) {
    return new Promise((resolve, reject) => {
        req.session.destroy(error => {
            if (error) reject(error);
            else resolve();
        });
    });
}

// ======================================================
// RESOLVERS GRAPHQL
// ======================================================

export const resolvers = {

    // ==================================================
    // CONSULTAS DE USUARIOS
    // ==================================================

    usuarios: async (args, { req }) => {
        await exigirAdmin(req);

        const usuarios = await consultarUsuarios();
        return usuarios.map(usuarioPublico);
    },

    usuario: async ({ id }, { req }) => {
        await exigirPropietarioOAdmin(req, id);

        const usuario = await buscarUsuario(id);
        return usuarioPublico(usuario);
    },

    usuarioPorEmail: async ({ email }, { req }) => {
        await exigirAdmin(req);

        const usuario = await buscarUsuarioPorEmail(email);
        return usuarioPublico(usuario);
    },

    sesionActual: async (args, { req }) => {
        if (!req.session?.usuarioId) {
            return null;
        }

        const usuario = await buscarUsuario(req.session.usuarioId);

        return usuarioPublico(usuario);
    },

    // ==================================================
    // CONSULTAS DE INTERCAMBIOS
    // ==================================================

    intercambios: async (args, { req }) => {
        await obtenerUsuarioAutenticado(req);
        return await consultarIntercambios();
    },

    intercambio: async ({ id }, { req }) => {
        await obtenerUsuarioAutenticado(req);
        return await buscarIntercambio(id);
    },

    // ==================================================
    // AUTENTICACIÓN
    // ==================================================

    iniciarSesion: async ({ email, password }, { req }) => {
        const correo = email.trim().toLowerCase();

        const usuario = await Usuario.findOne({
            email: correo
        });

        if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
            throw new Error('Correo electrónico o contraseña incorrectos.');
        }

        await regenerarSesion(req);

        req.session.usuarioId = usuario.id;
        req.session.rol = usuario.rol;

        await guardarSesion(req);

        return usuarioPublico(usuario);
    },

    cerrarSesion: async (args, { req, res }) => {
        if (req.session) {
            await destruirSesion(req);
        }

        res.clearCookie('tandemlink.sid');

        return true;
    },

    // ==================================================
    // MUTACIONES DE USUARIOS
    // ==================================================

    /**
     * El registro público siempre crea usuarios normales.
     */
    crearUsuario: async ({ datos }) => {
        const usuario = await crearUsuario(datos);
        return usuarioPublico(usuario);
    },

    editarUsuario: async ({ id, datos }, { req }) => {
        await exigirPropietarioOAdmin(req, id);

        const usuario = await editarUsuario(id, datos);
        return usuarioPublico(usuario);
    },

    eliminarUsuario: async ({ id }, { req }) => {
        await exigirAdmin(req);

        const usuario = await eliminarUsuario(id);
        return usuarioPublico(usuario);
    },

    // ==================================================
    // MUTACIONES DE INTERCAMBIOS
    // ==================================================

    /**
     * Crea un intercambio y notifica a los clientes conectados.
     */
    crearIntercambio: async ({ datos }, { req, io }) => {
        const usuario = await obtenerUsuarioAutenticado(req);

        // El propietario se obtiene de la sesión, no del navegador.
        const intercambio = await crearIntercambio(datos, usuario.id);

        console.log('RESOLVER: se ha creado un intercambio.');

        notificarIntercambiosActualizados(io);

        return intercambio;
    },

    /**
     * Edita un intercambio y notifica a los clientes conectados.
     */
    editarIntercambio: async ({ id, datos }, { req, io }) => {
        const usuario = await obtenerUsuarioAutenticado(req);

        const intercambio = await editarIntercambio(
            id,
            datos,
            usuario.id,
            usuario.rol === 'admin'
        );

        notificarIntercambiosActualizados(io);

        return intercambio;
    },

    /**
     * Elimina un intercambio y notifica a los clientes conectados.
     */
    eliminarIntercambio: async ({ id }, { req, io }) => {
        const usuario = await obtenerUsuarioAutenticado(req);

        const intercambio = await eliminarIntercambio(
            id,
            usuario.id,
            usuario.rol === 'admin'
        );

        console.log('RESOLVER: intercambio eliminado:', intercambio.id);

        notificarIntercambiosActualizados(io);

        return intercambio;
    },

    // ==================================================
    // CONSULTAS Y MUTACIONES DE FAVORITOS
    // ==================================================

    seleccionados: async (args, { req }) => {
        const usuario = await obtenerUsuarioAutenticado(req);

        return await consultarSeleccionados(usuario.id);
    },

    guardarSeleccionado: async ({ id }, { req }) => {
        const usuario = await obtenerUsuarioAutenticado(req);

        return await guardarSeleccionado(id, usuario.id);
    },

    eliminarSeleccionado: async ({ id }, { req }) => {
        const usuario = await obtenerUsuarioAutenticado(req);

        return await eliminarSeleccionado(id, usuario.id);
    }
};