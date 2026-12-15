
import { loguearUsuario } from "./almacenaje.js";

// Gestionar el formulario de inicio de sesión
const formularioLogin = document.getElementById("formularioLogin");

if (formularioLogin) {
    formularioLogin.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const mensaje = document.getElementById("mensajeLogin");

        try {
            await loguearUsuario(email, password);
            mensaje.textContent = "¡Inicio de sesión correcto!";
            mensaje.className = "text-success mt-3";
            setTimeout(() => window.location.href = "index.html", 500);
        } catch (error) {
            mensaje.textContent = error.message || "Correo electrónico o contraseña incorrectos.";
            mensaje.className = "text-danger mt-3";
        }
    });
}
