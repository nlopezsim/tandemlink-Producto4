/**
 * @fileoverview Preparación de la base de datos al arrancar: migra datos
 * anteriores al sistema de roles y garantiza que exista un administrador.
 */
import { Usuario } from "../models/Usuario.js";
import { Seleccionado } from "../models/Intercambio.js";
import { ROLES } from "../auth/permisos.js";
import { buscarUsuarioPorEmail, crearUsuario } from "../controllers/usuariosController.js";

export async function prepararBaseDatos() {
    // Usuarios anteriores a los roles: pasan a "usuario".
    await Usuario.updateMany({ rol: { $exists: false } }, { $set: { rol: ROLES.USUARIO } });

    // Los favoritos ahora son por usuario: reemplaza el antiguo índice único por "id".
    await Seleccionado.syncIndexes();

    if (await Usuario.exists({ rol: ROLES.ADMIN })) return;

    const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NOMBRE } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        console.warn("No hay ningún administrador. Define ADMIN_EMAIL y ADMIN_PASSWORD en .env y reinicia.");
        return;
    }

    const existente = await buscarUsuarioPorEmail(ADMIN_EMAIL);
    if (existente) {
        await Usuario.updateOne({ id: existente.id }, { $set: { rol: ROLES.ADMIN } });
        console.log(`Usuario ${existente.email} promocionado a administrador.`);
    } else {
        await crearUsuario({
            nombre: ADMIN_NOMBRE || "Administrador",
            email: ADMIN_EMAIL,
            password: ADMIN_PASSWORD,
            rol: ROLES.ADMIN,
        });
        console.log(`Administrador ${ADMIN_EMAIL} creado.`);
    }
}
