/**
 * @fileoverview Modelos de Mongoose para los intercambios y los favoritos
 * (cada favorito pertenece a un usuario).
 */

import mongoose from "mongoose";

const intercambioSchema = new mongoose.Schema(
    {
        id: { type: Number, required: true, unique: true },
        tipo: { type: String, required: true, enum: ["oferta", "petición"] },
        usuarioId: { type: Number, required: true },
        idiomaOfrecido: { type: String, required: true },
        idiomaBuscado: { type: String, required: true },
        modalidad: {
            type: String,
            required: true,
            enum: ["Presencial", "Online", "Ambas"],
        },
        descripcion: { type: String, required: true },
        fechaCreacion: { type: String, required: true },
    },
    { versionKey: false },
);

export const Intercambio = mongoose.model(
    "Intercambio",
    intercambioSchema,
    "intercambios",
);

// Los favoritos son por usuario: copia del intercambio + quién lo seleccionó.
const seleccionadoSchema = new mongoose.Schema(
    {
        id: { type: Number, required: true },
        tipo: { type: String, required: true, enum: ["oferta", "petición"] },
        usuarioId: { type: Number, required: true },
        idiomaOfrecido: { type: String, required: true },
        idiomaBuscado: { type: String, required: true },
        modalidad: { type: String, required: true, enum: ["Presencial", "Online", "Ambas"] },
        descripcion: { type: String, required: true },
        fechaCreacion: { type: String, required: true },
        seleccionadoPor: { type: Number, required: true, index: true },
    },
    { versionKey: false },
);
seleccionadoSchema.index({ seleccionadoPor: 1, id: 1 }, { unique: true });

export const Seleccionado = mongoose.model(
    "Seleccionado",
    seleccionadoSchema,
    "seleccionados",
);
