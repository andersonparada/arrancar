import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { DatosDeInsumosControlador } from './datos-de-insumos.controlador.js';
import { esquemaDatosDeInsumo, esquemaParamsDatosDeInsumo } from './datos-de-insumos.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/datos-de-insumos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'datos-de-insumos',
  permisos: { importar: 'cultivos.datos-de-insumos.importar', exportar: 'cultivos.datos-de-insumos.exportar' },
};

export function rutasDatosDeInsumos(
  controlador: DatosDeInsumosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'cultivos.datos-de-insumos.ver' }),
      handler: controlador.listar,
    });
    app.put(`${RUTA}/:articuloId`, {
      schema: { tags: etiquetas, params: esquemaParamsDatosDeInsumo, body: esquemaDatosDeInsumo },
      preHandler: proteger({ permiso: 'cultivos.datos-de-insumos.editar' }),
      handler: controlador.guardar,
    });
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
