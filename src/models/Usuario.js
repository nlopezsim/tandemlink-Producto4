/**
 * @fileoverview Modelo de Mongoose para los usuarios de TandemLink.
 */

import mongoose from "mongoose";
import { ROLES, ROLES_VALIDOS } from "../auth/permisos.js";

const usuarioSchema = new mongoose.Schema(
    {
        id: { type: Number, required: true, unique: true },
        nombre: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        password: { type: String, required: true },
        rol: { type: String, enum: ROLES_VALIDOS, default: ROLES.USUARIO },
    },
    { versionKey: false },
);

// El tercer argumento es el nombre de la colección existente.
export const Usuario = mongoose.model("Usuario", usuarioSchema, "usuarios");
