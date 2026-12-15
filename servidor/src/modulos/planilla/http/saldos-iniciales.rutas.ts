import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { SaldosInicialesControlador } from './saldos-iniciales.controlador.js';
import {
  esquemaCorreccionDeSaldoInicial,
  esquemaParamsSaldoInicial,
  esquemaSaldoInicial,
} from './saldos-iniciales.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/saldos-iniciales';
const PERMISO_VER_MONTOS = 'planilla.montos.ver';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'saldos-iniciales-de-planilla',
  permisos: { importar: 'planilla.saldos-iniciales.importar', exportar: 'planilla.saldos-iniciales.exportar' },
};

/** El cuadre propio de Planilla (totales por tipo de provisión): solo se exporta. */
const TOTALES_EN_EXCEL = {
  ruta: `${RUTA}/totales`,
  archivo: 'totales-de-saldos-iniciales-de-planilla',
  permisos: { exportar: 'planilla.saldos-iniciales.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsSaldoInicial };

/** Todo en un saldo inicial es dinero o acumulado de dinero: cada ruta pide, además de su permiso, ver montos. */
async function exigirVerMontos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS)) {
    throw new AccesoDenegado('Para ver o cargar saldos iniciales de planilla necesita el permiso de ver montos.');
  }
}

/** La guardia de ver montos va al final de la cadena: sin sesión o sin el permiso del recurso sigue siendo 401 o 403. */
function exigirMontosEnTodas(app: Aplicacion) {
  app.addHook('onRoute', (ruta) => {
    ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontos];
  });
}

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: SaldosInicialesControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaSaldoInicial },
    preHandler: proteger({ permiso: 'planilla.saldos-iniciales.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:saldoId`, {
    schema: { ...conId, body: esquemaCorreccionDeSaldoInicial },
    preHandler: proteger({ permiso: 'planilla.saldos-iniciales.editar' }),
    handler: controlador.corregir,
  });
  app.delete(`${RUTA}/:saldoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.saldos-iniciales.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasSaldosIniciales(
  controlador: SaldosInicialesControlador,
  intercambios: { saldos: OpcionesDeIntercambio['intercambio']; totales: OpcionesDeIntercambio['intercambio'] },
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.saldos-iniciales.ver' });

    exigirMontosEnTodas(app);
    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/personas`, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'planilla.saldos-iniciales.crear' }),
      handler: controlador.personas,
    });
    app.get(`${RUTA}/totales`, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.totales });
    rutasDeIntercambio(app, { ...TOTALES_EN_EXCEL, intercambio: intercambios.totales });
    app.get(`${RUTA}/:saldoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio: intercambios.saldos });
  };
}
