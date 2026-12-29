import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DibujosControlador } from './dibujos.controlador.js';
import {
  esquemaAnulacionDeDibujo,
  esquemaConsultaDePlano,
  esquemaDibujo,
  esquemaParamsDeParcelaDibujo,
  esquemaParamsDibujo,
} from './dibujos.esquemas-http.js';

const etiquetas = ['Parcelas'];
/** 2,000 vértices con sus esquinas caben de sobra. */
const LIMITE_DE_CUERPO = 640 * 1024;
const GUARDADOS_POR_MINUTO = 20;
/** El plano compara figuras: es la lectura que más calcula. */
const PLANOS_POR_MINUTO = 10;

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Por usuario, para una operación que cuesta. */
const porMinuto = (app: Aplicacion, max: number, nombre: string) =>
  app.rateLimit({
    max,
    timeWindow: '1 minute',
    keyGenerator: (solicitud: FastifyRequest) => `${nombre}:${contextoDe(solicitud).usuario.id}`,
  });

function rutasDeEscritura(app: Aplicacion, controlador: DibujosControlador) {
  const crear = proteger({ permiso: 'parcelas.dibujos.crear' });
  const limite = porMinuto(app, GUARDADOS_POR_MINUTO, 'dibujar');
  app.post('/parcelas/parcelas/:parcelaId/dibujos', {
    bodyLimit: LIMITE_DE_CUERPO,
    schema: { tags: etiquetas, params: esquemaParamsDeParcelaDibujo, body: esquemaDibujo },
    preHandler: [crear, limite],
    handler: controlador.registrar,
  });
  app.post('/parcelas/dibujos/:dibujoId/en-el-plano', {
    schema: { tags: etiquetas, params: esquemaParamsDibujo },
    preHandler: crear,
    handler: controlador.mostrarEnElPlano,
  });
  app.post('/parcelas/dibujos/:dibujoId/anular', {
    schema: { tags: etiquetas, params: esquemaParamsDibujo, body: esquemaAnulacionDeDibujo },
    preHandler: proteger({ permiso: 'parcelas.dibujos.anular' }),
    handler: controlador.anular,
  });
}

/** Las coordenadas viajan siempre en el cuerpo, nunca en la dirección. */
export function rutasDibujos(controlador: DibujosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/parcelas/parcelas/:parcelaId/dibujos', {
      schema: { tags: etiquetas, params: esquemaParamsDeParcelaDibujo },
      preHandler: proteger({ permiso: 'parcelas.parcelas.ver' }),
      handler: controlador.listar,
    });
    app.get('/parcelas/plano', {
      schema: { tags: etiquetas, querystring: esquemaConsultaDePlano },
      preHandler: [proteger({ permiso: 'parcelas.parcelas.ver' }), porMinuto(app, PLANOS_POR_MINUTO, 'plano')],
      handler: controlador.plano,
    });
    rutasDeEscritura(app, controlador);
  };
}
