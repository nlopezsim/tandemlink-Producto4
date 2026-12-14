import { obtenerUsuarioActivo, cerrarSesion, esAdmin } from "./almacenaje.js";

// Mostrar el usuario activo, su rol y el botón de cerrar sesión
export async function mostrarUsuarioActivo(forzar = false) {
    const usuario = await obtenerUsuarioActivo(forzar);
    const elemento = document.getElementById("usuarioActivo");
    const botonCerrarSesion = document.getElementById("cerrarSesion");
    const enlaceLogin = document.querySelector('a.nav-link[href="login.html"]');

    if (elemento) {
        elemento.textContent = usuario
            ? `${usuario.nombre}${esAdmin(usuario) ? " (admin)" : ""}`
            : "-no login-";
    }

    if (botonCerrarSesion) botonCerrarSesion.hidden = !usuario;
    if (enlaceLogin) enlaceLogin.closest("li").hidden = Boolean(usuario);
}

export const refrescarNavegacion = () => mostrarUsuarioActivo(true);

// Cerrar la sesión (se destruye en el servidor)
export function gestionarCierreSesion() {
    const boton = document.getElementById("cerrarSesion");

    if (boton) {
        boton.addEventListener("click", async function () {
            await cerrarSesion();
            window.location.href = "login.html";
        });
    }
}

document.addEventListener("DOMContentLoaded", function () {
    mostrarUsuarioActivo();
    gestionarCierreSesion();
});
