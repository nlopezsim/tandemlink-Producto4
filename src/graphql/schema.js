/**
 * Módulo encargado de definir el esquema de la API GraphQL de TandemLink - Producto 4.
 * Declara los tipos de datos, tipos de respuesta JWT, estadísticas agregadas,
 * inputs, consultas y mutaciones.
 *
 * @module graphql/schema
 */

import { buildSchema } from 'graphql';

/**
 * Esquema de la API GraphQL de TandemLink.
 *
 * @type {import('graphql').GraphQLSchema}
 */
export const schema = buildSchema(`
    # ======================================================
    # TIPOS DE DATOS
    # ======================================================

    # Datos públicos de un usuario (nunca exponemos password).
    type Usuario {
        id: ID!
        nombre: String!
        email: String!
        rol: String!
    }

    # Respuesta de autenticación con token JWT firmado.
    type AuthPayload {
        usuario: Usuario!
        token: String!
    }

    # Datos de un intercambio lingüístico.
    type Intercambio {
        id: ID!
        tipo: String!
        usuarioId: ID!
        idiomaOfrecido: String!
        idiomaBuscado: String!
        modalidad: String!
        descripcion: String!
        fechaCreacion: String!
    }

    # Métricas obtenidas mediante el pipeline de agregación de Mongoose.
    type EstadisticaIdioma {
        _id: String!
        totalPublicaciones: Int!
        totalOnline: Int!
        totalPresencial: Int!
        totalAmbas: Int!
    }

    # ======================================================
    # TIPOS DE ENTRADA
    # ======================================================

    input UsuarioInput {
        nombre: String!
        email: String!
        password: String!
        rol: String
    }

    input UsuarioActualizarInput {
        nombre: String
        email: String
        password: String
        rol: String
    }

    input IntercambioInput {
        tipo: String!
        usuarioId: ID!
        idiomaOfrecido: String!
        idiomaBuscado: String!
        modalidad: String!
        descripcion: String!
    }

    input IntercambioActualizarInput {
        tipo: String
        usuarioId: ID
        idiomaOfrecido: String
        idiomaBuscado: String
        modalidad: String
        descripcion: String
    }

    # ======================================================
    # CONSULTAS
    # ======================================================

    type Query {
        usuarios: [Usuario!]!
        usuario(id: ID!): Usuario
        usuarioPorEmail(email: String!): Usuario

        intercambios: [Intercambio!]!
        intercambio(id: ID!): Intercambio
        estadisticasIdiomas: [EstadisticaIdioma!]!

        seleccionados: [Intercambio!]!
    }

    # ======================================================
    # MUTACIONES
    # ======================================================

    type Mutation {
        # Autenticación con emisión de token JWT
        login(email: String!, password: String!): AuthPayload!

        # CRUD de Usuarios
        crearUsuario(datos: UsuarioInput!): Usuario!
        editarUsuario(id: ID!, datos: UsuarioActualizarInput!): Usuario!
        eliminarUsuario(id: ID!): Usuario!

        # CRUD de Intercambios
        crearIntercambio(datos: IntercambioInput!): Intercambio!
        editarIntercambio(id: ID!, datos: IntercambioActualizarInput!): Intercambio!
        eliminarIntercambio(id: ID!): Intercambio!

        # Favoritos / Seleccionados
        guardarSeleccionado(id: ID!): Intercambio!
        eliminarSeleccionado(id: ID!): Intercambio!
    }
`);