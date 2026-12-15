async function api(ruta, opciones = {}) {
    const respuesta = await fetch(ruta, {
        ...opciones,
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            ...opciones.headers
        }
    });
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(datos.error || `Error HTTP ${respuesta.status}`);
    return datos;
}

function conId(valor) {
    if (!valor) return valor;
    return { ...valor, id: valor.id || valor._id };
}

export async function consultarUsuarios() {
    const usuarios = await api('/api/usuarios');
    return usuarios.map(conId);
}

export async function crearUsuario(usuario) {
    return conId(await api('/api/usuarios', { method: 'POST', body: JSON.stringify(usuario) }));
}

export async function editarUsuario(usuario) {
    return conId(await api(`/api/usuarios/${usuario.id}`, { method: 'PUT', body: JSON.stringify(usuario) }));
}

export async function eliminarUsuario(id) {
    return api(`/api/usuarios/${id}`, { method: 'DELETE' });
}

export async function obtenerUsuarioActivo() {
    const sesion = await api('/api/sesion');
    return sesion.autenticado ? sesion.usuario : null;
}

export async function loguearUsuario(email, password) {
    const datos = await api('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    return datos.usuario;
}

export async function cerrarSesion() {
    return api('/api/logout', { method: 'POST', body: '{}' });
}

export async function consultarIntercambiosBD() {
    const lista = await api('/api/intercambios');
    return lista.map(intercambio => conId(intercambio));
}

export async function guardarIntercambioBD(intercambio) {
    const creado = await api('/api/intercambios', { method: 'POST', body: JSON.stringify(intercambio) });
    return conId(creado);
}

export async function actualizarIntercambioBD(intercambio) {
    const actualizado = await api(`/api/intercambios/${intercambio.id}`, { method: 'PUT', body: JSON.stringify(intercambio) });
    return conId(actualizado);
}

export async function eliminarIntercambioBD(id) {
    return api(`/api/intercambios/${id}`, { method: 'DELETE' });
}

export async function consultarSeleccionados() {
    const lista = await api('/api/seleccionados');
    return lista.map(intercambio => conId(intercambio));
}

export async function guardarSeleccionado(intercambio) {
    return api(`/api/seleccionados/${intercambio.id}`, { method: 'POST', body: '{}' });
}

export async function eliminarSeleccionado(id) {
    return api(`/api/seleccionados/${id}`, { method: 'DELETE' });
}
