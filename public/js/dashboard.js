
import {
    consultarIntercambiosBD,
    consultarSeleccionados,
    guardarSeleccionado,
    eliminarSeleccionado,
    obtenerUsuarioActivo,
    esAdmin,
    gestionarErrorSesion
} from "./almacenaje.js";
import { suscribirse } from "./tiempoReal.js";

// Elementos del HTML
const contenedorTarjetas = document.getElementById("tarjetasIntercambios");
const zonaSeleccion = document.getElementById("zonaSeleccion");
const filtroTipo = document.getElementById("filtroTipo");
const ordenFecha = document.getElementById("ordenFecha");

// Mostrar las tarjetas de intercambios
async function mostrarIntercambios() {
    let lista = await consultarIntercambiosBD();

    const tipoSeleccionado = filtroTipo.value;
    const ordenSeleccionado = ordenFecha.value;

    // Aplicar filtro
    if (tipoSeleccionado !== "todos") {
        lista = lista.filter(
            intercambio => intercambio.tipo === tipoSeleccionado
        );
    }

    // Aplicar ordenación
    lista.sort((a, b) => {
        const fechaA = new Date(a.fechaCreacion);
        const fechaB = new Date(b.fechaCreacion);

        return ordenSeleccionado === "antiguos"
            ? fechaA - fechaB
            : fechaB - fechaA;
    });

    contenedorTarjetas.innerHTML = "";

    if (lista.length === 0) {
        contenedorTarjetas.textContent = "No hay intercambios disponibles.";
        return;
    }

    // Recorrer todos los intercambios
    lista.forEach(intercambio => {
        const tarjeta = document.createElement("article");
        const claseTipo = intercambio.tipo
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        tarjeta.className = `exchange-card ${claseTipo}`;
        tarjeta.draggable = true;
        tarjeta.dataset.id = intercambio.id;

        // Cabecera de la tarjeta
        const cabecera = document.createElement("div");
        cabecera.className = "exchange-card-header";
        cabecera.textContent = intercambio.tipo === "oferta"
            ? "Oferta de intercambio"
            : "Petición de intercambio";

        // Cuerpo de la tarjeta
        const cuerpo = document.createElement("div");
        cuerpo.className = "exchange-card-body";

        const usuarioTexto = document.createElement("p");
        usuarioTexto.textContent =
            `Usuario: ${intercambio.usuarioNombre || "Usuario desconocido"}`;

        const idiomas = document.createElement("p");
        idiomas.textContent =
            `Ofrece: ${intercambio.idiomaOfrecido} | Busca: ${intercambio.idiomaBuscado}`;

        const modalidad = document.createElement("p");
        modalidad.textContent = `Modalidad: ${intercambio.modalidad}`;

        const descripcion = document.createElement("p");
        descripcion.textContent = intercambio.descripcion;

        cuerpo.append(usuarioTexto, idiomas, modalidad, descripcion);
        tarjeta.append(cabecera, cuerpo);

        // Permitir arrastrar la tarjeta
        tarjeta.addEventListener("dragstart", event => {
            event.dataTransfer.setData(
                "text/plain",
                String(intercambio.id)
            );
        });

        contenedorTarjetas.appendChild(tarjeta);
    });
}

// Mostrar los intercambios seleccionados
async function mostrarSeleccionados() {
    const seleccionados = await consultarSeleccionados();
    zonaSeleccion.innerHTML = "";

    if (seleccionados.length === 0) {
        zonaSeleccion.textContent =
            "Arrastra aquí los intercambios que te interesen.";
        return;
    }

    seleccionados.forEach(intercambio => {
        const tarjeta = document.createElement("article");
        const claseTipo = intercambio.tipo
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        tarjeta.className = `exchange-card selected-card ${claseTipo}`;

        // Cabecera
        const cabecera = document.createElement("div");
        cabecera.className = "exchange-card-header";
        cabecera.textContent = intercambio.tipo === "oferta"
            ? "Oferta de intercambio"
            : "Petición de intercambio";

        // Botón X para eliminar
        const botonEliminar = document.createElement("button");
        botonEliminar.className = "btn-quitar";
        botonEliminar.type = "button";
        botonEliminar.textContent = "×";
        botonEliminar.setAttribute(
            "aria-label",
            "Eliminar intercambio"
        );

        botonEliminar.addEventListener("click", async () => {
            await eliminarSeleccionado(intercambio.id);
            await mostrarSeleccionados();
        });

        cabecera.appendChild(botonEliminar);

        // Cuerpo
        const cuerpo = document.createElement("div");
        cuerpo.className = "exchange-card-body";

        const datos = [
            `Usuario: ${intercambio.usuarioNombre || "Usuario desconocido"}`,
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

// Configurar la zona de arrastrar y soltar
zonaSeleccion.addEventListener("dragover", event => {
    event.preventDefault();
});

zonaSeleccion.addEventListener("drop", async event => {
    event.preventDefault();

    const id = event.dataTransfer.getData("text/plain");
    if (!id) return;

    try {
        // Guardar es idempotente en el servidor (si ya existe, se actualiza).
        await guardarSeleccionado(id);
    } catch (error) {
        gestionarErrorSesion(error);
        return;
    }

    await mostrarSeleccionados();
});

// Eventos de filtros
filtroTipo.addEventListener("change", mostrarIntercambios);
ordenFecha.addEventListener("change", mostrarIntercambios);

// Arrancar el dashboard
async function iniciarDashboard() {
    try {
        const usuario = await obtenerUsuarioActivo();
        const titulo = document.getElementById("tituloIntercambios");
        if (titulo && usuario) {
            titulo.textContent = esAdmin(usuario) ? "Todos los intercambios" : "Mis intercambios";
        }

        await mostrarIntercambios();
        await mostrarSeleccionados();

        // Tiempo real: cualquier publicación o selección se refleja sin recargar.
        suscribirse(async () => {
            try {
                await mostrarIntercambios();
                await mostrarSeleccionados();
            } catch (error) {
                gestionarErrorSesion(error);
            }
        });
    } catch (error) {
        if (gestionarErrorSesion(error)) return;
        contenedorTarjetas.textContent =
            "No se han podido cargar los intercambios.";
    }
}

iniciarDashboard();
