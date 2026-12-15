import mongoose from 'mongoose';

const seleccionadoSchema = new mongoose.Schema({
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, index: true },
    intercambioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Intercambio', required: true }
}, { timestamps: true });

seleccionadoSchema.index({ usuarioId: 1, intercambioId: 1 }, { unique: true });

export const Seleccionado = mongoose.models.Seleccionado || mongoose.model('Seleccionado', seleccionadoSchema);
