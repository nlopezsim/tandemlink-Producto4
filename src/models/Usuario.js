import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const usuarioSchema = new mongoose.Schema({
    nombre: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true,
        match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    password: { type: String, required: true, select: false },
    rol: { type: String, enum: ['usuario', 'admin'], default: 'usuario', index: true }
}, { timestamps: true });

usuarioSchema.pre('save', async function () {
    if (this.isModified('password')) {
        this.password = await bcrypt.hash(this.password, 12);
    }
});

usuarioSchema.methods.verificarPassword = function (password) {
    return bcrypt.compare(password, this.password);
};

usuarioSchema.index({ nombre: 'text', email: 1 });

export const Usuario = mongoose.models.Usuario || mongoose.model('Usuario', usuarioSchema);
