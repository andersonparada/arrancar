import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PresupuestosControlador } from './presupuestos.controlador.js';
import { protegerConLectura } from './proteger-con-lectura.js';
import {
  esquemaAprobacion,
  esquemaCopia,
  esquemaParamsPresupuesto,
  esquemaPresupuesto,
  esquemaPrincipal,
} from './presupuestos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Presupuestos'];
const RUTA = '/presupuestos/presupuestos';

const conId = { tags: etiquetas, params: esquemaParamsPresupuesto };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: PresupuestosControlador) {
  const crear = protegerConLectura('presupuestos.presupuestos.crear', 'registrar');
  const editar = protegerConLectura('presupuestos.presupuestos.editar', 'editar');

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaPresupuesto },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:presupuestoId`, {
    schema: { ...conId, body: esquemaPresupuesto },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:presupuestoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'presupuestos.presupuestos.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Aprobar y lo que cambia un presupuesto aprobado piden `aprobar`; copiar crea uno nuevo. */
function rutasDeAprobacion(app: Aplicacion, controlador: PresupuestosControlador) {
  const aprobar = protegerConLectura('presupuestos.presupuestos.aprobar', 'aprobar');

  app.post(`${RUTA}/:presupuestoId/aprobar`, {
    schema: { ...conId, body: esquemaAprobacion },
    preHandler: aprobar,
    handler: controlador.aprobar,
  });
  app.put(`${RUTA}/:presupuestoId/principal`, {
    schema: { ...conId, body: esquemaPrincipal },
    preHandler: aprobar,
    handler: controlador.principal,
  });
  app.post(`${RUTA}/:presupuestoId/copiar`, {
    schema: { ...conId, body: esquemaCopia },
    preHandler: protegerConLectura('presupuestos.presupuestos.crear', 'copiar'),
    handler: controlador.copiar,
  });
}

export function rutasPresupuestos(controlador: PresupuestosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'presupuestos.presupuestos.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:presupuestoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.get(`${RUTA}/:presupuestoId/contra-real`, {
      schema: conId,
      preHandler: ver,
      handler: controlador.contraReal,
    });
    app.get(`${RUTA}/:presupuestoId/contra-real/exportar`, {
      schema: conId,
      preHandler: proteger({ permiso: 'presupuestos.presupuestos.exportar' }),
      handler: controlador.exportarContraReal,
    });
    rutasDeEscritura(app, controlador);
    rutasDeAprobacion(app, controlador);
  };
}
