import mongoose from 'mongoose';

/**
 * Esquema de los intercambios publicados en TandemLink.
 *
 * Cada intercambio pertenece a un usuario identificado mediante
 * su identificador numérico.
 */
const intercambioSchema = new mongoose.Schema({
    id: {
        type: Number,
        required: true,
        unique: true,
        min: 1
    },
    tipo: {
        type: String,
        required: true,
        enum: ['oferta', 'petición']
    },
    usuarioId: {
        type: Number,
        required: true,
        min: 1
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
    collection: 'intercambios',
    versionKey: false
});

/**
 * Modelo Mongoose de Intercambio.
 */
const intercambio = mongoose.model('intercambio', intercambioSchema);

export default intercambio;
