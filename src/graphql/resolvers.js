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

function usuarioPublico(usuario) {
    if (!usuario) return null;
    const { password, ...publico } = usuario;
    return publico;
}

function requireAuth(context) {
    if (!context?.usuario) throw new Error('Debes iniciar sesión');
    return context.usuario;
}

function requireAdminOrPropietario(usuario, propietarioId) {
    if (usuario.rol !== 'admin' && usuario.id !== String(propietarioId)) {
        throw new Error('Sin permisos');
    }
}

function parametrosResolver(source, args, context, info) {
    if (info === undefined) {
        if (context !== undefined) {
            return { source: null, args: source, context: args, info: context };
        }
        return { source: null, args: source, context: args, info: null };
    }
    return { source, args, context, info };
}

export const resolvers = {
    usuarios: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const usuario = requireAuth(context);
        const usuarios = usuario.rol === 'admin'
            ? await consultarUsuarios()
            : (await consultarUsuarios()).filter(item => item.id === usuario.id);
        return usuarios.map(usuarioPublico);
    },

    usuario: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id } = args;
        const usuarioSesion = requireAuth(context);
        requireAdminOrPropietario(usuarioSesion, id);
        return usuarioPublico(await buscarUsuario(id));
    },

    usuarioPorEmail: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { email } = args;
        const usuarioSesion = requireAuth(context);
        const usuario = await buscarUsuarioPorEmail(email);
        if (!usuario) return null;
        requireAdminOrPropietario(usuarioSesion, usuario.id);
        return usuarioPublico(usuario);
    },

    intercambios: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        requireAuth(context);
        return consultarIntercambios();
    },

    intercambio: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        requireAuth(context);
        return buscarIntercambio(args.id);
    },

    crearUsuario: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { datos } = args;
        const usuario = await crearUsuario({ ...datos, rol: 'usuario' });
        return usuarioPublico(usuario);
    },

    editarUsuario: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id, datos } = args;
        const usuario = requireAuth(context);
        requireAdminOrPropietario(usuario, id);
        const datosPermitidos = usuario.rol === 'admin'
            ? datos
            : { nombre: datos.nombre, email: datos.email, password: datos.password };
        return usuarioPublico(await editarUsuario(id, datosPermitidos));
    },

    eliminarUsuario: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id } = args;
        const usuario = requireAuth(context);
        requireAdminOrPropietario(usuario, id);
        return usuarioPublico(await eliminarUsuario(id));
    },

    crearIntercambio: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { datos } = args;
        const usuario = requireAuth(context);
        const intercambio = await crearIntercambio({ ...datos, usuarioId: usuario.id });
        context.io?.to('usuarios').emit('intercambio:cambiado', { tipo: 'creado', intercambio });
        return intercambio;
    },

    editarIntercambio: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id, datos } = args;
        const usuario = requireAuth(context);
        const intercambio = await buscarIntercambio(id);
        if (!intercambio) throw new Error('Intercambio no encontrado');
        requireAdminOrPropietario(usuario, intercambio.usuarioId);
        const { usuarioId, ...datosPermitidos } = datos;
        const actualizado = await editarIntercambio(id, datosPermitidos);
        context.io?.to('usuarios').emit('intercambio:cambiado', { tipo: 'actualizado', intercambio: actualizado });
        return actualizado;
    },

    eliminarIntercambio: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id } = args;
        const usuario = requireAuth(context);
        const intercambio = await buscarIntercambio(id);
        if (!intercambio) throw new Error('Intercambio no encontrado');
        requireAdminOrPropietario(usuario, intercambio.usuarioId);
        const eliminado = await eliminarIntercambio(id);
        context.io?.to('usuarios').emit('intercambio:cambiado', { tipo: 'eliminado', id });
        return eliminado;
    },

    seleccionados: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const usuario = requireAuth(context);
        return consultarSeleccionados(usuario.id);
    },

    guardarSeleccionado: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id } = args;
        const usuario = requireAuth(context);
        const intercambio = await guardarSeleccionado(id, usuario.id);
        context.io?.to(`usuario:${usuario.id}`).emit('seleccion:cambiada', { tipo: 'agregado', id });
        return intercambio;
    },

    eliminarSeleccionado: async (source, args, context, info) => {
        ({ source, args, context, info } = parametrosResolver(source, args, context, info));
        const { id } = args;
        const usuario = requireAuth(context);
        const intercambio = await eliminarSeleccionado(id, usuario.id);
        context.io?.to(`usuario:${usuario.id}`).emit('seleccion:cambiada', { tipo: 'eliminado', id });
        return intercambio;
    }
};
