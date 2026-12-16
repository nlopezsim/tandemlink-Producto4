/**
 * @fileoverview Sesiones en el servidor. El navegador solo guarda una cookie
 * con el identificador de sesión (httpOnly); los datos de la sesión viven en
 * MongoDB (colección "sesiones"). En cada petición se vuelve a leer el usuario
 * de la base de datos, de modo que cambios de rol o borrados surten efecto
 * de inmediato.
 */
import crypto from "node:crypto";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { Usuario } from "../models/Usuario.js";

export const NOMBRE_COOKIE = "tandemlink.sid";

/**
 * Crea el middleware de sesión (requiere la conexión a MongoDB ya abierta).
 * @returns {import('express').RequestHandler}
 */
export function crearMiddlewareSesion() {
    let secreto = process.env.SESSION_SECRET;
    if (!secreto) {
        secreto = crypto.randomBytes(32).toString("hex");
        console.warn(
            "SESSION_SECRET no definido: se usa uno temporal y las sesiones se invalidarán al reiniciar.",
        );
    }

    const minutos = Number(process.env.SESSION_MINUTOS) || 120;

    return session({
        name: NOMBRE_COOKIE,
        secret: secreto,
        resave: false,
        saveUninitialized: false,
        rolling: true,
        store: MongoStore.create({
            client: mongoose.connection.getClient(),
            dbName: process.env.MONGODB_DATABASE,
            collectionName: "sesiones",
            ttl: minutos * 60,
        }),
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.COOKIE_SECURE === "true",
            maxAge: minutos * 60 * 1000,
        },
    });
}

/**
 * Carga en req.usuario el usuario de la sesión (o null).
 * Se lee de la base de datos en cada petición.
 */
export async function cargarUsuario(req, res, next) {
    req.usuario = null;
    const id = req.session?.usuarioId;

    if (id !== undefined) {
        const usuario = await Usuario.findOne({ id }).lean();
        if (usuario) {
            req.usuario = usuario;
        } else {
            // El usuario ya no existe: la sesión deja de ser válida.
            delete req.session.usuarioId;
        }
    }
    next();
}

/** Protege páginas HTML: sin sesión redirige al login. */
export function requerirSesionPagina(req, res, next) {
    if (req.usuario) return next();
    res.redirect("/login.html");
}
