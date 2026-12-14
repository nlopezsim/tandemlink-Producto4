/**
 * @fileoverview Gestión del panel principal de TandemLink.
 *
 * Permite consultar intercambios, aplicar filtros, ordenarlos
 * y guardar o eliminar favoritos mediante la API GraphQL.
 *
 * Incorpora Socket.IO para actualizar los intercambios
 * automáticamente cuando se producen cambios en el servidor.
 *
 * También incorpora el desplazamiento automático de la página
 * durante el arrastre de tarjetas hacia la zona de favoritos.
 *
 * @module dashboard
 */

import {
    consultarSesionActual,
    consultarUsuarios,
    consultarIntercambiosBD,
    consultarSeleccionados,
    guardarSeleccionado,
    eliminarSeleccionado
} from "./almacenaje.js";


// =====================================
// ELEMENTOS DEL HTML
// =====================================

const contenedorTarjetas = document.getElementById("tarjetasIntercambios");
const zonaSeleccion = document.getElementById("zonaSeleccion");
const filtroTipo = document.getElementById("filtroTipo");
const ordenFecha = document.getElementById("ordenFecha");


// =====================================
// VARIABLES DE CONTROL
// =====================================

let usuarioSesion = null;
let listaUsuarios = [];

// Conexión Socket.IO.
let socket = null;

// Control del desplazamiento automático durante el arrastre.
let arrastrandoTarjeta = false;
let posicionRatonY = 0;
let animacionDesplazamiento = null;
let velocidadDesplazamiento = 0;
let ultimoTiempoDesplazamiento = null;


// =====================================
// FUNCIONES AUXILIARES
// =====================================

/**
 * Obtiene el nombre del propietario de un intercambio.
 *
 * Los usuarios normales no pueden consultar la lista completa
 * de usuarios, por lo que se muestra su identificador.
 *
 * @param {Object} intercambio Intercambio consultado.
 * @returns {string} Nombre o identificador del usuario.
 */
function obtenerNombreUsuario(intercambio) {
    const usuario = listaUsuarios.find(
        elemento => Number(elemento.id) === Number(intercambio.usuarioId)
    );

    return usuario
        ? usuario.nombre
        : `Usuario ${intercambio.usuarioId}`;
}

/**
 * Normaliza el tipo de intercambio para utilizarlo como clase CSS.
 *
 * @param {string} tipo Tipo de intercambio.
 * @returns {string} Clase CSS correspondiente.
 */
