
import mongoose from 'mongoose';

/**
 * Esquema de los usuarios de TandemLink.
 *
 * Conserva el identificador numérico utilizado en el Producto 2
 * y el Producto 3. La contraseña se almacena cifrada mediante bcrypt.
 */
const usuarioSchema = new mongoose.Schema({
    id: {
        type: Number,
        required: true,
        unique: true,
        min: 1
    },
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    rol: {
        type: String,
        enum: ['usuario', 'admin'],
        default: 'usuario',
        required: true
    }
}, {
    collection: 'usuarios',
    versionKey: false
});

/**
 * Modelo Mongoose de usuario.
 */
const usuario = mongoose.model('usuario', usuarioSchema);

export default usuario;
