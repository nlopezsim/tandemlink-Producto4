import { Seleccionado } from '../models/Seleccionado.js';
import { Intercambio } from '../models/Intercambio.js';

export async function consultarSeleccionados(usuarioId) {
    const filtro = usuarioId ? { usuarioId } : {};
    const registros = await Seleccionado.find(filtro).populate({
        path: 'intercambioId',
        populate: { path: 'usuarioId', select: 'nombre email' }
    }).lean();
    return registros.map(r => r.intercambioId).filter(Boolean).map(i => ({
        ...i,
        id: i._id?.toString(),
        usuarioId: i.usuarioId?._id?.toString() || i.usuarioId?.toString()
    }));
}
export async function guardarSeleccionado(id, usuarioId) {
    const intercambio = await Intercambio.findById(id);
    if (!intercambio) throw new Error('El intercambio no existe');
    if (usuarioId) {
        await Seleccionado.updateOne(
            { usuarioId, intercambioId: intercambio._id },
            { $setOnInsert: { usuarioId, intercambioId: intercambio._id } },
            { upsert: true }
        );
    }
    const valor = typeof intercambio.toObject === 'function' ? intercambio.toObject() : { ...intercambio };
    return { ...valor, id: valor._id.toString(), usuarioId: valor.usuarioId.toString() };
}
export async function eliminarSeleccionado(id, usuarioId) {
    const intercambio = await Intercambio.findById(id);
    if (!intercambio) throw new Error('El intercambio no existe');
    await Seleccionado.deleteOne({
        intercambioId: intercambio._id,
        usuarioId
    });
    const valor = intercambio.toObject();
    return { ...valor, id: valor._id.toString(), usuarioId: valor.usuarioId.toString() };
}
