import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaAnulacion } from './compras.esquemas-http.js';
import { esquemaParamsLote } from './lotes.esquemas-http.js';
import type { MovimientosDeLoteControlador } from './movimientos-de-lote.controlador.js';
import {
  esquemaEntrada,
  esquemaMuertes,
  esquemaParamsMovimiento,
  esquemaPaso,
} from './movimientos-de-lote.esquemas-http.js';

type App = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/lotes/:loteId';
const delLote = { tags: etiquetas, params: esquemaParamsLote };

function rutasDeAnotar(app: App, controlador: MovimientosDeLoteControlador): void {
  app.post(`${RUTA}/entradas`, {
    schema: { ...delLote, body: esquemaEntrada },
    preHandler: proteger({ permiso: 'ganaderia.animales.crear' }),
    handler: controlador.entrada,
  });
  app.post(`${RUTA}/muertes`, {
    schema: { ...delLote, body: esquemaMuertes },
    preHandler: proteger({ permiso: 'ganaderia.muertes.crear' }),
    handler: controlador.muertes,
  });
  app.post(`${RUTA}/pasos`, {
    schema: { ...delLote, body: esquemaPaso },
    preHandler: proteger({ permiso: 'ganaderia.lotes.editar' }),
    handler: controlador.paso,
  });
}

/** El libro de cabezas de los lotes: verlo es ver el lote; cada anotación exige el permiso de su acción. */
export function rutasMovimientosDeLote(controlador: MovimientosDeLoteControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/movimientos`, {
      schema: delLote,
      preHandler: proteger({ permiso: 'ganaderia.lotes.ver' }),
      handler: controlador.listar,
    });
    rutasDeAnotar(app, controlador);
    app.post('/ganaderia/movimientos-de-lote/:movimientoId/anulacion', {
      schema: { tags: etiquetas, params: esquemaParamsMovimiento, body: esquemaAnulacion },
      preHandler: proteger({ permiso: 'ganaderia.lotes.anular' }),
      handler: controlador.anular,
    });
  };
}
