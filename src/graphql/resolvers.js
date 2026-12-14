
/**
 * Importamos las funciones del controlador de usuarios.
 * Estas funciones permiten consultar, crear, editar y eliminar usuarios.
 */
import {
    consultarUsuarios,
    buscarUsuario,
    buscarUsuarioPorEmail,
    crearUsuario,
    editarUsuario,
    eliminarUsuario,
    usuarioPublico
} from '../controllers/usuariosController.js';

/**
 * Importamos las funciones del controlador de intercambios.
 * Estas funciones permiten gestionar las publicaciones de intercambios.
 */
import {
    consultarIntercambios,
    buscarIntercambio,
    crearIntercambio,
    editarIntercambio,
    eliminarIntercambio,
    anadirAutores
} from '../controllers/intercambiosController.js';

/**
 * Importamos las funciones del controlador de intercambios seleccionados.
 * Estas funciones permiten consultar, guardar y eliminar favoritos.
 */
import {
    consultarSeleccionados,
    guardarSeleccionado,
    eliminarSeleccionado
} from '../controllers/seleccionadosController.js';

import {
    exigirAutenticado,
    exigirPermiso,
    exigirPropietarioOPermiso
} from '../auth/autorizacion.js';
import { PERMISOS, tienePermiso } from '../auth/permisos.js';
import {
    publicarIntercambio,
    publicarSeleccionado,
    desconectarUsuario
} from '../realtime/tiempoReal.js';

const definido = (valor) => valor !== undefined && valor !== null;

/** Añade el nombre del autor a un único intercambio. */
const conAutor = async (intercambio) => (await anadirAutores([intercambio]))[0];

// ======================================================
// RESOLVERS DE GRAPHQL
// ======================================================

/**
 * Conecta el esquema GraphQL con los controladores y aplica en el servidor
 * la autenticación y los permisos por rol. Cada resolver recibe como segundo
 * argumento el contexto: { usuario, req }, donde usuario es el de la sesión.
 *
 * @type {Object}
 */
