
/**
 * Gestión del inicio de sesión de TandemLink.
 *
 * La autenticación se realiza mediante GraphQL y sesiones
 * gestionadas por el servidor Express.
 */

// Gestionar el formulario de inicio de sesión.
const formularioLogin = document.getElementById("formularioLogin");

if (formularioLogin) {
    formularioLogin.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const mensaje = document.getElementById("mensajeLogin");

        mensaje.textContent = "Comprobando credenciales...";
        mensaje.className = "text-muted mt-3";

        try {
            const respuesta = await fetch("/graphql", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    query: `
                        mutation IniciarSesion($email: String!, $password: String!) {
                            iniciarSesion(email: $email, password: $password) {
                                id
                                nombre
                                email
                                rol
                            }
                        }
                    `,
                    variables: {
                        email: email,
                        password: password
                    }
                })
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok || resultado.errors) {
                throw new Error(
                    resultado.errors?.[0]?.message ||
                    "No se ha podido iniciar sesión."
                );
            }

            const usuario = resultado.data?.iniciarSesion;

            if (!usuario) {
                throw new Error("No se han recibido los datos del usuario.");
            }

            mensaje.textContent = `¡Bienvenido/a, ${usuario.nombre}!`;
            mensaje.className = "text-success mt-3";

            // Redirigir al panel principal.
            setTimeout(() => {
                window.location.href = "index.html";
            }, 1000);

        } catch (error) {
            console.error("Error en el inicio de sesión:", error);

            mensaje.textContent =
                error.message === "Failed to fetch"
                    ? "No se ha podido conectar con el servidor."
                    : error.message;

            mensaje.className = "text-danger mt-3";
        }
    });
}
