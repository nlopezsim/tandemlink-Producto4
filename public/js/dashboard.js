import {
    consultarUsuarios,
    consultarIntercambiosBD,
    consultarSeleccionados,
    guardarSeleccionado,
    eliminarSeleccionado
} from "./almacenaje.js";

const contenedorTarjetas = document.getElementById("tarjetasIntercambios");
const zonaSeleccion = document.getElementById("zonaSeleccion");
const filtroTipo = document.getElementById("filtroTipo");
const ordenFecha = document.getElementById("ordenFecha");

async function mostrarIntercambios() {
    let [lista, usuarios] = await Promise.all([
        consultarIntercambiosBD(),
        consultarUsuarios()
    ]);

    const tipoSeleccionado = filtroTipo.value;
    const ordenSeleccionado = ordenFecha.value;

    if (tipoSeleccionado !== "todos") {
        lista = lista.filter(intercambio => intercambio.tipo === tipoSeleccionado);
    }

    lista.sort((a, b) => {
        const fechaA = new Date(a.fechaCreacion);
        const fechaB = new Date(b.fechaCreacion);
        return ordenSeleccionado === "antiguos" ? fechaA - fechaB : fechaB - fechaA;
    });

    contenedorTarjetas.innerHTML = "";

    if (lista.length === 0) {
        contenedorTarjetas.textContent = "No hay intercambios disponibles.";
        return;
    }

    lista.forEach(intercambio => {
        const usuario = usuarios.find(u => Number(u.id) === Number(intercambio.usuarioId));

        const tarjeta = document.createElement("article");
        const claseTipo = intercambio.tipo
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        tarjeta.className = `exchange-card ${claseTipo}`;
        tarjeta.draggable = true;
        tarjeta.dataset.id = intercambio.id;

        const cabecera = document.createElement("div");
        cabecera.className = "exchange-card-header";
        cabecera.textContent = intercambio.tipo === "oferta"
            ? "Oferta de intercambio"
            : "Petición de intercambio";

        const cuerpo = document.createElement("div");
        cuerpo.className = "exchange-card-body";

        const usuarioTexto = document.createElement("p");
        usuarioTexto.textContent = `Usuario: ${usuario?.nombre || "Usuario desconocido"}`;

        const idiomas = document.createElement("p");
        idiomas.textContent = `Ofrece: ${intercambio.idiomaOfrecido} | Busca: ${intercambio.idiomaBuscado}`;

        const modalidad = document.createElement("p");
        modalidad.textContent = `Modalidad: ${intercambio.modalidad}`;

        const descripcion = document.createElement("p");
        descripcion.textContent = intercambio.descripcion;

        cuerpo.append(usuarioTexto, idiomas, modalidad, descripcion);
        tarjeta.append(cabecera, cuerpo);

        tarjeta.addEventListener("dragstart", event => {
            event.dataTransfer.setData("text/plain", String(intercambio.id));
        });

        contenedorTarjetas.appendChild(tarjeta);
    });
}

async function mostrarSeleccionados() {
    const [seleccionados, usuarios] = await Promise.all([
        consultarSeleccionados(),
        consultarUsuarios()
    ]);

    zonaSeleccion.innerHTML = "";

    if (seleccionados.length === 0) {
        zonaSeleccion.textContent = "Arrastra aquí los intercambios que te interesen.";
        return;
    }

    seleccionados.forEach(intercambio => {
        const usuario = usuarios.find(u => Number(u.id) === Number(intercambio.usuarioId));

        const tarjeta = document.createElement("article");
        const claseTipo = intercambio.tipo
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        tarjeta.className = `exchange-card selected-card ${claseTipo}`;

        const cabecera = document.createElement("div");
        cabecera.className = "exchange-card-header";
        cabecera.textContent = intercambio.tipo === "oferta"
            ? "Oferta de intercambio"
            : "Petición de intercambio";

        const botonEliminar = document.createElement("button");
        botonEliminar.className = "btn-quitar";
        botonEliminar.type = "button";
        botonEliminar.textContent = "×";
        botonEliminar.setAttribute("aria-label", "Eliminar intercambio");

        botonEliminar.addEventListener("click", async () => {
            try {
                await eliminarSeleccionado(intercambio.id);
                await mostrarSeleccionados();
            } catch (error) {
                alert(error.message);
            }
        });

        cabecera.appendChild(botonEliminar);

        const cuerpo = document.createElement("div");
        cuerpo.className = "exchange-card-body";

        const datos = [
            `Usuario: ${usuario?.nombre || "Usuario desconocido"}`,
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

zonaSeleccion.addEventListener("dragover", event => {
    event.preventDefault();
});

zonaSeleccion.addEventListener("drop", async event => {
    event.preventDefault();

    const id = Number(event.dataTransfer.getData("text/plain"));
    if (!id) return;

    try {
        await guardarSeleccionado(id);
        await mostrarSeleccionados();
    } catch (error) {
        alert(error.message);
    }
});

filtroTipo.addEventListener("change", mostrarIntercambios);
ordenFecha.addEventListener("change", mostrarIntercambios);

async function iniciarDashboard() {
    try {
        await mostrarIntercambios();
        await mostrarSeleccionados();
    } catch (error) {
        console.error("Error al cargar el dashboard:", error);
        contenedorTarjetas.textContent = "No se han podido cargar los intercambios.";
    }
}

iniciarDashboard();

// Sincronización en tiempo real mediante WebSockets (Socket.IO PUB/SUB)
if (typeof io !== "undefined") {
    const socket = io();
    socket.emit("suscribirCanal", "canal_intercambios");
    socket.emit("suscribirCanal", "canal_seleccionados");

    socket.on("intercambiosActualizados", () => {
        mostrarIntercambios();
    });

    socket.on("seleccionadosActualizados", () => {
        mostrarSeleccionados();
    });
}