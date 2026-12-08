import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { NumeracionesControlador } from './numeraciones.controlador.js';
import {
  esquemaCambioDeNumeracion,
  esquemaNumeracionNueva,
  esquemaNumeroInicial,
  esquemaParamsNumeracion,
  esquemaReemplazoDeNumeracion,
} from './numeraciones.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/numeraciones';
/** Las numeraciones solo se exportan: una importación masiva podría crear prefijos que luego se imprimen (NC-P6). */
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'numeraciones-de-control',
  permisos: { exportar: 'cuentas-por-cobrar.numeraciones.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsNumeracion };
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.numeraciones.${accion}` });

/** Crear, cambiar y reemplazar; reemplazar pide crear y editar, porque hace las dos cosas. */
function rutasDeCambio(app: Aplicacion, controlador: NumeracionesControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaNumeracionNueva },
    preHandler: permiso('crear'),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:numeracionId`, {
    schema: { ...conId, body: esquemaCambioDeNumeracion },
    preHandler: permiso('editar'),
    handler: controlador.actualizar,
  });
  app.post(`${RUTA}/:numeracionId/reemplazar`, {
    schema: { ...conId, body: esquemaReemplazoDeNumeracion },
    preHandler: [permiso('crear'), permiso('editar')],
    handler: controlador.reemplazar,
  });
}

/** Fijar el número inicial (permiso propio) y eliminar. */
function rutasDeNumeroYBaja(app: Aplicacion, controlador: NumeracionesControlador) {
  app.put(`${RUTA}/:numeracionId/numero-inicial`, {
    schema: { ...conId, body: esquemaNumeroInicial },
    preHandler: permiso('fijar-inicio'),
    handler: controlador.fijarNumeroInicial,
  });
  app.delete(`${RUTA}/:numeracionId`, {
    schema: conId,
    preHandler: permiso('eliminar'),
    handler: controlador.eliminar,
  });
}

export function rutasNumeraciones(
  controlador: NumeracionesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: permiso('ver'), handler: controlador.listar });
    app.get(`${RUTA}/:numeracionId`, { schema: conId, preHandler: permiso('ver'), handler: controlador.obtener });
    rutasDeCambio(app, controlador);
    rutasDeNumeroYBaja(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
