import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CuadreControlador } from './cuadre.controlador.js';
import { esquemaParamsDelPeriodo } from './libro.esquemas-http.js';

/** El cuadre SAT contra libro exige `libro.ver`, como el libro. */
export const rutasDelCuadre =
  (controlador: CuadreControlador): FastifyPluginAsyncZod =>
  async (app) => {
    app.get('/libro-de-ventas/cuadre/:periodo', {
      schema: { tags: ['Libro de ventas'], params: esquemaParamsDelPeriodo },
      preHandler: proteger({ permiso: 'libro-de-ventas.libro.ver' }),
      handler: controlador.consultar,
    });
  };
