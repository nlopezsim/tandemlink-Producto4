/**
 * @fileoverview Modelo de Mongoose para la colección `intercambios` de TandemLink.
 * Mantiene compatibilidad total con `id` numérico, `usuarioId`, `fechaCreacion` y
 * modalidades (`Presencial`, `Online`, `Ambas`), añadiendo índices compuestos y agregaciones.
 * @module models/Intercambio
 */

import mongoose from 'mongoose';
import { auditoriaPlugin } from './auditoriaPlugin.js';

const intercambioSchema = new mongoose.Schema(
  {
    id: {
      type: Number,
      required: [true, 'El identificador numérico es obligatorio'],
      unique: true,
      min: [1, 'El ID debe ser un entero positivo']
    },
    tipo: {
      type: String,
      required: [true, 'El tipo de intercambio es obligatorio'],
      enum: {
        values: ['oferta', 'petición'],
        message: 'El tipo debe ser oferta o petición'
      },
      trim: true
    },
    usuarioId: {
      type: Number,
      required: [true, 'El usuario asociado es obligatorio'],
      min: [1, 'El usuarioId debe ser válido']
    },
    idiomaOfrecido: {
      type: String,
      required: [true, 'El idioma ofrecido es obligatorio'],
      trim: true
    },
    idiomaBuscado: {
      type: String,
      required: [true, 'El idioma buscado es obligatorio'],
      trim: true
    },
    modalidad: {
      type: String,
      required: [true, 'La modalidad es obligatoria'],
      enum: {
        values: ['Presencial', 'Online', 'Ambas'],
        message: 'La modalidad debe ser Presencial, Online o Ambas'
      },
      trim: true
    },
    descripcion: {
      type: String,
      required: [true, 'La descripción es obligatoria'],
      trim: true
    },
    fechaCreacion: {
      type: String,
      default: () => new Date().toISOString().split('T')[0]
    }
  },
  {
    collection: 'intercambios',
    versionKey: false
  }
);

// Índices compuestos para búsquedas por idioma y usuario
intercambioSchema.index({ idiomaOfrecido: 1, idiomaBuscado: 1 });
intercambioSchema.index({ usuarioId: 1, id: -1 });

// Pipeline de agregación para métricas por idioma ofrecido
intercambioSchema.statics.obtenerEstadisticasPorIdioma = async function () {
  return this.aggregate([
    {
      $group: {
        _id: '$idiomaOfrecido',
        totalPublicaciones: { $sum: 1 },
        totalOnline: { $sum: { $cond: [{ $eq: ['$modalidad', 'Online'] }, 1, 0] } },
        totalPresencial: { $sum: { $cond: [{ $eq: ['$modalidad', 'Presencial'] }, 1, 0] } },
        totalAmbas: { $sum: { $cond: [{ $eq: ['$modalidad', 'Ambas'] }, 1, 0] } }
      }
    },
    { $sort: { totalPublicaciones: -1, _id: 1 } }
  ]);
};

intercambioSchema.plugin(auditoriaPlugin, { entidad: 'Intercambio' });

export const Intercambio = mongoose.model('Intercambio', intercambioSchema);