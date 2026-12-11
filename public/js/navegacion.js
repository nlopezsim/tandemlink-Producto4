import {
    obtenerUsuarioSesion,
    cerrarSesion
} from "./almacenaje.js";

// Mostrar el nombre del usuario activo en la barra de navegación
export function mostrarUsuarioActivo() {
    const usuario = obtenerUsuarioSesion();
    const elemento = document.getElementById("usuarioActivo");
    const botonCerrarSesion = document.getElementById("cerrarSesion");

    if (elemento) {
        elemento.textContent = usuario ? usuario.nombre : "-no login-";
    }

    if (botonCerrarSesion) {
        botonCerrarSesion.hidden = !usuario;
    }
}

// Cerrar la sesión del usuario y limpiar el token JWT
export function gestionarCierreSesion() {
    const boton = document.getElementById("cerrarSesion");

    if (boton) {
        boton.addEventListener("click", function () {
            cerrarSesion();
            window.location.href = "index.html";
        });
    }
}

document.addEventListener("DOMContentLoaded", function () {
    mostrarUsuarioActivo();
    gestionarCierreSesion();
});