export const resolvers = {

    // ---------------- Consultas de usuarios ----------------

    /** Usuario de la sesión actual o null. */
    yo: (args, contexto) => usuarioPublico(contexto.usuario),

    /** Lista de usuarios (solo administradores). */
    usuarios: async (args, contexto) => {
        exigirPermiso(contexto, PERMISOS.USUARIOS_VER_TODOS);
        return (await consultarUsuarios()).map(usuarioPublico);
    },

    /** Un usuario: el propio o cualquiera si es administrador. */
    usuario: async ({ id }, contexto) => {
        exigirPropietarioOPermiso(contexto, id, PERMISOS.USUARIOS_VER_TODOS);
        return usuarioPublico(await buscarUsuario(id));
    },

    /** Búsqueda por correo (solo administradores). */
    usuarioPorEmail: async ({ email }, contexto) => {
        exigirPermiso(contexto, PERMISOS.USUARIOS_VER_TODOS);
        return usuarioPublico(await buscarUsuarioPorEmail(email));
    },

    // ---------------- Consultas de intercambios ----------------

    /** Admin: todos los intercambios. Usuario normal: solo los suyos. */
    intercambios: async (args, contexto) => {
        const usuario = exigirAutenticado(contexto);
        const propios = tienePermiso(usuario, PERMISOS.INTERCAMBIOS_VER_TODOS)
            ? undefined
            : usuario.id;
        return anadirAutores(await consultarIntercambios(propios));
    },

    /** Un intercambio: el propio o cualquiera si es administrador. */
    intercambio: async ({ id }, contexto) => {
        exigirAutenticado(contexto);
        const intercambio = await buscarIntercambio(id);
        if (!intercambio) return null;
        exigirPropietarioOPermiso(contexto, intercambio.usuarioId, PERMISOS.INTERCAMBIOS_VER_TODOS);
        return conAutor(intercambio);
    },

    // ---------------- Mutaciones de usuarios ----------------

    /**
     * Registro público. Solo un administrador puede asignar un rol;
     * sin rol, la cuenta se crea siempre como "usuario".
     */
    crearUsuario: async ({ datos }, contexto) => {
        if (definido(datos.rol)) {
            exigirPermiso(contexto, PERMISOS.USUARIOS_ASIGNAR_ROL);
        }
        return usuarioPublico(await crearUsuario(datos));
    },

    /** Edita el propio perfil, o cualquiera si es administrador. */
    editarUsuario: async ({ id, datos }, contexto) => {
        exigirPropietarioOPermiso(contexto, id, PERMISOS.USUARIOS_EDITAR_CUALQUIERA);
        if (definido(datos.rol)) {
            exigirPermiso(contexto, PERMISOS.USUARIOS_ASIGNAR_ROL);
        }
        const antes = await buscarUsuario(id);
        const editado = usuarioPublico(await editarUsuario(id, datos));

        // Si cambia el rol, se cierran sus sockets: al reconectar se aplican los nuevos permisos.
        if (editado.rol !== usuarioPublico(antes).rol) desconectarUsuario(editado.id);

        return editado;
    },

    /** Elimina la propia cuenta, o cualquiera si es administrador. */
    eliminarUsuario: async ({ id }, contexto) => {
        exigirPropietarioOPermiso(contexto, id, PERMISOS.USUARIOS_ELIMINAR_CUALQUIERA);
        // Sus intercambios se borran en cascada: se avisa a los clientes.
        const intercambios = await anadirAutores(await consultarIntercambios(Number(id)));
        const eliminado = usuarioPublico(await eliminarUsuario(id));

        intercambios.forEach((i) => publicarIntercambio("intercambio:eliminado", i));
        desconectarUsuario(eliminado.id);

        return eliminado;
    },

    // ---------------- Mutaciones de intercambios ----------------

    /** El intercambio pertenece al usuario de la sesión salvo que un admin indique otro. */
    crearIntercambio: async ({ datos }, contexto) => {
        const usuario = exigirAutenticado(contexto);
        const datosFinales = { ...datos };

        if (!definido(datos.usuarioId)) {
            datosFinales.usuarioId = usuario.id;
        } else if (Number(datos.usuarioId) !== usuario.id) {
            exigirPermiso(contexto, PERMISOS.INTERCAMBIOS_ASIGNAR_A_OTROS);
        }

        const creado = await conAutor(await crearIntercambio(datosFinales));
        publicarIntercambio("intercambio:creado", creado);
        return creado;
    },

    /** Edita un intercambio propio, o cualquiera si es administrador. */
    editarIntercambio: async ({ id, datos }, contexto) => {
        exigirAutenticado(contexto);

        const existente = await buscarIntercambio(id);
        if (!existente) throw new Error("Intercambio no encontrado");

        exigirPropietarioOPermiso(
            contexto,
            existente.usuarioId,
            PERMISOS.INTERCAMBIOS_EDITAR_CUALQUIERA
        );

        // Cambiar el autor equivale a asignarlo a otro usuario.
        if (datos.usuarioId !== undefined && Number(datos.usuarioId) !== existente.usuarioId) {
            exigirPermiso(contexto, PERMISOS.INTERCAMBIOS_ASIGNAR_A_OTROS);
        }

        const editado = await conAutor(await editarIntercambio(id, datos));
        publicarIntercambio("intercambio:actualizado", editado, existente.usuarioId);
        return editado;
    },

    /** Elimina un intercambio propio, o cualquiera si es administrador. */
    eliminarIntercambio: async ({ id }, contexto) => {
        exigirAutenticado(contexto);

        const existente = await buscarIntercambio(id);
        if (!existente) throw new Error("Intercambio no encontrado");

        exigirPropietarioOPermiso(
            contexto,
            existente.usuarioId,
            PERMISOS.INTERCAMBIOS_ELIMINAR_CUALQUIERA
        );

        const eliminado = await conAutor(await eliminarIntercambio(id));
        publicarIntercambio("intercambio:eliminado", eliminado);
        return eliminado;
    },

    // ---------------- Favoritos (personales) ----------------

    seleccionados: async (args, contexto) => {
        const usuario = exigirAutenticado(contexto);
        const lista = await consultarSeleccionados(usuario.id);
        // Un usuario normal solo ve favoritos de intercambios a los que tiene acceso.
        const visibles = tienePermiso(usuario, PERMISOS.INTERCAMBIOS_VER_TODOS)
            ? lista
            : lista.filter((i) => i.usuarioId === usuario.id);
        return anadirAutores(visibles);
    },

    guardarSeleccionado: async ({ id }, contexto) => {
        const usuario = exigirAutenticado(contexto);

        const existente = await buscarIntercambio(id);
        if (!existente) throw new Error("El intercambio no existe.");
        exigirPropietarioOPermiso(contexto, existente.usuarioId, PERMISOS.INTERCAMBIOS_VER_TODOS);

        const guardado = await conAutor(await guardarSeleccionado(id, usuario.id));
        publicarSeleccionado("seleccionado:guardado", guardado, usuario.id);
        return guardado;
    },

    eliminarSeleccionado: async ({ id }, contexto) => {
        const usuario = exigirAutenticado(contexto);
        const eliminado = await conAutor(await eliminarSeleccionado(id, usuario.id));
        publicarSeleccionado("seleccionado:eliminado", eliminado, usuario.id);
        return eliminado;
    }
};
