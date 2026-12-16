/**
 * @fileoverview Limitador sencillo (en memoria) de intentos de login fallidos
 * por IP y correo, para dificultar ataques de fuerza bruta.
 */
const MAX_FALLOS = 5;
const VENTANA_MS = 15 * 60 * 1000;
const intentos = new Map();

const clave = (ip, email) => `${ip}|${String(email).trim().toLowerCase()}`;

/** @returns {number} Segundos de espera (0 si puede intentarlo). */
export function segundosBloqueo(ip, email) {
    const ahora = Date.now();
    for (const [k, v] of intentos) {
        if (v.desde + VENTANA_MS < ahora) intentos.delete(k);
    }
    const registro = intentos.get(clave(ip, email));
    if (!registro || registro.fallos < MAX_FALLOS) return 0;
    return Math.ceil((registro.desde + VENTANA_MS - ahora) / 1000);
}

export function registrarFallo(ip, email) {
    const k = clave(ip, email);
    const registro = intentos.get(k) ?? { fallos: 0, desde: Date.now() };
    registro.fallos += 1;
    intentos.set(k, registro);
}

export function limpiarFallos(ip, email) {
    intentos.delete(clave(ip, email));
}
