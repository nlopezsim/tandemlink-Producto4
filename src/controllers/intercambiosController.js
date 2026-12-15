import { Intercambio } from '../models/Intercambio.js';
import { Seleccionado } from '../models/Seleccionado.js';

function dato(intercambio) {
    if (!intercambio) return null;
    const valor = typeof intercambio.toObject === 'function' ? intercambio.toObject() : { ...intercambio };
    valor.id = valor._id?.toString();
    valor.usuarioId = valor.usuarioId?._id?.toString() || valor.usuarioId?.toString();
    if (valor.fechaCreacion instanceof Date) valor.fechaCreacion = valor.fechaCreacion.toISOString().split('T')[0];
    return valor;
}

export async function consultarIntercambios() {
    return (await Intercambio.find().sort({ fechaCreacion: -1 }).lean()).map(dato);
}
export async function buscarIntercambio(id) {
    return dato(await Intercambio.findById(id).lean());
}
export async function crearIntercambio(datos) {
    const tipo = datos.tipo === 'petición' ? 'petición' : datos.tipo;
    return dato(await Intercambio.create({ ...datos, tipo }));
}
export async function editarIntercambio(id, datos) {
    const intercambio = await Intercambio.findById(id);
    if (!intercambio) throw new Error('Intercambio no encontrado');
    Object.assign(intercambio, datos);
    await intercambio.save();
    return dato(intercambio);
}
export async function eliminarIntercambio(id) {
    const intercambio = await Intercambio.findById(id);
    if (!intercambio) throw new Error('Intercambio no encontrado');
    await Seleccionado.deleteMany({ intercambioId: intercambio._id });
    await intercambio.deleteOne();
    return dato(intercambio);
}
