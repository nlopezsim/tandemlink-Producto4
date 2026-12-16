/**
 * @fileoverview Publicación/suscripción en tiempo real con Socket.IO.
 *
 * El servidor PUBLICA eventos cuando cambian los intercambios o los
 * seleccionados, y los clientes conectados se SUSCRIBEN a ellos.
 *
 * Seguridad: el socket comparte la sesión del servidor (misma cookie que la
 * web). Sin sesión válida la conexión se rechaza. Cada evento se envía solo
 * a quien puede verlo según su rol:
 *   - sala "usuario:<id>": todas las pestañas de ese usuario
 *   - sala "admins": los administradores (ven todos los intercambios)
 *
 * Eventos:
 *   intercambio:creado | intercambio:actualizado | intercambio:eliminado
 *   seleccionado:guardado | seleccionado:eliminado
 */
import { Server } from "socket.io";
import { Usuario } from "../models/Usuario.js";
import { ROLES, rolDe } from "../auth/permisos.js";

let io = null;

/**
 * Inicia Socket.IO sobre el servidor HTTP, reutilizando el middleware de sesión.
 * @param {import('node:http').Server} servidorHttp
 * @param {import('express').RequestHandler} middlewareSesion
 * @returns {Server}
 */
export function iniciarTiempoReal(servidorHttp, middlewareSesion) {
    io = new Server(servidorHttp);

    // La misma sesión (cookie) que usa Express.
    io.engine.use(middlewareSesion);

    // Autenticación del socket: se vuelve a leer el usuario de la base de datos.
    io.use(async (socket, next) => {
        try {
            const id = socket.request.session?.usuarioId;
            const usuario = id === undefined ? null : await Usuario.findOne({ id }).lean();

            if (!usuario) return next(new Error("UNAUTHENTICATED"));

            socket.data.usuario = usuario;
            next();
        } catch (error) {
            next(error);
        }
    });

    io.on("connection", (socket) => {
        const usuario = socket.data.usuario;

        socket.join(`usuario:${usuario.id}`);
        socket.join(`sesion:${socket.request.sessionID}`);
        if (rolDe(usuario) === ROLES.ADMIN) socket.join("admins");
    });

    return io;
}

/**
 * Publica un evento de intercambio: lo reciben su propietario y los admins.
 * @param {string} evento
 * @param {Object} intercambio
 * @param {...number} otrosUsuarios - Otros usuarios afectados (p. ej. el propietario anterior).
 */
export function publicarIntercambio(evento, intercambio, ...otrosUsuarios) {
    if (!io) return;
    const salas = new Set(["admins", `usuario:${intercambio.usuarioId}`]);
    otrosUsuarios.forEach((id) => salas.add(`usuario:${id}`));
    io.to([...salas]).emit(evento, intercambio);
}

/** Publica un evento de favoritos: solo lo recibe el usuario que lo hizo. */
export function publicarSeleccionado(evento, seleccionado, usuarioId) {
    io?.to(`usuario:${usuarioId}`).emit(evento, seleccionado);
}

/** Cierra los sockets de un usuario (p. ej. al cambiar su rol o borrarlo). */
export function desconectarUsuario(usuarioId) {
    io?.in(`usuario:${usuarioId}`).disconnectSockets(true);
}

/** Cierra los sockets de una sesión (al hacer logout). */
export function desconectarSesion(sessionID) {
    io?.in(`sesion:${sessionID}`).disconnectSockets(true);
}
