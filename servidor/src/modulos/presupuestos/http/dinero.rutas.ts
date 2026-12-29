import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AjustarImpuesto, VolverAlCalculado } from '../aplicacion/casos-uso/dinero/ajustar-impuesto.js';
import type { ConsultarDinero } from '../aplicacion/casos-uso/dinero/consultar-dinero.js';
import type { ExportarDinero } from '../aplicacion/casos-uso/dinero/exportar-dinero.js';
import type { DeshacerMarca } from '../aplicacion/casos-uso/dinero/deshacer-marca.js';
import type { MarcarPrevisto } from '../aplicacion/casos-uso/dinero/marcar-previsto.js';
import type { QuitarAtrasados } from '../aplicacion/casos-uso/dinero/quitar-atrasados.js';
import {
  esquemaConsultaDeDinero,
  esquemaImpuesto,
  esquemaLlaveDeImpuesto,
  esquemaMarca,
  esquemaParamsMarca,
  esquemaQuitarAtrasados,
} from './dinero.esquemas-http.js';
import { enviarExcel } from './enviar-excel.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

export interface CasosDeUsoDeDinero {
  consultar: ConsultarDinero;
  exportar: ExportarDinero;
  marcar: MarcarPrevisto;
  quitarAtrasados: QuitarAtrasados;
  deshacer: DeshacerMarca;
  ajustar: AjustarImpuesto;
  volver: VolverAlCalculado;
}

const etiquetas = ['Presupuestos'];
const RUTA = '/presupuestos/dinero';

const permisosDe = (solicitud: FastifyRequest) => contextoDe(solicitud).permisos;

/** Marcar y cambiar impuestos exige, además, ver el dinero: las respuestas y los errores traen montos. */
const paraEditar = () =>
  proteger({
    permiso: 'presupuestos.dinero.editar',
    ademas: { permiso: 'presupuestos.dinero.ver', mensaje: 'Para esto también necesita «Ver el dinero por mes».' },
  });

function rutasDeMarcas(app: Aplicacion, casos: CasosDeUsoDeDinero) {
  const opciones = { preHandler: paraEditar() };
  app.post(
    `${RUTA}/marcas`,
    { ...opciones, schema: { tags: etiquetas, body: esquemaMarca } },
    async (solicitud, respuesta) => {
      const marca = { solicitud: solicitud.body, permisos: permisosDe(solicitud) };
      await casos.marcar.ejecutar(operadorDe(solicitud), marca);
      return respuesta.status(204).send();
    },
  );
  app.post(
    `${RUTA}/marcas/quitar-atrasados`,
    { ...opciones, schema: { tags: etiquetas, body: esquemaQuitarAtrasados } },
    (solicitud) =>
      casos.quitarAtrasados.ejecutar(operadorDe(solicitud), {
        lista: solicitud.body.lista,
        permisos: permisosDe(solicitud),
      }),
  );
}

function rutaDeDeshacer(app: Aplicacion, casos: CasosDeUsoDeDinero) {
  app.delete(
    `${RUTA}/marcas/:marcaId`,
    { preHandler: paraEditar(), schema: { tags: etiquetas, params: esquemaParamsMarca } },
    async (solicitud, respuesta) => {
      await casos.deshacer.ejecutar(operadorDe(solicitud), solicitud.params.marcaId);
      return respuesta.status(204).send();
    },
  );
}

function rutasDeImpuestos(app: Aplicacion, casos: CasosDeUsoDeDinero) {
  app.put(
    `${RUTA}/impuestos`,
    { preHandler: paraEditar(), schema: { tags: etiquetas, body: esquemaImpuesto } },
    async (solicitud, respuesta) => {
      await casos.ajustar.ejecutar(operadorDe(solicitud), solicitud.body as z.infer<typeof esquemaImpuesto>);
      return respuesta.status(204).send();
    },
  );
  app.delete(
    `${RUTA}/impuestos`,
    { preHandler: paraEditar(), schema: { tags: etiquetas, querystring: esquemaLlaveDeImpuesto } },
    async (solicitud, respuesta) => {
      await casos.volver.ejecutar(operadorDe(solicitud), solicitud.query);
      return respuesta.status(204).send();
    },
  );
}

/** Llevarse el dinero por mes pide, además de exportar, poder verlo. */
function rutaDeExportar(app: Aplicacion, casos: CasosDeUsoDeDinero) {
  app.get(
    `${RUTA}/exportar`,
    {
      preHandler: proteger({
        permiso: 'presupuestos.dinero.exportar',
        ademas: { permiso: 'presupuestos.dinero.ver', mensaje: 'Para esto también necesita «Ver el dinero por mes».' },
      }),
      schema: { tags: etiquetas, querystring: esquemaConsultaDeDinero },
    },
    async (solicitud, respuesta) => {
      const consulta = { meses: solicitud.query.meses, permisos: permisosDe(solicitud) };
      const libro = await casos.exportar.ejecutar(operadorDe(solicitud), consulta);
      return enviarExcel(respuesta, 'dinero-por-mes', libro);
    },
  );
}

export function rutasDelDinero(casos: CasosDeUsoDeDinero): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      RUTA,
      {
        preHandler: proteger({ permiso: 'presupuestos.dinero.ver' }),
        schema: { tags: etiquetas, querystring: esquemaConsultaDeDinero },
      },
      (solicitud) =>
        casos.consultar.ejecutar(operadorDe(solicitud), {
          meses: solicitud.query.meses,
          permisos: permisosDe(solicitud),
        }),
    );
    rutaDeExportar(app, casos);
    rutasDeMarcas(app, casos);
    rutaDeDeshacer(app, casos);
    rutasDeImpuestos(app, casos);
  };
}
