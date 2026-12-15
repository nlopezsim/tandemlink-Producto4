import express from 'express';
import dotenv from 'dotenv';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import fs from 'node:fs';
import { Server as SocketServer } from 'socket.io';
import bcrypt from 'bcrypt';
import { createHandler } from 'graphql-http/lib/use/express';

import { conectarDB } from './config/db.js';
import { Usuario } from './models/Usuario.js';
import { Intercambio } from './models/Intercambio.js';
import { Seleccionado } from './models/Seleccionado.js';
import { schema } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

const sessionMiddleware = session({
    name: 'tandemlink.sid',
    secret: process.env.SESSION_SECRET || 'cambia-este-secreto-en-produccion',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.HTTPS_ENABLED === 'true',
        maxAge: 8 * 60 * 60 * 1000
    }
});
app.use(sessionMiddleware);

const requireAuth = (req, res, next) => {
    if (!req.session.usuario) return res.status(401).json({ error: 'Debes iniciar sesión' });
    next();
};

const requireAdmin = (req, res, next) => {
    if (req.session.usuario?.rol !== 'admin') return res.status(403).json({ error: 'Se requiere rol administrador' });
    next();
};

function publicarCambio(io, evento, datos, usuarioId = null, todos = false) {
    if (!io) return;
    if (todos) {
        io.to('usuarios').emit(evento, datos);
        return;
    }
    if (usuarioId) io.to(`usuario:${usuarioId}`).emit(evento, datos);
}

async function inicializarDatos() {
    if (await Usuario.countDocuments() === 0) {
        await Usuario.create([
            { nombre: 'Administrador', email: 'admin@tandemlink.es', password: 'admin123', rol: 'admin' },
            { nombre: 'Ana García', email: 'ana@example.com', password: 'ana123', rol: 'usuario' },
            { nombre: 'Carlos López', email: 'carlos@example.com', password: 'carlos123', rol: 'usuario' },
            { nombre: 'Lucía Martín', email: 'lucia@example.com', password: 'lucia123', rol: 'usuario' }
        ]);
    }

    if (await Intercambio.countDocuments() === 0) {
        const usuarios = await Usuario.find({ email: { $in: ['ana@example.com', 'carlos@example.com', 'lucia@example.com'] } }).lean();
        const porEmail = Object.fromEntries(usuarios.map(u => [u.email, u._id]));
        await Intercambio.create([
            { tipo: 'oferta', usuarioId: porEmail['ana@example.com'], idiomaOfrecido: 'Español', idiomaBuscado: 'Inglés', modalidad: 'Presencial', descripcion: 'Quiero practicar inglés y ayudar a otras personas con el español.' },
            { tipo: 'petición', usuarioId: porEmail['carlos@example.com'], idiomaOfrecido: 'Inglés', idiomaBuscado: 'Francés', modalidad: 'Online', descripcion: 'Busco practicar francés con otra persona.' },
            { tipo: 'oferta', usuarioId: porEmail['lucia@example.com'], idiomaOfrecido: 'Francés', idiomaBuscado: 'Español', modalidad: 'Online', descripcion: 'Puedo ayudar con francés a cambio de practicar español.' }
        ]);
    }
}

app.get('/api/sesion', (req, res) => {
    res.json({ autenticado: Boolean(req.session.usuario), usuario: req.session.usuario || null });
});

