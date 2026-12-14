// Suscripción a eventos en tiempo real (Socket.IO).
// El socket usa la misma cookie de sesión que el resto de la web; si no hay
// sesión válida el servidor rechaza la conexión.
// "io" lo define /socket.io/socket.io.js, que sirve el propio servidor.

export const EVENTOS = [
    "intercambio:creado",
    "intercambio:actualizado",
    "intercambio:eliminado",
    "seleccionado:guardado",
    "seleccionado:eliminado"
];

// Llama a alRecibir(evento, datos) cada vez que el servidor publica algo.
// Los eventos seguidos se agrupan para no repintar varias veces seguidas.
export function suscribirse(alRecibir) {
    if (typeof io === "undefined") return null;

    const socket = io();
    const pendientes = [];
    let temporizador = null;

    EVENTOS.forEach(evento => {
        socket.on(evento, datos => {
            pendientes.push([evento, datos]);
            clearTimeout(temporizador);
            temporizador = setTimeout(() => {
                alRecibir(pendientes.splice(0));
            }, 100);
        });
    });

    // Si el servidor cierra el socket (cambio de rol), se reconecta con los permisos nuevos.
    // Si ya no hay sesión, la conexión se rechaza y no se reintenta.
    socket.on("disconnect", motivo => {
        if (motivo === "io server disconnect") socket.connect();
    });

    socket.on("connect_error", error => {
        if (error.message === "UNAUTHENTICATED") socket.disconnect();
    });

    return socket;
}
