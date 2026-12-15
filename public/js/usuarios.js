import {
    obtenerUsuarioActivo,
    consultarUsuarios,
    crearUsuario,
    editarUsuario,
    eliminarUsuario
} from "./almacenaje.js";

const formulario = document.getElementById("formularioUsuario");
const tablaUsuarios = document.getElementById("tablaUsuarios");
const mensaje = document.getElementById("mensajeUsuario");
const tituloFormulario = document.getElementById("tituloFormularioUsuario");
const botonGuardar = document.getElementById("botonGuardarUsuario");
const botonCancelar = document.getElementById("cancelarEdicion");
let usuarioEnEdicion = null;
let usuarioSesion = null;

function cancelarEdicion() {
    usuarioEnEdicion = null;
    formulario?.reset();
    if (tituloFormulario) tituloFormulario.textContent = "Registrar nuevo usuario";
    if (botonGuardar) botonGuardar.textContent = "Registrar usuario";
    if (botonCancelar) botonCancelar.hidden = true;
}

async function mostrarUsuarios() {
    if (!tablaUsuarios) return;
    try {
        const usuarios = await consultarUsuarios();
        tablaUsuarios.innerHTML = "";
        usuarios.forEach(usuario => {
            const fila = document.createElement("tr");
            ["nombre", "email"].forEach(campo => {
                const celda = document.createElement("td");
                celda.textContent = usuario[campo];
                fila.appendChild(celda);
            });
            const password = document.createElement("td");
            password.textContent = "••••••••";
            const acciones = document.createElement("td");
            const puedeGestionar = usuarioSesion && (
                usuarioSesion.rol === "admin" || usuarioSesion.id === usuario.id
            );
            if (puedeGestionar) {
                const editar = document.createElement("button");
                editar.className = "btn btn-warning btn-sm me-2";
                editar.textContent = "Editar";
                editar.onclick = () => {
                    usuarioEnEdicion = usuario.id;
                    document.getElementById("nombre").value = usuario.nombre;
                    document.getElementById("email").value = usuario.email;
                    document.getElementById("password").value = "";
                    tituloFormulario.textContent = "Editar usuario";
                    botonGuardar.textContent = "Guardar cambios";
                    botonCancelar.hidden = false;
                };
                const borrar = document.createElement("button");
                borrar.className = "btn btn-danger btn-sm";
                borrar.textContent = "Eliminar";
                borrar.onclick = async () => {
                    if (!confirm("¿Quieres eliminar este usuario?")) return;
                    await eliminarUsuario(usuario.id);
                    if (usuarioSesion?.id === usuario.id) window.location.href = "login.html";
                    else await mostrarUsuarios();
                };
                acciones.append(editar, borrar);
            } else {
                acciones.textContent = "Sin permisos";
            }
            fila.append(password, acciones);
            tablaUsuarios.appendChild(fila);
        });
    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.className = "text-danger mt-3";
    }
}

formulario?.addEventListener("submit", async evento => {
    evento.preventEventDefault?.();
    evento.preventDefault();
    const datos = {
        id: usuarioEnEdicion,
        nombre: document.getElementById("nombre").value.trim(),
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
    };
    try {
        if (usuarioEnEdicion) await editarUsuario(datos);
        else await crearUsuario(datos);
        mensaje.textContent = usuarioEnEdicion ? "Usuario actualizado." : "Usuario registrado.";
        mensaje.className = "text-success mt-3";
        cancelarEdicion();
        await mostrarUsuarios();
    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.className = "text-danger mt-3";
    }
});

botonCancelar?.addEventListener("click", cancelarEdicion);

async function iniciar() {
    usuarioSesion = await obtenerUsuarioActivo();
    await mostrarUsuarios();
}

iniciar();
