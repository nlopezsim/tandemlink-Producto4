
/**
 * @fileoverview Gestión de usuarios de TandemLink.
 *
 * Permite registrar usuarios, consultar perfiles y modificar
 * o eliminar cuentas mediante la API GraphQL.
 *
 * @module usuarios
 */

import {
    consultarSesionActual,
    consultarUsuarios,
    crearUsuario,
    editarUsuario,
    eliminarUsuario
} from "./almacenaje.js";


// =====================================
// ELEMENTOS DE LA PÁGINA
// =====================================

const formulario = document.getElementById("formularioUsuario");
const tablaUsuarios = document.getElementById("tablaUsuarios");
const mensaje = document.getElementById("mensajeUsuario");

const tituloFormulario = document.getElementById("tituloFormularioUsuario");
const botonGuardar = document.getElementById("botonGuardarUsuario");
const botonCancelar = document.getElementById("cancelarEdicion");


// =====================================
// VARIABLES DE CONTROL
// =====================================

let usuarioSesion = null;
let listaUsuarios = [];
let usuarioEnEdicion = null;


// =====================================
// COMPROBACIÓN DE PERMISOS
// =====================================

/**
 * Comprueba si el usuario actual puede editar un perfil.
 *
 * @param {Object} usuario Perfil que se quiere editar.
 * @returns {boolean}
 */
function puedeEditar(usuario) {
    if (!usuarioSesion) return false;

    return usuarioSesion.rol === "admin"
        || Number(usuarioSesion.id) === Number(usuario.id);
}

/**
 * Comprueba si el usuario actual puede eliminar un perfil.
 *
 * Solo el administrador puede eliminar cuentas.
 * Se evita mostrar la eliminación de su propia cuenta.
 *
 * @param {Object} usuario Perfil que se quiere eliminar.
 * @returns {boolean}
 */
function puedeEliminar(usuario) {
    return usuarioSesion?.rol === "admin"
        && Number(usuarioSesion.id) !== Number(usuario.id);
}


// =====================================
// FUNCIONES AUXILIARES
// =====================================

/**
 * Muestra un mensaje en la página.
 *
 * @param {string} texto Texto del mensaje.
 * @param {string} clase Clase CSS del mensaje.
 */
function mostrarMensaje(texto, clase = "text-dark mt-3") {
    if (!mensaje) return;

    mensaje.textContent = texto;
    mensaje.className = clase;
}

/**
 * Recupera los usuarios que puede consultar la sesión actual.
 *
 * El administrador puede consultar todos los perfiles.
 * Un usuario normal únicamente puede consultar el suyo.
 *
 * @returns {Promise<Array<Object>>}
 */
async function cargarUsuarios() {
    if (usuarioSesion.rol === "admin") {
        listaUsuarios = await consultarUsuarios();
    } else {
        listaUsuarios = [usuarioSesion];
    }

    return listaUsuarios;
}


// =====================================
// MOSTRAR USUARIOS
// =====================================

/**
 * Muestra los usuarios disponibles en la tabla.
 */
