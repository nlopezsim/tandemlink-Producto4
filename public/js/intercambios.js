import {
    obtenerUsuarioSesion,
    consultarUsuarios,
    consultarIntercambiosBD,
    guardarIntercambioBD,
    actualizarIntercambioBD,
    eliminarIntercambioBD
} from "./almacenaje.js";

const formulario = document.getElementById("formularioIntercambio");
const tabla = document.getElementById("tablaIntercambios");
const mensaje = document.getElementById("mensajeIntercambio");
const canvas = document.getElementById("graficoIntercambios");

const tituloFormulario = document.getElementById("tituloFormularioIntercambio");
const botonGuardar = document.getElementById("botonGuardarIntercambio");
const botonCancelar = document.getElementById("cancelarEdicionIntercambio");

let intercambioEnEdicion = null;

function esPropietario(item) {
    const usuario = obtenerUsuarioSesion();
    if (!usuario) return false;
    const objetivoId = item.usuarioId !== undefined ? item.usuarioId : item.id;
    return usuario.rol === "admin" || Number(usuario.id) === Number(objetivoId);
}

async function mostrarIntercambios() {
    if (!tabla) return;

    const [lista, usuarios] = await Promise.all([
        consultarIntercambiosBD(),
        consultarUsuarios()
    ]);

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
        const usuario = usuarios.find(u => Number(u.id) === Number(intercambio.usuarioId));
        const fila = document.createElement("tr");

        const valores = [
            intercambio.tipo,
            usuario ? usuario.email : "No disponible",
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

        if (esPropietario(intercambio)) {
            const botonEditar = document.createElement("button");
            botonEditar.textContent = "Editar";
            botonEditar.className = "btn btn-warning btn-sm me-2";

            botonEditar.addEventListener("click", function () {
                intercambioEnEdicion = intercambio;

                document.getElementById("tipo").value = intercambio.tipo;
                document.getElementById("idiomaOfrecido").value = intercambio.idiomaOfrecido;
                document.getElementById("idiomaBuscado").value = intercambio.idiomaBuscado;
                document.getElementById("modalidad").value = intercambio.modalidad;
                document.getElementById("descripcion").value = intercambio.descripcion;

                tituloFormulario.textContent = "Editar intercambio";
                botonGuardar.textContent = "Guardar cambios";
                botonCancelar.hidden = false;

                mensaje.textContent = "Modifica los datos del intercambio.";
                mensaje.className = "text-dark mt-3";

                formulario.scrollIntoView({ behavior: "smooth" });
            });

            const botonEliminar = document.createElement("button");
            botonEliminar.textContent = "Eliminar";
            botonEliminar.className = "btn btn-danger btn-sm";

            botonEliminar.addEventListener("click", async function () {
                if (confirm("¿Quieres eliminar este intercambio?")) {
                    try {
                        await eliminarIntercambioBD(intercambio.id);
                        if (intercambioEnEdicion && intercambioEnEdicion.id === intercambio.id) {
                            cancelarEdicion();
                        }
                        await actualizarPagina();
                    } catch (error) {
                        mensaje.textContent = error.message;
                        mensaje.className = "text-danger mt-3";
                    }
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

function cancelarEdicion() {
    intercambioEnEdicion = null;
    formulario.reset();

    tituloFormulario.textContent = "Publicar un intercambio";
    botonGuardar.textContent = "Publicar intercambio";
    botonCancelar.hidden = true;

    mensaje.textContent = "";
}

if (formulario) {
    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const usuario = obtenerUsuarioSesion();

        if (!usuario) {
            mensaje.textContent = "Debes iniciar sesión para publicar un intercambio.";
            mensaje.className = "text-danger mt-3";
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
                if (!esPropietario(intercambioEnEdicion)) {
                    mensaje.textContent = "No tienes permiso para editar este intercambio.";
                    mensaje.className = "text-danger mt-3";
                    cancelarEdicion();
                    return;
                }

                await actualizarIntercambioBD({
                    ...intercambioEnEdicion,
                    ...datosIntercambio
                });

                cancelarEdicion();
                mensaje.textContent = "¡Intercambio actualizado correctamente!";
                mensaje.className = "text-success mt-3";
            } else {
                await guardarIntercambioBD({
                    ...datosIntercambio,
                    usuarioId: usuario.id
                });

                formulario.reset();
                mensaje.textContent = "¡Intercambio publicado correctamente!";
                mensaje.className = "text-success mt-3";
            }

            await actualizarPagina();
        } catch (error) {
            mensaje.textContent = error.message || "No se ha podido guardar el intercambio.";
            mensaje.className = "text-danger mt-3";
            console.error(error);
        }
    });
}

if (botonCancelar) {
    botonCancelar.addEventListener("click", cancelarEdicion);
}

function dibujarGrafico(lista) {
    if (!canvas) return;

    const contexto = canvas.getContext("2d");
    const ofertas = lista.filter(i => i.tipo === "oferta").length;
    const peticiones = lista.filter(i => i.tipo === "petición").length;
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
            contexto.arc(centroX, centroY, radio, anguloInicial, anguloInicial + angulo);
            contexto.closePath();

            contexto.fillStyle = dato.color;
            contexto.fill();
            anguloInicial += angulo;
        });
    }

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

async function actualizarPagina() {
    await mostrarIntercambios();
}

async function iniciarPagina() {
    try {
        await actualizarPagina();
    } catch (error) {
        console.error("Error al iniciar los intercambios:", error);
        if (mensaje) {
            mensaje.textContent = "No se han podido cargar los intercambios.";
            mensaje.className = "text-danger mt-3";
        }
    }
}

iniciarPagina();