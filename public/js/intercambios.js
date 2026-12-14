
/**
 * @fileoverview Gestión de intercambios de TandemLink.
 *
 * Permite consultar, publicar, editar y eliminar intercambios
 * mediante la API GraphQL del servidor.
 *
 * @module intercambios
 */

import {
    consultarSesionActual,
    consultarUsuarios,
    consultarIntercambios,
    crearIntercambio,
    editarIntercambio,
    eliminarIntercambio
} from "./almacenaje.js";


// =====================================
// ELEMENTOS DE LA PÁGINA
// =====================================

const formulario = document.getElementById("formularioIntercambio");
const tabla = document.getElementById("tablaIntercambios");
const mensaje = document.getElementById("mensajeIntercambio");
const canvas = document.getElementById("graficoIntercambios");

const tituloFormulario = document.getElementById("tituloFormularioIntercambio");
const botonGuardar = document.getElementById("botonGuardarIntercambio");
const botonCancelar = document.getElementById("cancelarEdicionIntercambio");


// =====================================
// VARIABLES DE CONTROL
// =====================================

let intercambioEnEdicion = null;
let usuarioSesion = null;
let listaUsuarios = [];


// =====================================
// FUNCIONES AUXILIARES
// =====================================

/**
 * Comprueba si el usuario actual puede gestionar un intercambio.
 *
 * @param {Object} intercambio Intercambio que se quiere gestionar.
 * @returns {boolean}
 */
function puedeGestionar(intercambio) {
    if (!usuarioSesion) return false;

    return usuarioSesion.rol === "admin"
        || Number(usuarioSesion.id) === Number(intercambio.usuarioId);
}

/**
 * Muestra un mensaje en la página.
 *
 * @param {string} texto Texto del mensaje.
 * @param {string} tipo Clase CSS del mensaje.
 */
function mostrarMensaje(texto, tipo = "text-dark mt-3") {
    if (!mensaje) return;

    mensaje.textContent = texto;
    mensaje.className = tipo;
}

/**
 * Obtiene el nombre del usuario propietario.
 *
 * @param {Object} intercambio Intercambio consultado.
 * @returns {string}
 */
function obtenerPropietario(intercambio) {
    const usuario = listaUsuarios.find(
        elemento => Number(elemento.id) === Number(intercambio.usuarioId)
    );

    return usuario
        ? usuario.email
        : `Usuario ${intercambio.usuarioId}`;
}


// =====================================
// MOSTRAR INTERCAMBIOS
// =====================================

/**
 * Consulta los intercambios del servidor y los muestra en la tabla.
 */
async function mostrarIntercambios() {
    if (!tabla) return;

    const lista = await consultarIntercambios();

    // Solo el administrador puede consultar todos los usuarios.
    if (usuarioSesion?.rol === "admin") {
        listaUsuarios = await consultarUsuarios();
    }

    tabla.innerHTML = "";

    if (lista.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");

        celda.colSpan = 7;
        celda.textContent = "Todavía no hay intercambios publicados.";

        fila.appendChild(celda);
        tabla.appendChild(fila);
    }

    lista.forEach(intercambio => {
        const fila = document.createElement("tr");

        const valores = [
            intercambio.tipo,
            obtenerPropietario(intercambio),
            `${intercambio.idiomaOfrecido} ↔ ${intercambio.idiomaBuscado}`,
            intercambio.modalidad,
            intercambio.descripcion,
            intercambio.fechaCreacion
        ];

        valores.forEach(valor => {
            const celda = document.createElement("td");
            celda.textContent = valor;
            fila.appendChild(celda);
        });

        const celdaAcciones = document.createElement("td");

        if (puedeGestionar(intercambio)) {

            // Botón para editar.
            const botonEditar = document.createElement("button");

            botonEditar.textContent = "Editar";
            botonEditar.className = "btn btn-warning btn-sm me-2";

            botonEditar.addEventListener("click", function () {
                if (!puedeGestionar(intercambio)) {
                    mostrarMensaje(
                        "No tienes permiso para editar este intercambio.",
                        "text-danger mt-3"
                    );
                    return;
                }

                intercambioEnEdicion = intercambio;

                document.getElementById("tipo").value = intercambio.tipo;
                document.getElementById("idiomaOfrecido").value = intercambio.idiomaOfrecido;
                document.getElementById("idiomaBuscado").value = intercambio.idiomaBuscado;
                document.getElementById("modalidad").value = intercambio.modalidad;
                document.getElementById("descripcion").value = intercambio.descripcion;

                tituloFormulario.textContent = "Editar intercambio";
                botonGuardar.textContent = "Guardar cambios";
                botonCancelar.hidden = false;

                mostrarMensaje(
                    "Modifica los datos del intercambio.",
                    "text-dark mt-3"
                );

                formulario.scrollIntoView({
                    behavior: "smooth"
                });
            });

            // Botón para eliminar.
            const botonEliminar = document.createElement("button");

            botonEliminar.textContent = "Eliminar";
            botonEliminar.className = "btn btn-danger btn-sm";

            botonEliminar.addEventListener("click", async function () {
                if (!puedeGestionar(intercambio)) {
                    mostrarMensaje(
                        "No tienes permiso para eliminar este intercambio.",
                        "text-danger mt-3"
                    );
                    return;
                }

                if (!confirm("¿Quieres eliminar este intercambio?")) {
                    return;
                }

                try {
                    await eliminarIntercambio(intercambio.id);

                    if (
                        intercambioEnEdicion
                        && String(intercambioEnEdicion.id) === String(intercambio.id)
                    ) {
                        cancelarEdicion();
                    }

                    mostrarMensaje(
                        "¡Intercambio eliminado correctamente!",
                        "text-success mt-3"
                    );

                    await actualizarPagina();

                } catch (error) {
                    mostrarMensaje(
                        error.message,
                        "text-danger mt-3"
                    );

                    console.error(error);
                }
            });

            celdaAcciones.appendChild(botonEditar);
            celdaAcciones.appendChild(botonEliminar);

        } else {
            celdaAcciones.textContent = "Sin permisos";
        }

        fila.appendChild(celdaAcciones);
        tabla.appendChild(fila);
    });

    dibujarGrafico(lista);
}


