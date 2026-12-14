/**
 * @fileoverview Modelo de Mongoose para los usuarios de TandemLink.
 */

import mongoose from "mongoose";

const usuarioSchema = new mongoose.Schema(
    {
        id: { type: Number, required: true, unique: true },
        nombre: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        password: { type: String, required: true },
    },
    { versionKey: false },
);

// El tercer argumento es el nombre de la colección existente.
export const Usuario = mongoose.model("Usuario", usuarioSchema, "usuarios");
