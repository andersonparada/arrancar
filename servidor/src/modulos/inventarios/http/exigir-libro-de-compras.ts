import type { preHandlerAsyncHookHandler } from 'fastify';
import { RequiereLibroDeCompras } from '../dominio/errores-de-recepcion.js';

/**
 * Corta la ruta con `requiere_libro_de_compras` si Libro de compras no está activo en la cuenta (VCJ-0b). Va después
 * del permiso: quien no puede ver la ruta no se entera de qué módulos tiene la cuenta.
 *
 * Solo la lleva la consulta de la bandeja (`recepciones.ver`). Las demás rutas piden permisos que declaran
 * `requiereModulo: 'libro-de-compras'`: sin el módulo nadie los tiene y responden 403 antes de llegar aquí.
 */
export const exigirLibroDeCompras: preHandlerAsyncHookHandler = async (solicitud) => {
  if (!solicitud.contexto?.modulosActivos.has('libro-de-compras')) throw new RequiereLibroDeCompras();
};
