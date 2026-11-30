import type { preHandlerAsyncHookHandler } from 'fastify';
import { RequiereLibroDeCompras } from '../dominio/errores-de-recepcion.js';

/**
 * Corta la ruta con `requiere_libro_de_compras` si Libro de compras no está activo en la cuenta (VCJ-0b). Va después
 * del permiso: quien no puede ver la ruta no se entera de qué módulos tiene la cuenta.
 */
export const exigirLibroDeCompras: preHandlerAsyncHookHandler = async (solicitud) => {
  if (!solicitud.contexto?.modulosActivos.has('libro-de-compras')) throw new RequiereLibroDeCompras();
};