async function mostrarUsuarios() {
    if (!tablaUsuarios) return;

    await cargarUsuarios();

    tablaUsuarios.innerHTML = "";

    listaUsuarios.forEach(usuario => {
        const fila = document.createElement("tr");

        const celdaNombre = document.createElement("td");
        celdaNombre.textContent = usuario.nombre;

        const celdaEmail = document.createElement("td");
        celdaEmail.textContent = usuario.email;

        // Nunca se consulta ni se muestra la contraseña real.
        const celdaPassword = document.createElement("td");
        celdaPassword.textContent = "••••••••";

        const celdaAcciones = document.createElement("td");

        const grupoBotones = document.createElement("div");
        grupoBotones.className = "d-flex gap-2";

        if (puedeEditar(usuario)) {

            // Botón para editar.
            const botonEditar = document.createElement("button");

            botonEditar.textContent = "Editar";
            botonEditar.className = "btn btn-warning btn-sm btn-editar";

            botonEditar.addEventListener("click", function () {
                if (!puedeEditar(usuario)) {
                    mostrarMensaje(
                        "No tienes permiso para editar este perfil.",
                        "text-danger mt-3"
                    );
                    return;
                }

                usuarioEnEdicion = usuario.id;

                document.getElementById("nombre").value = usuario.nombre;
                document.getElementById("email").value = usuario.email;
                document.getElementById("password").value = "";

                tituloFormulario.textContent = "Editar usuario";
                botonGuardar.textContent = "Guardar cambios";
                botonCancelar.hidden = false;

                mostrarMensaje(
                    "Modifica los datos del perfil. Deja la contraseña vacía si no quieres cambiarla.",
                    "text-dark mt-3"
                );

                formulario.scrollIntoView({
                    behavior: "smooth"
                });
            });

            grupoBotones.appendChild(botonEditar);
        }

        if (puedeEliminar(usuario)) {

            // Botón para eliminar.
            const botonEliminar = document.createElement("button");

            botonEliminar.textContent = "Eliminar";
            botonEliminar.className = "btn btn-danger btn-sm btn-eliminar";

            botonEliminar.addEventListener("click", async function () {
                if (!puedeEliminar(usuario)) {
                    mostrarMensaje(
                        "No tienes permisos para eliminar este perfil.",
                        "text-danger mt-3"
                    );
                    return;
                }

                const confirmar = confirm(
                    `¿Quieres eliminar la cuenta de ${usuario.nombre}? También se eliminarán sus intercambios y favoritos.`
                );

                if (!confirmar) return;

                try {
                    await eliminarUsuario(usuario.id);

                    if (String(usuarioEnEdicion) === String(usuario.id)) {
                        cancelarEdicion();
                    }

                    mostrarMensaje(
                        "Usuario eliminado correctamente.",
                        "text-success mt-3"
                    );

                    await mostrarUsuarios();

                } catch (error) {
                    console.error("Error al eliminar el usuario:", error);

                    mostrarMensaje(
                        error.message || "No se ha podido eliminar el usuario.",
                        "text-danger mt-3"
                    );
                }
            });

            grupoBotones.appendChild(botonEliminar);
        }

        if (grupoBotones.children.length > 0) {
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


// =====================================
// CANCELAR EDICIÓN
// =====================================

/**
 * Vuelve al modo de registro de usuarios.
 */
function cancelarEdicion() {
    usuarioEnEdicion = null;

    if (formulario) {
        formulario.reset();
    }

    if (tituloFormulario) {
        tituloFormulario.textContent = "Registrar nuevo usuario";
    }

    if (botonGuardar) {
        botonGuardar.textContent = "Registrar usuario";
    }

    if (botonCancelar) {
        botonCancelar.hidden = true;
    }

    mostrarMensaje("");
}


// =====================================
// REGISTRAR Y EDITAR USUARIOS
// =====================================

if (formulario) {
    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const nombre = document.getElementById("nombre").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        try {
            if (usuarioEnEdicion !== null) {

                // Recuperar el perfil que se está editando.
                const usuarioOriginal = listaUsuarios.find(
                    usuario => Number(usuario.id) === Number(usuarioEnEdicion)
                );

                if (!usuarioOriginal || !puedeEditar(usuarioOriginal)) {
                    mostrarMensaje(
                        "No tienes permiso para editar este perfil.",
                        "text-danger mt-3"
                    );

                    cancelarEdicion();
                    return;
                }

                const usuarioActualizado = {
                    id: usuarioEnEdicion,
                    nombre,
                    email
                };

                if (password !== "") {
                    usuarioActualizado.password = password;
                }

                await editarUsuario(usuarioActualizado);

                mostrarMensaje(
                    "Usuario actualizado correctamente.",
                    "text-success mt-3"
                );

                cancelarEdicion();

                // Actualizar los datos de la sesión por si cambió el correo.
                usuarioSesion = await consultarSesionActual();

            } else {

                // Registro público de nuevas cuentas.
                await crearUsuario({
                    nombre,
                    email,
                    password
                });

                mostrarMensaje(
                    "Usuario registrado correctamente.",
                    "text-success mt-3"
                );

                cancelarEdicion();
            }

            await mostrarUsuarios();

        } catch (error) {
            console.error("Error al guardar el usuario:", error);

            mostrarMensaje(
                error.message || "No se ha podido guardar el usuario.",
                "text-danger mt-3"
            );
        }
    });
}


// =====================================
// CANCELAR EDICIÓN
// =====================================

if (botonCancelar) {
    botonCancelar.addEventListener("click", cancelarEdicion);
}


// =====================================
// INICIALIZAR PÁGINA
// =====================================

/**
 * Recupera la sesión y carga los perfiles disponibles.
 */
async function iniciarPagina() {
    try {
        usuarioSesion = await consultarSesionActual();

        if (!usuarioSesion) {
            mostrarMensaje(
                "Debes iniciar sesión para acceder a esta página.",
                "text-danger mt-3"
            );
            return;
        }

        await mostrarUsuarios();

    } catch (error) {
        console.error("Error al cargar los usuarios:", error);

        mostrarMensaje(
            error.message || "No se han podido cargar los usuarios.",
            "text-danger mt-3"
        );
    }
}

iniciarPagina();
