import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { UsosControlador } from './usos.controlador.js';
import { esquemaCierreDeUso, esquemaParamsDeParcelaUso, esquemaParamsUso, esquemaUso } from './usos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Parcelas'];

/** Abrir y cerrar van con `usos.crear`; quitar un período cargado por error, con `usos.eliminar`. */
function rutasDeEscritura(app: Aplicacion, controlador: UsosControlador) {
  const crear = proteger({ permiso: 'parcelas.usos.crear' });

  app.post('/parcelas/parcelas/:parcelaId/usos', {
    schema: { tags: etiquetas, params: esquemaParamsDeParcelaUso, body: esquemaUso },
    preHandler: crear,
    handler: controlador.abrir,
  });
  app.post('/parcelas/usos/:usoId/cerrar', {
    schema: { tags: etiquetas, params: esquemaParamsUso, body: esquemaCierreDeUso },
    preHandler: crear,
    handler: controlador.cerrar,
  });
  app.delete('/parcelas/usos/:usoId', {
    schema: { tags: etiquetas, params: esquemaParamsUso },
    preHandler: proteger({ permiso: 'parcelas.usos.eliminar' }),
    handler: controlador.eliminar,
  });
}

/**
 * Los usos se ven con la ficha de la parcela (`parcelas.parcelas.ver`); aquí se abren, cierran y eliminan, y se
 * importan los históricos. Las rutas fijas del Excel van antes que las de `:usoId`.
 */
export function rutasUsos(
  controlador: UsosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeIntercambio(app, {
      ruta: '/parcelas/usos',
      archivo: 'usos-de-parcelas',
      permisos: { importar: 'parcelas.usos.importar' },
      intercambio,
    });
    rutasDeEscritura(app, controlador);
  };
}
