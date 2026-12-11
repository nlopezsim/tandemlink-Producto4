/**
 * @fileoverview Plugin reutilizable de Mongoose para auditoría, trazabilidad y limpieza de salida JSON.
 * Permite compartir campos de control temporal, middlewares (hooks) y reglas de serialización
 * entre distintos esquemas de la aplicación sin duplicar código.
 * @module models/auditoriaPlugin
 */

/**
 * Plugin de Mongoose que añade campos de auditoría (`creadoEn`, `actualizadoEn`),
 * hooks `pre('save')` / `post('save')` y configuración estándar de transformación JSON.
 *
 * @param {import('mongoose').Schema} schema - Esquema de Mongoose al que se aplica el plugin.
 * @param {Object} [opciones={}] - Opciones de configuración del plugin.
 * @param {string} [opciones.entidad='Documento'] - Nombre descriptivo de la entidad para trazas en consola.
 * @returns {void}
 */
export function auditoriaPlugin(schema, opciones = {}) {
  const nombreEntidad = opciones.entidad || 'Documento';

  // 1. Inyección de campos de trazabilidad temporal en el esquema
  schema.add({
    creadoEn: {
      type: Date,
      default: Date.now,
      immutable: true // Impide modificar la fecha original de creación
    },
    actualizadoEn: {
      type: Date,
      default: Date.now
    }
  });

  // 2. Hook PRE-SAVE: actualiza automáticamente la marca de tiempo antes de guardar
  schema.pre('save', function () {
    this.actualizadoEn = new Date();
  });

  // 3. Hook POST-SAVE: registro de auditoría tras persistir correctamente en MongoDB
  schema.post('save', function (doc) {
    console.log(`📝 [Auditoría Mongoose] ${nombreEntidad} guardado con ID: ${doc._id}`);
  });

  // 4. Transformación estándar al convertir documentos a JSON (elimina __v interno)
  schema.set('toJSON', {
    virtuals: true,
    transform: (_doc, ret) => {
      delete ret.__v;
      return ret;
    }
  });
}