// =====================================
// EDICIÓN Y CANCELACIÓN
// =====================================

/**
 * Cancela la edición de un intercambio.
 */
function cancelarEdicion() {
    intercambioEnEdicion = null;

    if (formulario) {
        formulario.reset();
    }

    if (tituloFormulario) {
        tituloFormulario.textContent = "Publicar un intercambio";
    }

    if (botonGuardar) {
        botonGuardar.textContent = "Publicar intercambio";
    }

    if (botonCancelar) {
        botonCancelar.hidden = true;
    }

    mostrarMensaje("");
}


// =====================================
// PUBLICAR Y EDITAR INTERCAMBIOS
// =====================================

if (formulario) {
    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        if (!usuarioSesion) {
            mostrarMensaje(
                "Debes iniciar sesión para publicar un intercambio.",
                "text-danger mt-3"
            );
            return;
        }

        const datosIntercambio = {
            tipo: document.getElementById("tipo").value,
            idiomaOfrecido: document.getElementById("idiomaOfrecido").value.trim(),
            idiomaBuscado: document.getElementById("idiomaBuscado").value.trim(),
            modalidad: document.getElementById("modalidad").value,
            descripcion: document.getElementById("descripcion").value.trim()
        };

        try {
            if (intercambioEnEdicion !== null) {

                if (!puedeGestionar(intercambioEnEdicion)) {
                    mostrarMensaje(
                        "No tienes permiso para editar este intercambio.",
                        "text-danger mt-3"
                    );

                    cancelarEdicion();
                    return;
                }

                await editarIntercambio(
                    intercambioEnEdicion.id,
                    datosIntercambio
                );

                cancelarEdicion();

                mostrarMensaje(
                    "¡Intercambio actualizado correctamente!",
                    "text-success mt-3"
                );

            } else {

                await crearIntercambio(datosIntercambio);

                formulario.reset();

                mostrarMensaje(
                    "¡Intercambio publicado correctamente!",
                    "text-success mt-3"
                );
            }

            await actualizarPagina();

        } catch (error) {
            mostrarMensaje(
                error.message || "No se ha podido guardar el intercambio.",
                "text-danger mt-3"
            );

            console.error("Error al guardar el intercambio:", error);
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
// GRÁFICO DE INTERCAMBIOS
// =====================================

/**
 * Dibuja el gráfico circular de ofertas y peticiones.
 *
 * @param {Array<Object>} lista Lista de intercambios.
 */
function dibujarGrafico(lista) {
    if (!canvas) return;

    const contexto = canvas.getContext("2d");

    const ofertas = lista.filter(
        intercambio => intercambio.tipo === "oferta"
    ).length;

    const peticiones = lista.filter(
        intercambio => intercambio.tipo === "petición"
    ).length;

    const total = ofertas + peticiones;

    contexto.clearRect(0, 0, canvas.width, canvas.height);

    const centroX = 170;
    const centroY = 170;
    const radio = 125;

    if (total === 0) {
        contexto.beginPath();
        contexto.arc(centroX, centroY, radio, 0, Math.PI * 2);
        contexto.fillStyle = "#dce2e9";
        contexto.fill();

    } else {
        let anguloInicial = -Math.PI / 2;

        const datos = [
            { cantidad: ofertas, color: "#198754" },
            { cantidad: peticiones, color: "#ffc107" }
        ];

        datos.forEach(dato => {
            if (dato.cantidad === 0) return;

            const angulo = (dato.cantidad / total) * Math.PI * 2;

            contexto.beginPath();
            contexto.moveTo(centroX, centroY);

            contexto.arc(
                centroX,
                centroY,
                radio,
                anguloInicial,
                anguloInicial + angulo
            );

            contexto.closePath();

            contexto.fillStyle = dato.color;
            contexto.fill();

            anguloInicial += angulo;
        });
    }

    // Leyenda del gráfico.
    contexto.font = "20px Arial";
    contexto.textAlign = "left";

    contexto.fillStyle = "#198754";
    contexto.fillRect(355, 105, 22, 22);

    contexto.fillStyle = "#20364d";
    contexto.fillText(`Ofertas: ${ofertas}`, 390, 124);

    contexto.fillStyle = "#ffc107";
    contexto.fillRect(355, 165, 22, 22);

    contexto.fillStyle = "#20364d";
    contexto.fillText(`Peticiones: ${peticiones}`, 390, 184);

    contexto.font = "bold 19px Arial";
    contexto.fillText(`Total: ${total}`, 355, 245);
}


// =====================================
// ACTUALIZAR E INICIALIZAR LA PÁGINA
// =====================================

/**
 * Actualiza la tabla y el gráfico.
 */
async function actualizarPagina() {
    await mostrarIntercambios();
}

/**
 * Inicializa la página consultando la sesión del servidor.
 */
async function iniciarPagina() {
    try {
        usuarioSesion = await consultarSesionActual();

        if (!usuarioSesion) {
            mostrarMensaje(
                "Debes iniciar sesión para consultar los intercambios.",
                "text-danger mt-3"
            );
            return;
        }

        await actualizarPagina();

    } catch (error) {
        console.error("Error al iniciar los intercambios:", error);

        mostrarMensaje(
            error.message || "No se han podido cargar los intercambios.",
            "text-danger mt-3"
        );
    }
}

iniciarPagina();
