/**
 * @fileoverview Crea la cuenta inicial de administrador de TandemLink.
 *
 * Si la cuenta ya existe, no modifica sus credenciales.
 * Los datos de acceso se obtienen del archivo .env.
 *
 * @module crearAdmin
 */

import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { conectarDB } from '../config/db.js';
import Usuario from '../models/usuario.js';

dotenv.config();

/**
 * Crea la cuenta de administrador si todavía no existe.
 *
 * También asigna el rol "usuario" a los registros antiguos
 * que todavía no tengan un rol definido.
 */
async function crearAdministrador() {
    try {
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD;

        // Comprobar que existen las credenciales de configuración.
        if (!email || !password) {
            throw new Error(
                'Debes configurar ADMIN_EMAIL y ADMIN_PASSWORD en el archivo .env.'
            );
        }

        if (password.length < 8) {
            throw new Error(
                'La contraseña del administrador debe tener al menos 8 caracteres.'
            );
        }

        await conectarDB();

        // Asignar el rol de usuario a los registros antiguos.
        await Usuario.updateMany(
            { rol: { $exists: false } },
            { $set: { rol: 'usuario' } }
        );

        // Comprobar si la cuenta de administrador ya existe.
        const administradorExistente = await Usuario.findOne({ email });

        if (administradorExistente) {
            console.log('La cuenta indicada ya existe.');
            console.log(`Correo: ${administradorExistente.email}`);
            console.log(`Rol actual: ${administradorExistente.rol}`);
            return;
        }

        // Calcular el siguiente identificador disponible.
        const ultimoUsuario = await Usuario.findOne().sort({ id: -1 });
        const nuevoId = ultimoUsuario ? ultimoUsuario.id + 1 : 1;

        // Cifrar la contraseña antes de guardarla.
        const passwordCifrada = await bcrypt.hash(password, 12);

        // Crear la cuenta de administrador.
        const administrador = await Usuario.create({
            id: nuevoId,
            nombre: 'Administrador',
            email,
            password: passwordCifrada,
            rol: 'admin'
        });

        console.log('Cuenta de administrador creada correctamente.');
        console.log(`ID: ${administrador.id}`);
        console.log(`Correo: ${administrador.email}`);
        console.log(`Rol: ${administrador.rol}`);

    } catch (error) {
        console.error('Error al crear el administrador:', error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

crearAdministrador();