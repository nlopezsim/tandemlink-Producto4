/**
 * @fileoverview Endpoints REST de autenticación: login, logout y sesión actual.
 */
import { Router } from "express";
import bcrypt from "bcrypt";
import { buscarUsuarioPorEmail, usuarioPublico } from "../controllers/usuariosController.js";
import { NOMBRE_COOKIE } from "../auth/sesion.js";
import { desconectarSesion } from "../realtime/tiempoReal.js";
import { segundosBloqueo, registrarFallo, limpiarFallos } from "../auth/limitadorLogin.js";

export const authRouter = Router();

// Hash ficticio para que el tiempo de respuesta sea similar exista o no el correo.
const HASH_FALSO = await bcrypt.hash("tandemlink-hash-falso", 12);

const promesa = (fn) => new Promise((resolve, reject) =>
    fn((err) => (err ? reject(err) : resolve())));

/** POST /api/auth/login  { email, password } */
authRouter.post("/login", async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
        return res.status(400).json({ error: "Correo y contraseña son obligatorios" });
    }

    const espera = segundosBloqueo(req.ip, email);
    if (espera > 0) {
        res.set("Retry-After", String(espera));
        return res.status(429).json({ error: "Demasiados intentos fallidos. Inténtalo más tarde." });
    }

    const usuario = await buscarUsuarioPorEmail(email);
    const correcto = await bcrypt.compare(password, usuario?.password ?? HASH_FALSO);

    if (!usuario || !correcto) {
        registrarFallo(req.ip, email);
        return res.status(401).json({ error: "Correo electrónico o contraseña incorrectos" });
    }

    limpiarFallos(req.ip, email);

    // Nueva sesión al autenticarse (evita la fijación de sesión).
    await promesa((cb) => req.session.regenerate(cb));
    req.session.usuarioId = usuario.id;
    await promesa((cb) => req.session.save(cb));

    res.json({ usuario: usuarioPublico(usuario) });
});

/** POST /api/auth/logout */
authRouter.post("/logout", async (req, res) => {
    if (req.session) {
        const sessionID = req.sessionID;
        await promesa((cb) => req.session.destroy(cb));
        desconectarSesion(sessionID);   // cierra los sockets de esta sesión
    }
    res.clearCookie(NOMBRE_COOKIE);
    res.status(204).end();
});

/** GET /api/auth/me → { usuario } (null si no hay sesión) */
authRouter.get("/me", (req, res) => {
    res.json({ usuario: req.usuario ? usuarioPublico(req.usuario) : null });
});
