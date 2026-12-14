import {
    consultarUsuarios,
    crearUsuario,
    editarUsuario,
    eliminarUsuario,
    obtenerUsuarioActivo,
    cerrarSesion,
    esAdmin,
    mismoId
} from "./almacenaje.js";
import { refrescarNavegacion } from "./navegacion.js";

// Elementos de la página
const formulario = document.getElementById("formularioUsuario");
const tarjetaFormulario = document.getElementById("tarjetaFormularioUsuario");
const seccionTabla = document.getElementById("seccionUsuarios");
const tablaUsuarios = document.getElementById("tablaUsuarios");
const mensaje = document.getElementById("mensajeUsuario");

const tituloFormulario = document.getElementById("tituloFormularioUsuario");
const botonGuardar = document.getElementById("botonGuardarUsuario");
const botonCancelar = document.getElementById("cancelarEdicion");
const grupoRol = document.getElementById("grupoRol");
const campoPassword = document.getElementById("password");

let sesion = null;
let usuarioEnEdicion = null;

function mostrarMensaje(texto, clase) {
    mensaje.textContent = texto;
    mensaje.className = `${clase} mt-3`;
}

// El servidor es quien decide; aquí solo se adapta la interfaz.
function puedeGestionar(usuario) {
    return sesion !== null && (esAdmin(sesion) || mismoId(sesion.id, usuario.id));
}

async function mostrarUsuarios() {
    if (!sesion) return;

    const usuarios = await consultarUsuarios();
    tablaUsuarios.innerHTML = "";

    usuarios.forEach(usuario => {
        const fila = document.createElement("tr");

        [usuario.nombre, usuario.email].forEach(valor => {
            const celda = document.createElement("td");
            celda.textContent = valor;
            fila.appendChild(celda);
        });

        const celdaRol = document.createElement("td");
        const insignia = document.createElement("span");
        insignia.className = esAdmin(usuario)
            ? "badge text-bg-danger"
            : "badge text-bg-secondary";
        insignia.textContent = usuario.rol;
        celdaRol.appendChild(insignia);
        fila.appendChild(celdaRol);

        const celdaAcciones = document.createElement("td");

        if (puedeGestionar(usuario)) {
            const grupo = document.createElement("div");
            grupo.className = "d-flex gap-2";

            const botonEditar = document.createElement("button");
            botonEditar.textContent = "Editar";
            botonEditar.className = "btn btn-warning btn-sm btn-editar";
            botonEditar.addEventListener("click", () => empezarEdicion(usuario));

            const botonEliminar = document.createElement("button");
            botonEliminar.textContent = "Eliminar";
            botonEliminar.className = "btn btn-danger btn-sm btn-eliminar";
            botonEliminar.addEventListener("click", () => eliminar(usuario));

            grupo.append(botonEditar, botonEliminar);
            celdaAcciones.appendChild(grupo);
        } else {
            celdaAcciones.textContent = "Sin permisos";
        }

        fila.appendChild(celdaAcciones);
        tablaUsuarios.appendChild(fila);
    });
}

function empezarEdicion(usuario) {
    usuarioEnEdicion = usuario;

    document.getElementById("nombre").value = usuario.nombre;
    document.getElementById("email").value = usuario.email;
    campoPassword.value = "";
    campoPassword.required = false;
    campoPassword.placeholder = "Déjala vacía para no cambiarla";
    document.getElementById("rol").value = usuario.rol;

    tarjetaFormulario.hidden = false;
    tituloFormulario.textContent = "Editar usuario";
    botonGuardar.textContent = "Guardar cambios";
    botonCancelar.hidden = false;

    mostrarMensaje("Modifica los datos del usuario.", "text-dark");
    formulario.scrollIntoView({ behavior: "smooth" });
}

async function eliminar(usuario) {
    const propio = mismoId(sesion.id, usuario.id);
    const texto = propio
        ? "¿Quieres eliminar tu propia cuenta?"
        : `¿Quieres eliminar al usuario ${usuario.nombre}?`;

    if (!confirm(texto)) return;

    try {
        await eliminarUsuario(usuario.id);

        if (propio) {
            await cerrarSesion();
            window.location.href = "login.html";
            return;
        }

        cancelarEdicion();
        await mostrarUsuarios();
    } catch (error) {
        mostrarMensaje(error.message, "text-danger");
    }
}

// Volver al modo de registro
function cancelarEdicion() {
    usuarioEnEdicion = null;
    formulario.reset();

    campoPassword.required = true;
    campoPassword.placeholder = "Introduce una contraseña";
    tituloFormulario.textContent = sesion ? "Crear usuario" : "Crear cuenta";
    botonGuardar.textContent = "Registrar usuario";
    botonCancelar.hidden = true;

    // Un usuario normal solo ve el formulario mientras edita su perfil.
    tarjetaFormulario.hidden = sesion !== null && !esAdmin(sesion);
    mensaje.textContent = "";
}

if (formulario) {
    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const nombre = document.getElementById("nombre").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = campoPassword.value;
        const rol = document.getElementById("rol").value;

        try {
            if (usuarioEnEdicion !== null) {
                const datos = { nombre, email };
                if (password !== "") datos.password = password;
                if (esAdmin(sesion)) datos.rol = rol;

                await editarUsuario({ id: usuarioEnEdicion.id, ...datos });

                const propio = mismoId(sesion.id, usuarioEnEdicion.id);
                if (propio) {
                    sesion = await obtenerUsuarioActivo(true);
                    await refrescarNavegacion();
                }

                cancelarEdicion();
                mostrarMensaje("Usuario actualizado correctamente.", "text-success");

            } else {
                const datos = { nombre, email, password };
                if (esAdmin(sesion)) datos.rol = rol;

                await crearUsuario(datos);

                cancelarEdicion();
                mostrarMensaje(
                    sesion
                        ? "Usuario registrado correctamente."
                        : "Cuenta creada. Ya puedes iniciar sesión.",
                    "text-success"
                );
            }

            await mostrarUsuarios();

        } catch (error) {
            mostrarMensaje(error.message, "text-danger");
        }
    });
}

if (botonCancelar) {
    botonCancelar.addEventListener("click", cancelarEdicion);
}

// Adaptar la página según la sesión y el rol
async function iniciarPagina() {
    sesion = await obtenerUsuarioActivo();

    grupoRol.hidden = !esAdmin(sesion);
    seccionTabla.hidden = sesion === null;
    cancelarEdicion();

    try {
        await mostrarUsuarios();
    } catch (error) {
        mostrarMensaje(error.message, "text-danger");
    }
}

iniciarPagina();
