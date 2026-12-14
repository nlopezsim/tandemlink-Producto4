
/**
 * Gestión de la navegación y de la sesión de usuario de TandemLink.
 *
 * La información del usuario y el cierre de sesión se gestionan
 * mediante GraphQL y las sesiones del servidor Express.
 */

// Consultar el usuario autenticado en el servidor.
export async function mostrarUsuarioActivo() {
    const elemento = document.getElementById("usuarioActivo");
    const botonCerrarSesion = document.getElementById("cerrarSesion");

    try {
        const respuesta = await fetch("/graphql", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                query: `
                    query {
                        sesionActual {
                            id
                            nombre
                            email
                            rol
                        }
                    }
                `
            })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok || resultado.errors) {
            throw new Error("No se ha podido consultar la sesión.");
        }

        const usuario = resultado.data?.sesionActual;

        if (elemento) {
            elemento.textContent = usuario
                ? usuario.nombre
                : "-no login-";
        }

        if (botonCerrarSesion) {
            botonCerrarSesion.hidden = !usuario;
        }

        return usuario;

    } catch (error) {
        console.error("Error al consultar la sesión:", error);

        if (elemento) {
            elemento.textContent = "-no login-";
        }

        if (botonCerrarSesion) {
            botonCerrarSesion.hidden = true;
        }

        return null;
    }
}

// Cerrar la sesión del usuario en el servidor.
export function gestionarCierreSesion() {
    const boton = document.getElementById("cerrarSesion");

    if (boton) {
        boton.addEventListener("click", async function () {
            boton.disabled = true;

            try {
                const respuesta = await fetch("/graphql", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "same-origin",
                    body: JSON.stringify({
                        query: `
                            mutation {
                                cerrarSesion
                            }
                        `
                    })
                });

                const resultado = await respuesta.json();

                if (!respuesta.ok || resultado.errors ||
                    !resultado.data?.cerrarSesion) {
                    throw new Error("No se ha podido cerrar la sesión.");
                }

                window.location.href = "login.html";

            } catch (error) {
                console.error("Error al cerrar sesión:", error);
                alert("No se ha podido cerrar la sesión. Inténtalo de nuevo.");
                boton.disabled = false;
            }
        });
    }
}

// Ejecutar las funciones al cargar la página.
document.addEventListener("DOMContentLoaded", function () {
    mostrarUsuarioActivo();
    gestionarCierreSesion();
});
