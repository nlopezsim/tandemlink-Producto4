import mongoose from 'mongoose';

const intercambioSchema = new mongoose.Schema({
    tipo: { type: String, required: true, enum: ['oferta', 'peticion', 'petición'], index: true },
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, index: true },
    idiomaOfrecido: { type: String, required: true, trim: true, maxlength: 60 },
    idiomaBuscado: { type: String, required: true, trim: true, maxlength: 60 },
    modalidad: { type: String, required: true, enum: ['Online', 'Presencial', 'Ambas'] },
    descripcion: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    fechaCreacion: { type: Date, default: Date.now }
}, { timestamps: true });

intercambioSchema.index({ tipo: 1, fechaCreacion: -1 });

export const Intercambio = mongoose.models.Intercambio || mongoose.model('Intercambio', intercambioSchema);