function obtenerClaseTipo(tipo) {
    return tipo
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Muestra un mensaje en la zona de favoritos.
 *
 * @param {string} texto Mensaje que se mostrará.
 */
function mostrarMensajeSeleccion(texto) {
    if (zonaSeleccion) {
        zonaSeleccion.textContent = texto;
    }
}


// =====================================
// SOCKET.IO
// =====================================

/**
 * Establece la conexión con el servidor Socket.IO.
 *
 * Escucha los cambios de intercambios realizados por otros usuarios
 * y actualiza automáticamente las tarjetas y los favoritos.
 */
function conectarSocketIO() {

    if (typeof window.io !== "function") {
        console.error("No se ha podido cargar el cliente de Socket.IO.");
        return;
    }

    socket = window.io();

    // Confirmación de conexión.
    socket.on("connect", () => {
        console.log("Conectado al servidor Socket.IO.");
    });

    // Error de conexión.
    socket.on("connect_error", error => {
        console.error("Error de conexión Socket.IO:", error.message);
    });

    // Desconexión.
    socket.on("disconnect", motivo => {
        console.log("Desconectado de Socket.IO:", motivo);
    });

    // Actualización automática de intercambios.
    socket.on("intercambios:actualizados", async () => {

        console.log("Dashboard: evento de actualización recibido.");

        try {
            await mostrarIntercambios();
            await mostrarSeleccionados();

        } catch (error) {
            console.error(
                "Error al actualizar los intercambios en tiempo real:",
                error
            );
        }
    });
}


// =====================================
// DESPLAZAMIENTO AUTOMÁTICO
// =====================================

/**
 * Desplaza automáticamente la página mientras se arrastra una tarjeta.
 *
 * El desplazamiento utiliza aceleración progresiva para conseguir
 * un movimiento más natural y evitar cambios bruscos de velocidad.
 *
 * @param {number} tiempoActual Marca temporal del fotograma.
 */
function desplazarPaginaAutomaticamente(tiempoActual) {
    if (!arrastrandoTarjeta) {
        animacionDesplazamiento = null;
        velocidadDesplazamiento = 0;
        ultimoTiempoDesplazamiento = null;
        return;
    }

    // Ajustar automáticamente la zona al tamaño de la ventana.
    const margen = Math.min(220, window.innerHeight * 0.30);
    const velocidadMaxima = 600;

    if (ultimoTiempoDesplazamiento === null) {
        ultimoTiempoDesplazamiento = tiempoActual;
    }

    const deltaTiempo = Math.min(
        (tiempoActual - ultimoTiempoDesplazamiento) / 1000,
        0.05
    );

    ultimoTiempoDesplazamiento = tiempoActual;

    let intensidad = 0;
    let direccion = 0;

    // Zona superior.
    if (posicionRatonY < margen) {
        intensidad = (margen - posicionRatonY) / margen;
        direccion = -1;

    // Zona inferior.
    } else if (posicionRatonY > window.innerHeight - margen) {
        const distancia = window.innerHeight - posicionRatonY;

        intensidad = (margen - distancia) / margen;
        direccion = 1;
    }

    // Curva de aceleración progresiva.
    intensidad = Math.max(0, Math.min(1, intensidad));

    const curvaSuave =
        intensidad * intensidad * (3 - 2 * intensidad);

    const velocidadObjetivo =
        direccion * velocidadMaxima * curvaSuave;

    // Aceleración y frenado progresivos.
    const factor = velocidadObjetivo === 0 ? 5 : 3;

    velocidadDesplazamiento +=
        (velocidadObjetivo - velocidadDesplazamiento) *
        Math.min(1, factor * deltaTiempo);

    // Desplazamiento de la página.
    window.scrollBy(
        0,
        velocidadDesplazamiento * deltaTiempo
    );

    animacionDesplazamiento =
        requestAnimationFrame(desplazarPaginaAutomaticamente);
}


/**
 * Detiene el desplazamiento automático de la página.
 */
function detenerDesplazamientoAutomatico() {
    arrastrandoTarjeta = false;

    if (animacionDesplazamiento !== null) {
        cancelAnimationFrame(animacionDesplazamiento);
        animacionDesplazamiento = null;
    }

    velocidadDesplazamiento = 0;
    ultimoTiempoDesplazamiento = null;
}


/**
 * Actualiza la posición vertical del cursor durante el arrastre.
 */
document.addEventListener("dragover", evento => {
    if (!arrastrandoTarjeta) return;

    posicionRatonY = evento.clientY;
});


// =====================================
// MOSTRAR INTERCAMBIOS
// =====================================

/**
 * Consulta los intercambios del servidor y muestra sus tarjetas.
 */
async function mostrarIntercambios() {
    if (!contenedorTarjetas) return;

    let lista = await consultarIntercambiosBD();

    const tipoSeleccionado = filtroTipo?.value || "todos";
    const ordenSeleccionado = ordenFecha?.value || "desc";

    // Aplicar filtro por tipo.
    if (tipoSeleccionado !== "todos") {
        lista = lista.filter(
            intercambio => intercambio.tipo === tipoSeleccionado
        );
    }

    // Ordenar por fecha de creación.
    lista.sort((a, b) => {
        const fechaA = new Date(a.fechaCreacion);
        const fechaB = new Date(b.fechaCreacion);

        return ordenSeleccionado === "asc"
            ? fechaA - fechaB
            : fechaB - fechaA;
    });

    contenedorTarjetas.innerHTML = "";

    if (lista.length === 0) {
        contenedorTarjetas.textContent =
            "No hay intercambios disponibles.";
        return;
    }

    // Crear una tarjeta por cada intercambio.
    lista.forEach(intercambio => {
        const tarjeta = document.createElement("article");
        const claseTipo = obtenerClaseTipo(intercambio.tipo);

        tarjeta.className = `exchange-card ${claseTipo}`;
        tarjeta.draggable = true;
        tarjeta.dataset.id = intercambio.id;

        // Cabecera.
        const cabecera = document.createElement("div");

        cabecera.className = "exchange-card-header";
        cabecera.textContent = intercambio.tipo === "oferta"
            ? "Oferta de intercambio"
            : "Petición de intercambio";

        // Cuerpo.
        const cuerpo = document.createElement("div");
        cuerpo.className = "exchange-card-body";

        const usuarioTexto = document.createElement("p");
        usuarioTexto.textContent =
            `Usuario: ${obtenerNombreUsuario(intercambio)}`;

        const idiomas = document.createElement("p");
        idiomas.textContent =
            `Ofrece: ${intercambio.idiomaOfrecido} | Busca: ${intercambio.idiomaBuscado}`;

        const modalidad = document.createElement("p");
        modalidad.textContent =
            `Modalidad: ${intercambio.modalidad}`;

        const descripcion = document.createElement("p");
        descripcion.textContent = intercambio.descripcion;

        cuerpo.append(
            usuarioTexto,
            idiomas,
            modalidad,
            descripcion
        );

        tarjeta.append(cabecera, cuerpo);

        // Permitir arrastrar la tarjeta y activar el desplazamiento.
        tarjeta.addEventListener("dragstart", evento => {
            evento.dataTransfer.setData(
                "text/plain",
                String(intercambio.id)
            );

            arrastrandoTarjeta = true;
            posicionRatonY = evento.clientY;

            velocidadDesplazamiento = 0;
            ultimoTiempoDesplazamiento = null;

            if (animacionDesplazamiento === null) {
                animacionDesplazamiento =
                    requestAnimationFrame(desplazarPaginaAutomaticamente);
            }
        });

        // Detener el desplazamiento al terminar el arrastre.
        tarjeta.addEventListener("dragend", () => {
            detenerDesplazamientoAutomatico();
        });

        contenedorTarjetas.appendChild(tarjeta);
    });
}


// =====================================
// MOSTRAR INTERCAMBIOS FAVORITOS
// =====================================

/**
 * Consulta los favoritos del usuario y muestra sus tarjetas.
 */
async function mostrarSeleccionados() {
    if (!zonaSeleccion) return;

    const seleccionados = await consultarSeleccionados();

    zonaSeleccion.innerHTML = "";

    if (seleccionados.length === 0) {
        zonaSeleccion.textContent =
            "Arrastra aquí los intercambios que te interesen.";
        return;
    }

    seleccionados.forEach(intercambio => {
        const tarjeta = document.createElement("article");
        const claseTipo = obtenerClaseTipo(intercambio.tipo);

        tarjeta.className =
            `exchange-card selected-card ${claseTipo}`;

        // Cabecera.
        const cabecera = document.createElement("div");

        cabecera.className = "exchange-card-header";
        cabecera.textContent = intercambio.tipo === "oferta"
            ? "Oferta de intercambio"
            : "Petición de intercambio";

        // Botón para eliminar de favoritos.
        const botonEliminar = document.createElement("button");

        botonEliminar.className = "btn-quitar";
        botonEliminar.type = "button";
        botonEliminar.textContent = "×";

        botonEliminar.setAttribute(
            "aria-label",
            "Eliminar intercambio de favoritos"
        );

        botonEliminar.addEventListener("click", async () => {
            try {
                await eliminarSeleccionado(intercambio.id);
                await mostrarSeleccionados();

            } catch (error) {
                console.error(
                    "Error al eliminar el favorito:",
                    error
                );

                alert(error.message);
            }
        });

        cabecera.appendChild(botonEliminar);

        // Cuerpo.
        const cuerpo = document.createElement("div");
        cuerpo.className = "exchange-card-body";

        const datos = [
            `Usuario: ${obtenerNombreUsuario(intercambio)}`,
            `Ofrece: ${intercambio.idiomaOfrecido} | Busca: ${intercambio.idiomaBuscado}`,
            `Modalidad: ${intercambio.modalidad}`,
            intercambio.descripcion
        ];

        datos.forEach(texto => {
            const parrafo = document.createElement("p");
            parrafo.textContent = texto;
            cuerpo.appendChild(parrafo);
        });

        tarjeta.append(cabecera, cuerpo);
        zonaSeleccion.appendChild(tarjeta);
    });
}


// =====================================
// ARRASTRAR Y SOLTAR FAVORITOS
// =====================================

if (zonaSeleccion) {

    // Permitir soltar tarjetas en la zona de favoritos.
    zonaSeleccion.addEventListener("dragover", evento => {
        evento.preventDefault();
    });

    // Guardar el intercambio seleccionado.
    zonaSeleccion.addEventListener("drop", async evento => {
        evento.preventDefault();

        detenerDesplazamientoAutomatico();

        try {
            const id = Number(
                evento.dataTransfer.getData("text/plain")
            );

            const intercambios = await consultarIntercambiosBD();

            const intercambio = intercambios.find(
                item => Number(item.id) === id
            );

            if (!intercambio) return;

            // No se permite guardar el propio intercambio.
            if (
                Number(intercambio.usuarioId) === Number(usuarioSesion.id)
            ) {
                alert("No puedes guardar tu propio intercambio como favorito.");
                return;
            }

            const seleccionados = await consultarSeleccionados();

            const yaExiste = seleccionados.some(
                item => Number(item.id) === id
            );

            if (!yaExiste) {
                await guardarSeleccionado(intercambio);
            }

            await mostrarSeleccionados();

        } catch (error) {
            console.error(
                "Error al guardar el intercambio favorito:",
                error
            );

            alert(error.message);
        }
    });
}


// =====================================
// EVENTOS DE LOS FILTROS
// =====================================

if (filtroTipo) {
    filtroTipo.addEventListener("change", async () => {
        try {
            await mostrarIntercambios();
        } catch (error) {
            console.error("Error al aplicar el filtro:", error);
        }
    });
}

if (ordenFecha) {
    ordenFecha.addEventListener("change", async () => {
        try {
            await mostrarIntercambios();
        } catch (error) {
            console.error("Error al ordenar los intercambios:", error);
        }
    });
}


// =====================================
// INICIALIZAR DASHBOARD
// =====================================

/**
 * Inicializa el panel principal.
 *
 * Recupera la sesión y carga los datos directamente del servidor.
 */
async function iniciarDashboard() {
    try {
        usuarioSesion = await consultarSesionActual();

        if (!usuarioSesion) {
            if (contenedorTarjetas) {
                contenedorTarjetas.textContent =
                    "Debes iniciar sesión para consultar los intercambios.";
            }
            return;
        }

        // Solo el administrador puede consultar todos los usuarios.
        if (usuarioSesion.rol === "admin") {
            listaUsuarios = await consultarUsuarios();
        }

        await mostrarIntercambios();
        await mostrarSeleccionados();

        // Conectar con Socket.IO después de comprobar la sesión.
        conectarSocketIO();

    } catch (error) {
        console.error("Error al cargar el dashboard:", error);

        if (contenedorTarjetas) {
            contenedorTarjetas.textContent =
                "No se han podido cargar los intercambios.";
        }

        if (zonaSeleccion) {
            zonaSeleccion.textContent =
                "No se han podido cargar los favoritos.";
        }
    }
}

iniciarDashboard();