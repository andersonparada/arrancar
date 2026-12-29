import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { InteresesControlador } from './intereses.controlador.js';
import {
  esquemaCondonacion,
  esquemaConMotivo,
  esquemaConsultaDePactos,
  esquemaCorte,
  esquemaDocumentacion,
  esquemaEncendido,
  esquemaPacto,
  esquemaParamsConId,
  esquemaParamsDeClienteConInteres,
  esquemaParamsDeRecibo,
} from './intereses.esquemas-http.js';
import { limitesDeReportes } from './limite-de-reportes-de-cartera.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/intereses';
const P = 'cuentas-por-cobrar';

const con = (permiso: string) => proteger({ permiso: `${P}.${permiso}` });

function rutasDelEncendido(app: Aplicacion, controlador: InteresesControlador) {
  app.get(RUTA, { schema: { tags }, preHandler: con('intereses.ver'), handler: controlador.estado });
  app.post(`${RUTA}/encender`, {
    schema: { tags, body: esquemaEncendido },
    preHandler: con('intereses.activar'),
    handler: controlador.encender,
  });
  app.post(`${RUTA}/apagar`, {
    schema: { tags, body: esquemaConMotivo },
    preHandler: con('intereses.activar'),
    handler: controlador.apagar,
  });
}

function rutasDeLosPactos(app: Aplicacion, controlador: InteresesControlador) {
  const pactos = `${RUTA}/pactos`;
  app.get(pactos, {
    schema: { tags, querystring: esquemaConsultaDePactos },
    preHandler: con('intereses.ver'),
    handler: controlador.pactos,
  });
  app.post(pactos, {
    schema: { tags, body: esquemaPacto },
    preHandler: con('pactos-de-interes.crear'),
    handler: controlador.pactar,
  });
  app.post(`${pactos}/:id/terminar`, {
    schema: { tags, params: esquemaParamsConId, body: esquemaConMotivo },
    preHandler: con('pactos-de-interes.editar'),
    handler: controlador.terminar,
  });
}

function rutasDeLosArchivos(app: Aplicacion, controlador: InteresesControlador) {
  const pactos = `${RUTA}/pactos`;
  app.post(`${pactos}/archivos`, {
    schema: { tags, consumes: ['multipart/form-data'] },
    preHandler: [con('pactos-de-interes.crear'), limitarSubidas(app)],
    handler: controlador.subir,
  });
  app.get(`${pactos}/:id/archivo`, {
    schema: { tags, params: esquemaParamsConId },
    preHandler: con('intereses.ver'),
    handler: controlador.abrir,
  });
}

function rutasDelCalculo(app: Aplicacion, controlador: InteresesControlador) {
  app.get(`${RUTA}/clientes/:clienteId`, {
    schema: { tags, params: esquemaParamsDeClienteConInteres, querystring: esquemaCorte },
    preHandler: con('intereses.ver'),
    handler: controlador.calcular,
  });
  app.post(`${RUTA}/documentar`, {
    schema: { tags, body: esquemaDocumentacion },
    preHandler: con('intereses.documentar'),
    handler: controlador.documentar,
  });
  app.post(`${RUTA}/condonar`, {
    schema: { tags, body: esquemaCondonacion },
    preHandler: con('intereses.condonar'),
    handler: controlador.condonar,
  });
  app.get(`${RUTA}/recibos/:cobroId`, {
    schema: { tags, params: esquemaParamsDeRecibo },
    // El caso de uso exige poder ver o emitir recibos: cobrar en la oficina, en la caja o en el mostrador.
    preHandler: proteger({ modulo: P }),
    handler: controlador.reserva,
  });
}

/** El interés por mora: encendido, pactos, cálculo, cobro con documento, condonación y lo corrido sin documentar. */
export function rutasDeIntereses(
  controlador: InteresesControlador,
  excel: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDelEncendido(app, controlador);
    rutasDeLosPactos(app, controlador);
    rutasDeLosArchivos(app, controlador);
    rutasDelCalculo(app, controlador);
    const limites = limitesDeReportes(app, 'de-intereses');
    app.get(`${RUTA}/corridos`, {
      schema: { tags, querystring: esquemaCorte },
      preHandler: [con('intereses.ver'), limites.consultas],
      handler: controlador.corridos,
    });
    rutasDeIntercambio(app, {
      ...{ ruta: `${RUTA}/corridos`, archivo: 'intereses-corridos', intercambio: excel, filtro: esquemaCorte },
      permisos: { exportar: `${P}.intereses.exportar` },
      guardiasDeExportar: [limites.exportaciones],
      fechaDelNombre: (consulta) => (typeof consulta.hasta === 'string' ? consulta.hasta : undefined),
    });
  };
}