app.post('/api/login', async (req, res) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        if (!email || !password) return res.status(400).json({ error: 'Email y contraseña obligatorios' });
        const usuario = await Usuario.findOne({ email }).select('+password');
        if (!usuario || !(await usuario.verificarPassword(password))) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }
        req.session.usuario = { id: usuario._id.toString(), nombre: usuario.nombre, email: usuario.email, rol: usuario.rol };
        res.json({ usuario: req.session.usuario });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.get('/api/usuarios', requireAuth, async (req, res) => {
    try {
        const filtro = req.session.usuario.rol === 'admin'
            ? {}
            : { _id: req.session.usuario.id };
        const usuarios = await Usuario.find(filtro).select('-password').sort({ nombre: 1 }).lean();
        res.json(usuarios);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/usuarios', async (req, res) => {
    try {
        const usuario = await Usuario.create({
            nombre: req.body.nombre,
            email: req.body.email,
            password: req.body.password,
            rol: 'usuario'
        });
        res.status(201).json({ id: usuario._id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol });
    } catch (error) {
        res.status(400).json({ error: error.code === 11000 ? 'Ya existe ese correo electrónico' : error.message });
    }
});

app.put('/api/usuarios/:id', requireAuth, async (req, res) => {
    try {
        const esPropio = req.session.usuario.id === req.params.id;
        if (!esPropio && req.session.usuario.rol !== 'admin') return res.status(403).json({ error: 'Sin permisos' });
        const usuario = await Usuario.findById(req.params.id).select('+password');
        if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
        if (req.body.nombre) usuario.nombre = req.body.nombre;
        if (req.body.email) usuario.email = req.body.email;
        if (req.body.password) usuario.password = req.body.password;
        if (req.session.usuario.rol === 'admin' && req.body.rol) usuario.rol = req.body.rol;
        await usuario.save();
        res.json({ id: usuario._id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.delete('/api/usuarios/:id', requireAuth, async (req, res) => {
    try {
        if (req.session.usuario.id !== req.params.id && req.session.usuario.rol !== 'admin') return res.status(403).json({ error: 'Sin permisos' });
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
        await Promise.all([
            Intercambio.deleteMany({ usuarioId: usuario._id }),
            Seleccionado.deleteMany({ usuarioId: usuario._id }),
            usuario.deleteOne()
        ]);
        res.json({ ok: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/intercambios', requireAuth, async (req, res) => {
    try {
        const lista = await Intercambio.find().populate('usuarioId', 'nombre email').sort({ fechaCreacion: -1 }).lean();
        res.json(lista);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/intercambios', requireAuth, async (req, res) => {
    try {
        const intercambio = await Intercambio.create({ ...req.body, usuarioId: req.session.usuario.id });
        await intercambio.populate('usuarioId', 'nombre email');
        publicarCambio(app.get('io'), 'intercambio:cambiado', { tipo: 'creado', intercambio }, intercambio.usuarioId._id?.toString(), true);
        res.status(201).json(intercambio);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.put('/api/intercambios/:id', requireAuth, async (req, res) => {
    try {
        const intercambio = await Intercambio.findById(req.params.id);
        if (!intercambio) return res.status(404).json({ error: 'Intercambio no encontrado' });
        if (intercambio.usuarioId.toString() !== req.session.usuario.id && req.session.usuario.rol !== 'admin') return res.status(403).json({ error: 'Sin permisos' });
        const datosPermitidos = { ...req.body };
        delete datosPermitidos.usuarioId;
        delete datosPermitidos._id;
        delete datosPermitidos.id;
        Object.assign(intercambio, datosPermitidos);
        await intercambio.save();
        await intercambio.populate('usuarioId', 'nombre email');
        publicarCambio(app.get('io'), 'intercambio:cambiado', { tipo: 'actualizado', intercambio }, intercambio.usuarioId._id?.toString(), true);
        res.json(intercambio);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.delete('/api/intercambios/:id', requireAuth, async (req, res) => {
    try {
        const intercambio = await Intercambio.findById(req.params.id);
        if (!intercambio) return res.status(404).json({ error: 'Intercambio no encontrado' });
        if (intercambio.usuarioId.toString() !== req.session.usuario.id && req.session.usuario.rol !== 'admin') return res.status(403).json({ error: 'Sin permisos' });
        await Seleccionado.deleteMany({ intercambioId: intercambio._id });
        const propietarioId = intercambio.usuarioId.toString();
        await intercambio.deleteOne();
        publicarCambio(app.get('io'), 'intercambio:cambiado', { tipo: 'eliminado', id: req.params.id }, propietarioId, true);
        res.json({ ok: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/seleccionados', requireAuth, async (req, res) => {
    const registros = await Seleccionado.find({ usuarioId: req.session.usuario.id }).populate({
        path: 'intercambioId',
        populate: { path: 'usuarioId', select: 'nombre email' }
    }).lean();
    res.json(registros.map(r => r.intercambioId).filter(Boolean));
});

app.post('/api/seleccionados/:id', requireAuth, async (req, res) => {
    try {
        await Seleccionado.updateOne(
            { usuarioId: req.session.usuario.id, intercambioId: req.params.id },
            { $setOnInsert: { usuarioId: req.session.usuario.id, intercambioId: req.params.id } },
            { upsert: true }
        );
        publicarCambio(app.get('io'), 'seleccion:cambiada', { tipo: 'agregado', id: req.params.id }, req.session.usuario.id);
        res.status(201).json({ ok: true });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.delete('/api/seleccionados/:id', requireAuth, async (req, res) => {
    await Seleccionado.deleteOne({ usuarioId: req.session.usuario.id, intercambioId: req.params.id });
    publicarCambio(app.get('io'), 'seleccion:cambiada', { tipo: 'eliminado', id: req.params.id }, req.session.usuario.id);
    res.json({ ok: true });
});

app.all('/graphql', createHandler({
    schema,
    rootValue: resolvers,
    context(req) {
        return { usuario: req.session?.usuario || null, io: app.get('io') };
    }
}));

async function iniciar() {
    await conectarDB();
    await inicializarDatos();

    let server;
    if (process.env.HTTPS_ENABLED === 'true' && process.env.HTTPS_KEY && process.env.HTTPS_CERT) {
        server = createHttpsServer({
            key: fs.readFileSync(process.env.HTTPS_KEY),
            cert: fs.readFileSync(process.env.HTTPS_CERT)
        }, app);
    } else {
        server = createHttpServer(app);
    }

    const io = new SocketServer(server, { cors: { origin: true, credentials: true } });
    io.use((socket, next) => {
        sessionMiddleware(socket.request, {}, error => {
            if (error) return next(error);
            const usuario = socket.request.session?.usuario;
            if (!usuario) return next(new Error('Debes iniciar sesión'));
            socket.data.usuario = usuario;
            if (usuario.rol === 'admin') socket.join('rol:admin');
            socket.join('usuarios');
            socket.join(`usuario:${usuario.id}`);
            next();
        });
    });
    io.on('connection', socket => {
        socket.emit('bienvenida', { mensaje: 'Conectado a tiempo real', usuario: socket.request.session?.usuario || null });
    });
    app.set('io', io);

    server.listen(PORT, () => {
        console.log(`TandemLink disponible en ${process.env.HTTPS_ENABLED === 'true' ? 'https' : 'http'}://localhost:${PORT}`);
    });
}

iniciar().catch(error => {
    console.error('No se pudo iniciar la aplicación:', error);
    process.exit(1);
});
