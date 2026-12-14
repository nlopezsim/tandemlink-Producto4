
import mongoose from 'mongoose';

/**
 * Esquema de los intercambios guardados como favoritos.
 *
 * Cada favorito pertenece a un usuario y referencia un intercambio
 * publicado por otro usuario o por el propio usuario.
 */
const seleccionadoSchema = new mongoose.Schema({
    id: {
        type: Number,
        required: true,
        min: 1
    },
    usuarioId: {
        type: Number,
        required: true,
        min: 1
    },
    usuarioFavoritoId: {
        type: Number,
        required: true,
        min: 1
    },
    tipo: {
        type: String,
        required: true,
        enum: ['oferta', 'petición']
    },
    idiomaOfrecido: {
        type: String,
        required: true,
        trim: true
    },
    idiomaBuscado: {
        type: String,
        required: true,
        trim: true
    },
    modalidad: {
        type: String,
        required: true,
        enum: ['Presencial', 'Online', 'Ambas']
    },
    descripcion: {
        type: String,
        required: true,
        trim: true
    },
    fechaCreacion: {
        type: String,
        required: true
    }
}, {
    collection: 'seleccionados',
    versionKey: false
});

/**
 * Evita que un usuario guarde dos veces el mismo intercambio,
 * pero permite que distintos usuarios lo guarden.
 */
seleccionadoSchema.index(
    { id: 1, usuarioFavoritoId: 1 },
    { unique: true }
);

/**
 * Modelo Mongoose de los favoritos.
 */
const seleccionado = mongoose.model('seleccionado', seleccionadoSchema);

export default seleccionado;
