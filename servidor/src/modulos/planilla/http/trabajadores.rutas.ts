import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { esquemaTerminacion, esquemaTerminacionEnLote } from './trabajadores.esquemas-de-terminacion.js';
import { limitarTerminaciones } from './limite-de-terminaciones.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';
import type { TrabajadoresControlador } from './trabajadores.controlador.js';
import {
  esquemaAfiliacion,
  esquemaAltaRapida,
  esquemaCompletar,
  esquemaCondicion,
  esquemaCondicionSinFecha,
  esquemaConsultaDeTrabajadores,
  esquemaEdicionDeTrabajador,
  esquemaParamsCondicion,
  esquemaParamsTrabajador,
  esquemaReingreso,
  esquemaTrabajadorNuevo,
} from './trabajadores.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/trabajadores';
const conId = { tags: etiquetas, params: esquemaParamsTrabajador };
const permiso = (accion: string) => proteger({ permiso: `planilla.trabajadores.${accion}` });

/** La ficha: ver, crear, editar y eliminar, cada acción con su permiso. */
function rutasDeLaFicha(app: Aplicacion, controlador: TrabajadoresControlador) {
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDeTrabajadores },
    preHandler: permiso('ver'),
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:trabajadorId`, { schema: conId, preHandler: permiso('ver'), handler: controlador.obtener });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaTrabajadorNuevo },
    preHandler: permiso('crear'),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:trabajadorId`, {
    schema: { ...conId, body: esquemaEdicionDeTrabajador },
    preHandler: permiso('editar'),
    handler: controlador.editar,
  });
  app.delete(`${RUTA}/:trabajadorId`, {
    schema: conId,
    preHandler: [permiso('eliminar'), limitarTerminaciones(app)],
    handler: controlador.eliminar,
  });
}

/** El alta rápida, la afiliación al IGSS y completar lo que faltó. */
function rutasDeAltaYAfiliacion(app: Aplicacion, controlador: TrabajadoresControlador) {
  app.post(`${RUTA}/alta-rapida`, {
    schema: { tags: etiquetas, body: esquemaAltaRapida },
    preHandler: permiso('crear'),
    handler: controlador.altaRapida,
  });
  app.put(`${RUTA}/:trabajadorId/completar`, {
    schema: { ...conId, body: esquemaCompletar },
    preHandler: permiso('editar'),
    handler: controlador.completar,
  });
  app.put(`${RUTA}/:trabajadorId/afiliacion`, {
    schema: { ...conId, body: esquemaAfiliacion },
    preHandler: permiso('editar'),
    handler: controlador.afiliacion,
  });
}

/** Terminar, anular la terminación y reingresar: mueven la relación laboral. */
function rutasDeLaRelacion(app: Aplicacion, controlador: TrabajadoresControlador) {
  app.post(`${RUTA}/:trabajadorId/terminar`, {
    schema: { ...conId, body: esquemaTerminacion },
    preHandler: [permiso('editar'), limitarTerminaciones(app)],
    handler: controlador.terminar,
  });
  app.post(`${RUTA}/terminar-en-lote`, {
    schema: { tags: etiquetas, body: esquemaTerminacionEnLote },
    preHandler: [permiso('editar'), limitarTerminaciones(app)],
    handler: controlador.terminarEnLote,
  });
  app.post(`${RUTA}/:trabajadorId/anular-terminacion`, {
    schema: conId,
    preHandler: permiso('editar'),
    handler: controlador.anularTerminacion,
  });
  app.post(`${RUTA}/:trabajadorId/relaciones`, {
    schema: { ...conId, body: esquemaReingreso },
    preHandler: permiso('editar'),
    handler: controlador.reingresar,
  });
}

/** Las condiciones: la nueva desde una fecha, la corrección sin recibos y la baja de la última. */
function rutasDeLasCondiciones(app: Aplicacion, controlador: TrabajadoresControlador) {
  const conCondicion = { tags: etiquetas, params: esquemaParamsCondicion };
  app.post(`${RUTA}/:trabajadorId/condiciones`, {
    schema: { ...conId, body: esquemaCondicion },
    preHandler: permiso('editar'),
    handler: controlador.crearCondicion,
  });
  app.put('/planilla/condiciones/:condicionId', {
    schema: { ...conCondicion, body: esquemaCondicionSinFecha },
    preHandler: permiso('editar'),
    handler: controlador.corregirCondicion,
  });
  app.delete('/planilla/condiciones/:condicionId', {
    schema: conCondicion,
    preHandler: permiso('editar'),
    handler: controlador.eliminarCondicion,
  });
}

const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'trabajadores',
  permisos: { importar: 'planilla.trabajadores.importar', exportar: 'planilla.trabajadores.exportar' },
};

/** El Excel que se baja lleva el salario de cada persona: exportar pide además `planilla.montos.ver` (S9). */
function exigirMontosAlExportar(app: Aplicacion) {
  app.addHook('onRoute', (ruta) => {
    if (!ruta.url.endsWith('/exportar')) return;
    ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontos];
  });
}

async function exigirVerMontos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS)) {
    throw new AccesoDenegado('Para llevar los trabajadores a Excel necesita el permiso de ver montos de la planilla.');
  }
}

export function rutasTrabajadores(
  controlador: TrabajadoresControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    exigirMontosAlExportar(app);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
    rutasDeAltaYAfiliacion(app, controlador);
    rutasDeLaFicha(app, controlador);
    rutasDeLaRelacion(app, controlador);
    rutasDeLasCondiciones(app, controlador);
  };
}
