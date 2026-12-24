import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { PERMISO_VER_EMBARGOS, type DescuentosControlador } from './descuentos.controlador.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';
import {
  esquemaAnticipo,
  esquemaAnulacionDeDescuento,
  esquemaConsultaDeDescuentos,
  esquemaDescuento,
  esquemaEdicionDeDescuento,
  esquemaMotivoDeDescuento,
  esquemaParamsDeCondonacion,
  esquemaPagoDeAnticipo,
  esquemaParamsDescuento,
  esquemaPlanDeAnticipo,
  esquemaTerminacionDeDescuento,
} from './descuentos.esquemas-http.js';

const etiquetas = ['Planilla'];
const RUTA = '/planilla/descuentos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'descuentos',
  permisos: { importar: 'planilla.descuentos.importar', exportar: 'planilla.descuentos.exportar' },
};
const conId = { tags: etiquetas, params: esquemaParamsDescuento };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/**
 * El Excel lleva los montos y los embargos (juzgado y expediente): bajar la plantilla, exportar e importar piden además
 * `planilla.montos.ver` y `planilla.embargos.ver`. La guardia va al final de la cadena de la ruta (`onRoute`).
 */
function exigirMontosYEmbargosParaElExcel(app: Aplicacion): void {
  app.addHook('onRoute', (ruta) => {
    if (!/\/(exportar|plantilla|importar)$/.test(ruta.url)) return;
    ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontosYEmbargos];
  });
}

async function exigirVerMontosYEmbargos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  const { permisos } = contextoDe(solicitud);
  if (!permisos.has(PERMISO_VER_MONTOS) || !permisos.has(PERMISO_VER_EMBARGOS)) {
    throw new AccesoDenegado(
      'Para llevar los descuentos a Excel o traerlos necesita los permisos de ver montos y ver embargos.',
    );
  }
}

/** Cada acción exige su permiso; un anticipo además se paga, y quien lo registra ve montos (lo revisa el caso de uso). */
export function rutasDeDescuentos(
  controlador: DescuentosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    exigirMontosYEmbargosParaElExcel(app);
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
    rutasDeCierre(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
    rutasDeAnticipos(app, controlador);
  };
}

function rutasDeLectura(app: Aplicacion, controlador: DescuentosControlador): void {
  const ver = proteger({ permiso: 'planilla.descuentos.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDeDescuentos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/conceptos-elegibles`, {
    schema: { tags: etiquetas },
    preHandler: ver,
    handler: controlador.conceptosElegibles,
  });
  app.get(`${RUTA}/:descuentoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
}

function rutasDeEscritura(app: Aplicacion, controlador: DescuentosControlador): void {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:descuentoId`, {
    schema: { ...conId, body: esquemaEdicionDeDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.editar' }),
    handler: controlador.editar,
  });
}

function rutasDeCierre(app: Aplicacion, controlador: DescuentosControlador): void {
  app.post(`${RUTA}/:descuentoId/terminar`, {
    schema: { ...conId, body: esquemaTerminacionDeDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.editar' }),
    handler: controlador.terminar,
  });
  app.post(`${RUTA}/:descuentoId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDeDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.anular' }),
    handler: controlador.anular,
  });
  rutasDeCondonaciones(app, controlador);
}

function rutasDeCondonaciones(app: Aplicacion, controlador: DescuentosControlador): void {
  app.get(`${RUTA}/:descuentoId/condonaciones`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.descuentos.ver' }),
    handler: controlador.condonaciones,
  });
  app.post(`${RUTA}/:descuentoId/condonaciones/:condonacionId/anular`, {
    schema: { tags: etiquetas, params: esquemaParamsDeCondonacion, body: esquemaMotivoDeDescuento },
    preHandler: proteger({ permiso: 'planilla.anticipos.condonar' }),
    handler: controlador.anularCondonacion,
  });
}

/**
 * Registrar, ver el plan y pagar un anticipo. El plan previsualiza el registro, que exige `planilla.anticipos.pagar`; ver
 * montos lo revisa el caso de uso.
 */
function rutasDeAnticipos(app: Aplicacion, controlador: DescuentosControlador): void {
  app.post('/planilla/anticipos', {
    schema: { tags: etiquetas, body: esquemaAnticipo },
    preHandler: proteger({ permiso: 'planilla.anticipos.pagar' }),
    handler: controlador.anticipo,
  });
  app.post('/planilla/anticipos/plan', {
    schema: { tags: etiquetas, body: esquemaPlanDeAnticipo },
    preHandler: proteger({ permiso: 'planilla.anticipos.pagar' }),
    handler: controlador.plan,
  });
  app.post('/planilla/anticipos/:descuentoId/pagar', {
    schema: { tags: etiquetas, params: esquemaParamsDescuento, body: esquemaPagoDeAnticipo },
    preHandler: proteger({ permiso: 'planilla.anticipos.pagar' }),
    handler: controlador.pagarAnticipo,
  });
}
