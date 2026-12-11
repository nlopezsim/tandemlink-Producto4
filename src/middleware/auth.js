/**
 * @fileoverview Middleware y utilidades de seguridad basados en JSON Web Tokens (JWT).
 * Permite firmar credenciales de sesión tras el inicio de sesión y verificar tokens
 * en peticiones entrantes para autorizar operaciones protegidas en GraphQL.
 * @module middleware/auth
 */

import jwt from 'jsonwebtoken';

/**
 * Clave secreta empleada para firmar y verificar tokens JWT.
 * Se obtiene de las variables de entorno (.env) con un respaldo seguro para desarrollo local.
 * @constant {string}
 */
const JWT_SECRET = process.env.JWT_SECRET || 'tandemlink_secreto_p4_2026';

/**
 * Tiempo de expiración por defecto del token de sesión.
 * @constant {string}
 */
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

/**
 * Genera un token JWT firmado con los datos públicos esenciales del usuario autenticado.
 * Nunca incluye la contraseña ni datos sensibles en el payload.
 *
 * @param {Object} usuario - Documento o entidad del usuario autenticado.
 * @param {string} usuario._id - Identificador único del usuario en MongoDB.
 * @param {string} usuario.email - Correo electrónico del usuario.
 * @param {string} usuario.nombre - Nombre visible del usuario.
 * @param {string} [usuario.rol='usuario'] - Rol asignado dentro de la plataforma.
 * @returns {string} Token JWT firmado listo para enviar al cliente.
 */
export function generarTokenJWT(usuario) {
  const payload = {
    id: usuario._id ? usuario._id.toString() : usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol || 'usuario'
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Extrae y valida el token JWT de la cabecera HTTP `Authorization` (`Bearer <token>`).
 * Si el token es válido, devuelve el payload decodificado; si falta o es inválido, devuelve `null`.
 *
 * @param {import('express').Request} req - Objeto de petición HTTP de Express.
 * @returns {Object|null} Datos del usuario decodificados del token o `null` si no está autenticado.
 */
export function verificarTokenDesdeRequest(req) {
  try {
    const authHeader = req?.headers?.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return null;
    }

    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    // Token expirado o manipulado: devolvemos null sin tumbar el servidor
    return null;
  }
}

/**
 * Guardia de autorización para resolvers privados de GraphQL.
 * Lanza un error controlado si el usuario no ha aportado un token JWT válido.
 *
 * @param {Object} contexto - Contexto inyectado en los resolvers de GraphQL (`{ usuario }`).
 * @throws {Error} Si no existe un usuario autenticado en el contexto de la petición.
 * @returns {Object} Payload del usuario autenticado.
 */
export function requerirAutenticacion(contexto) {
  if (!contexto || !contexto.usuario) {
    throw new Error('Acceso denegado: debes iniciar sesión (token JWT no válido o ausente).');
  }
  return contexto.usuario;
}