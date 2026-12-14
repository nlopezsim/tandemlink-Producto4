/**
 * @fileoverview Modelos de Mongoose para los intercambios y los favoritos.
 * Ambos comparten la estructura, pero usan colecciones distintas.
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
export const Seleccionado = mongoose.model(
    "Seleccionado",
    intercambioSchema,
    "seleccionados",
);
