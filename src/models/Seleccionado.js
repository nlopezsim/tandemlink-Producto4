/**
 * @fileoverview Modelo de Mongoose para la colección `seleccionados` (favoritos) de TandemLink.
 * Almacena la copia del intercambio marcado como favorito indexada por su `id` numérico único.
 * @module models/Seleccionado
 */

import mongoose from 'mongoose';
import { auditoriaPlugin } from './auditoriaPlugin.js';

const seleccionadoSchema = new mongoose.Schema(
  {
    id: {
      type: Number,
      required: [true, 'El identificador numérico es obligatorio'],
      unique: true
    },
    tipo: { type: String, required: true, trim: true },
    usuarioId: { type: Number, required: true },
    idiomaOfrecido: { type: String, required: true, trim: true },
    idiomaBuscado: { type: String, required: true, trim: true },
    modalidad: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    fechaCreacion: { type: String, required: true }
  },
  {
    collection: 'seleccionados',
    versionKey: false
  }
);

seleccionadoSchema.plugin(auditoriaPlugin, { entidad: 'Seleccionado' });

export const Seleccionado = mongoose.model('Seleccionado', seleccionadoSchema);