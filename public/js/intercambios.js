import {
    obtenerUsuarioActivo,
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
let usuarioSesion = null;

function cancelarEdicion() {
    intercambioEnEdicion = null;
    formulario?.reset();
    if (tituloFormulario) tituloFormulario.textContent = "Publicar un intercambio";
    if (botonGuardar) botonGuardar.textContent = "Publicar intercambio";
    if (botonCancelar) botonCancelar.hidden = true;
}

async function mostrarIntercambios() {
    if (!tabla) return;
    try {
        const lista = await consultarIntercambiosBD();
        const usuarios = await consultarUsuarios();
        tabla.innerHTML = "";
        lista.forEach(intercambio => {
            const fila = document.createElement("tr");
            const usuario = typeof intercambio.usuarioId === "object"
                ? intercambio.usuarioId
                : usuarios.find(u => u.id === String(intercambio.usuarioId));
            const valores = [
                intercambio.tipo,
                usuario?.email || usuario?.nombre || "No disponible",
                `${intercambio.idiomaOfrecido} ↔ ${intercambio.idiomaBuscado}`,
                intercambio.modalidad,
                intercambio.descripcion,
                new Date(intercambio.fechaCreacion).toISOString().slice(0, 10)
            ];
            valores.forEach(valor => {
                const celda = document.createElement("td");
                celda.textContent = valor;
                fila.appendChild(celda);
            });
            const acciones = document.createElement("td");
            const propietario = usuarioSesion && (
                usuarioSesion.rol === "admin" ||
                usuarioSesion.id === String(intercambio.usuarioId?._id || intercambio.usuarioId)
            );
            if (propietario) {
                const editar = document.createElement("button");
                editar.className = "btn btn-warning btn-sm me-2";
                editar.textContent = "Editar";
                editar.onclick = () => {
                    intercambioEnEdicion = intercambio;
                    document.getElementById("tipo").value = intercambio.tipo === "petición" ? "petición" : intercambio.tipo;
                    document.getElementById("idiomaOfrecido").value = intercambio.idiomaOfrecido;
                    document.getElementById("idiomaBuscado").value = intercambio.idiomaBuscado;
                    document.getElementById("modalidad").value = intercambio.modalidad;
                    document.getElementById("descripcion").value = intercambio.descripcion;
                    tituloFormulario.textContent = "Editar intercambio";
                    botonGuardar.textContent = "Guardar cambios";
                    botonCancelar.hidden = false;
                };
                const borrar = document.createElement("button");
                borrar.className = "btn btn-danger btn-sm";
                borrar.textContent = "Eliminar";
                borrar.onclick = async () => {
                    if (!confirm("¿Quieres eliminar este intercambio?")) return;
                    await eliminarIntercambioBD(intercambio.id);
                    await mostrarIntercambios();
                };
                acciones.append(editar, borrar);
            } else {
                acciones.textContent = "Sin permisos";
            }
            fila.appendChild(acciones);
            tabla.appendChild(fila);
        });
        dibujarGrafico(lista);
    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.className = "text-danger mt-3";
    }
}

function dibujarGrafico(lista) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const ofertas = lista.filter(i => i.tipo === "oferta").length;
    const peticiones = lista.filter(i => i.tipo === "petición" || i.tipo === "peticion").length;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "18px Arial";
    ctx.fillText(`Ofertas: ${ofertas}`, 30, 40);
    ctx.fillStyle = "#198754";
    ctx.fillRect(30, 60, ofertas * 35, 30);
    ctx.fillStyle = "#20364d";
    ctx.fillText(`Peticiones: ${peticiones}`, 30, 130);
    ctx.fillStyle = "#ffc107";
    ctx.fillRect(30, 150, peticiones * 35, 30);
}

formulario?.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (!usuarioSesion) {
        mensaje.textContent = "Debes iniciar sesión.";
        mensaje.className = "text-danger mt-3";
        return;
    }
    const datos = {
        tipo: document.getElementById("tipo").value,
        idiomaOfrecido: document.getElementById("idiomaOfrecido").value.trim(),
        idiomaBuscado: document.getElementById("idiomaBuscado").value.trim(),
        modalidad: document.getElementById("modalidad").value,
        descripcion: document.getElementById("descripcion").value.trim()
    };
    try {
        if (intercambioEnEdicion) await actualizarIntercambioBD({ ...datos, id: intercambioEnEdicion.id });
        else await guardarIntercambioBD(datos);
        mensaje.textContent = intercambioEnEdicion ? "Intercambio actualizado." : "Intercambio publicado.";
        mensaje.className = "text-success mt-3";
        cancelarEdicion();
        await mostrarIntercambios();
    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.className = "text-danger mt-3";
    }
});

botonCancelar?.addEventListener("click", cancelarEdicion);

async function iniciar() {
    usuarioSesion = await obtenerUsuarioActivo();
    await mostrarIntercambios();
}

iniciar();

if (window.io) {
    window.io().on("intercambio:cambiado", mostrarIntercambios);
}
