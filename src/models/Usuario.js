/**
 * @fileoverview Modelo de Mongoose para la colección `usuarios` de TandemLink.
 * Respeta el esquema de identificadores numéricos secuenciales (`id`), validaciones de correo,
 * cifrado seguro con `bcrypt` mediante hooks `pre('save')` e índices únicos.
 * @module models/Usuario
 */

import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { auditoriaPlugin } from './auditoriaPlugin.js';

const SALT_ROUNDS = 12;

const usuarioSchema = new mongoose.Schema(
  {
    id: {
      type: Number,
      required: [true, 'El identificador numérico es obligatorio'],
      unique: true,
      min: [1, 'El ID debe ser un entero positivo']
    },
    nombre: {
      type: String,
      required: [true, 'El nombre del usuario es obligatorio'],
      trim: true,
      minlength: [2, 'El nombre debe tener al menos 2 caracteres'],
      maxlength: [80, 'El nombre no puede superar los 80 caracteres']
    },
    email: {
      type: String,
      required: [true, 'El correo electrónico es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'El formato del correo electrónico no es válido']
    },
    password: {
      type: String,
      required: [true, 'La contraseña es obligatoria'],
      minlength: [4, 'La contraseña debe tener al menos 4 caracteres']
    },
    rol: {
      type: String,
      enum: ['usuario', 'admin'],
      default: 'usuario'
    }

    
  },
  {
    collection: 'usuarios',
    versionKey: false
  }
);

// Hook PRE-SAVE: cifra con bcrypt solo si la contraseña es nueva o modificada y aún no está hasheada
usuarioSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  // Si ya es un hash bcrypt ($2a$, $2b$, $2y$), no volvemos a cifrarlo
  if (/^\$2[aby]\$\d{2}\$/.test(this.password)) {
    return;
  }

  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
 
});

// Método de instancia para comprobar contraseña en login
usuarioSchema.methods.verificarPassword = async function (passwordPlana) {
  if (!this.password || !passwordPlana) return false;
  if (/^\$2[aby]\$\d{2}\$/.test(this.password)) {
    return bcrypt.compare(passwordPlana, this.password);
  }
  return this.password === passwordPlana;
};

usuarioSchema.plugin(auditoriaPlugin, { entidad: 'Usuario' });

export const Usuario = mongoose.model('Usuario', usuarioSchema);