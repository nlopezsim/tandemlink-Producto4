import { Usuario } from '../models/Usuario.js';
import { Intercambio } from '../models/Intercambio.js';
import { Seleccionado } from '../models/Seleccionado.js';

function publico(usuario) {
    if (!usuario) return null;
    const dato = typeof usuario.toObject === 'function' ? usuario.toObject() : { ...usuario };
    delete dato.password;
    dato.id = dato._id?.toString();
    return dato;
}

export async function consultarUsuarios() {
    return (await Usuario.find().select('-password').lean()).map(publico);
}
export async function buscarUsuario(id) {
    return publico(await Usuario.findById(id).select('-password').lean());
}
export async function buscarUsuarioPorEmail(email) {
    return publico(await Usuario.findOne({ email: String(email).trim().toLowerCase() }).select('-password').lean());
}
export async function crearUsuario(datos) {
    const usuario = await Usuario.create({
        nombre: datos.nombre,
        email: datos.email,
        password: datos.password,
        rol: datos.rol === 'admin' ? 'admin' : 'usuario'
    });
    return publico(usuario);
}
export async function editarUsuario(id, datos) {
    const usuario = await Usuario.findById(id);
    if (!usuario) throw new Error('Usuario no encontrado');
    if (datos.nombre) usuario.nombre = datos.nombre;
    if (datos.email) usuario.email = datos.email;
    if (datos.password) usuario.password = datos.password;
    if (datos.rol) usuario.rol = datos.rol;
    await usuario.save();
    return publico(usuario);
}
export async function eliminarUsuario(id) {
    const usuario = await Usuario.findById(id);
    if (!usuario) throw new Error('Usuario no encontrado');
    await Promise.all([
        Intercambio.deleteMany({ usuarioId: usuario._id }),
        Seleccionado.deleteMany({ usuarioId: usuario._id }),
        usuario.deleteOne()
    ]);
    return publico(usuario);
}
