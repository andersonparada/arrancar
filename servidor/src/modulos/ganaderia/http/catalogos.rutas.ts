import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ObtenerCatalogosDeGanaderia } from '../aplicacion/casos-uso/catalogos/obtener-catalogos.js';

const PERMISOS_DE_ESTABLECIMIENTOS = ['ganaderia.establecimientos.crear', 'ganaderia.establecimientos.editar'];
const PERMISOS_DE_PRODUCTOS = ['ganaderia.productos-sanitarios.crear', 'ganaderia.productos-sanitarios.editar'];

const tieneAlguno = (solicitud: FastifyRequest, permisos: string[]) =>
  permisos.some((permiso) => solicitud.contexto?.permisos?.has(permiso));

/**
 * `GET /ganaderia/catalogos`: las fincas y los terceros para el establecimiento, y los artículos para el producto
 * sanitario, sin pedir los permisos de Empresas, Terceros ni Inventarios. Cada lista exige poder crear o editar
 * lo que la usa.
 */
export function rutasDeCatalogos(obtener: ObtenerCatalogosDeGanaderia): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/ganaderia/catalogos', {
      schema: { tags: ['Ganadería'] },
      handler: (solicitud) => {
        const pedidas = {
          establecimientos: tieneAlguno(solicitud, PERMISOS_DE_ESTABLECIMIENTOS),
          productosSanitarios: tieneAlguno(solicitud, PERMISOS_DE_PRODUCTOS),
        };
        if (!pedidas.establecimientos && !pedidas.productosSanitarios) throw new AccesoDenegado();
        return obtener.ejecutar(operadorDe(solicitud), pedidas);
      },
      preHandler: proteger({ modulo: 'ganaderia' }),
    });
  };
}
