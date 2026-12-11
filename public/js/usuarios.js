import {
    obtenerUsuarioSesion,
    consultarUsuarios,
    crearUsuario,
    editarUsuario,
    eliminarUsuario
} from "./almacenaje.js";
import { mostrarUsuarioActivo } from "./navegacion.js";

const formulario = document.getElementById("formularioUsuario");
const tablaUsuarios = document.getElementById("tablaUsuarios");
const mensaje = document.getElementById("mensajeUsuario");

const tituloFormulario = document.getElementById("tituloFormularioUsuario");
const botonGuardar = document.getElementById("botonGuardarUsuario");
const botonCancelar = document.getElementById("cancelarEdicion");

let usuarioEnEdicion = null;

function esPropietario(usuario) {
    const usuarioActivo = obtenerUsuarioSesion();
    if (!usuarioActivo) return false;
    return usuarioActivo.rol === "admin" || Number(usuarioActivo.id) === Number(usuario.id);
}

async function mostrarUsuarios() {
    if (!tablaUsuarios) return;

    const usuarios = await consultarUsuarios();
    tablaUsuarios.innerHTML = "";

    usuarios.forEach(usuario => {
        const fila = document.createElement("tr");

        const celdaNombre = document.createElement("td");
        celdaNombre.textContent = usuario.nombre;

        const celdaEmail = document.createElement("td");
        celdaEmail.textContent = usuario.email;

        const celdaPassword = document.createElement("td");
        celdaPassword.textContent = "••••••••";

        const celdaAcciones = document.createElement("td");

        if (esPropietario(usuario)) {
            const grupoBotones = document.createElement("div");
            grupoBotones.className = "d-flex gap-2";

            const botonEditar = document.createElement("button");
            botonEditar.textContent = "Editar";
            botonEditar.className = "btn btn-warning btn-sm btn-editar";

            botonEditar.addEventListener("click", function () {
                usuarioEnEdicion = Number(usuario.id);

                document.getElementById("nombre").value = usuario.nombre;
                document.getElementById("email").value = usuario.email;
                document.getElementById("password").value = "";

                tituloFormulario.textContent = "Editar usuario";
                botonGuardar.textContent = "Guardar cambios";
                botonCancelar.hidden = false;

                mensaje.textContent = "Modifica los datos de tu perfil.";
                mensaje.className = "text-dark mt-3";

                formulario.scrollIntoView({ behavior: "smooth" });
            });

            const botonEliminar = document.createElement("button");
            botonEliminar.textContent = "Eliminar";
            botonEliminar.className = "btn btn-danger btn-sm btn-eliminar";

            botonEliminar.addEventListener("click", async function () {
                const confirmar = confirm(`¿Quieres eliminar el perfil de ${usuario.nombre}?`);

                if (confirmar) {
                    try {
                        await eliminarUsuario(usuario.id);
                        if (usuarioEnEdicion === Number(usuario.id)) {
                            cancelarEdicion();
                        }
                        mostrarUsuarioActivo();
                        await mostrarUsuarios();
                    } catch (error) {
                        mensaje.textContent = error.message;
                        mensaje.className = "text-danger mt-3";
                    }
                }
            });

            grupoBotones.appendChild(botonEditar);
            grupoBotones.appendChild(botonEliminar);
            celdaAcciones.appendChild(grupoBotones);
        } else {
            celdaAcciones.textContent = "Sin permisos";
        }

        fila.appendChild(celdaNombre);
        fila.appendChild(celdaEmail);
        fila.appendChild(celdaPassword);
        fila.appendChild(celdaAcciones);

        tablaUsuarios.appendChild(fila);
    });
}

function cancelarEdicion() {
    usuarioEnEdicion = null;
    formulario.reset();

    tituloFormulario.textContent = "Registrar nuevo usuario";
    botonGuardar.textContent = "Registrar usuario";
    botonCancelar.hidden = true;

    mensaje.textContent = "";
}

if (formulario) {
    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const nombre = document.getElementById("nombre").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        let resultado;

        if (usuarioEnEdicion !== null) {
            const usuarioActualizado = {
                id: usuarioEnEdicion,
                nombre,
                email
            };

            if (password !== "") {
                usuarioActualizado.password = password;
            }

            resultado = await editarUsuario(usuarioActualizado);
        } else {
            resultado = await crearUsuario({
                nombre,
                email,
                password
            });
        }

        if (resultado.ok) {
            mensaje.textContent = usuarioEnEdicion !== null
                ? "Usuario actualizado correctamente."
                : "Usuario registrado correctamente.";
            mensaje.className = "text-success mt-3";

            cancelarEdicion();
            mostrarUsuarioActivo();
            await mostrarUsuarios();
        } else {
            mensaje.textContent = resultado.mensaje || "No se pudo completar la operación.";
            mensaje.className = "text-danger mt-3";
        }
    });
}

if (botonCancelar) {
    botonCancelar.addEventListener("click", cancelarEdicion);
}

mostrarUsuarios();