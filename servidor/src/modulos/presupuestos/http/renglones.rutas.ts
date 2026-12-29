import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import {
  esquemaCambio,
  esquemaLote,
  esquemaNoPrevisto,
  esquemaParamsPresupuesto,
  esquemaParamsRenglon,
  esquemaRenglon,
} from './presupuestos.esquemas-http.js';
import type { RenglonesControlador } from './renglones.controlador.js';
import { protegerConLectura } from './proteger-con-lectura.js';
import { rutasDeExcelDeRenglones, type IntercambioDeRenglones } from './renglones-excel.rutas.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Presupuestos'];
const RUTA = '/presupuestos/presupuestos/:presupuestoId';
const delPresupuesto = { tags: etiquetas, params: esquemaParamsPresupuesto };
const delRenglon = { tags: etiquetas, params: esquemaParamsRenglon };

function rutasDeEscritura(app: Aplicacion, controlador: RenglonesControlador) {
  const editar = protegerConLectura('presupuestos.presupuestos.editar', 'editar');

  app.post(`${RUTA}/renglones`, {
    schema: { ...delPresupuesto, body: esquemaRenglon },
    preHandler: editar,
    handler: controlador.agregar,
  });
  app.post(`${RUTA}/renglones/lote`, {
    schema: { ...delPresupuesto, body: esquemaLote },
    preHandler: editar,
    handler: controlador.lote,
  });
  app.put(`${RUTA}/renglones/:renglonId`, {
    schema: { ...delRenglon, body: esquemaRenglon },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/renglones/:renglonId`, {
    schema: delRenglon,
    preHandler: proteger({ permiso: 'presupuestos.presupuestos.editar' }),
    handler: controlador.eliminar,
  });
}

/** Lo que cambia un presupuesto aprobado. */
function rutasDeCambios(app: Aplicacion, controlador: RenglonesControlador) {
  const cambiar = protegerConLectura('presupuestos.presupuestos.aprobar', 'cambiar lo aprobado');

  app.post(`${RUTA}/cambios`, {
    schema: { ...delPresupuesto, body: esquemaCambio },
    preHandler: cambiar,
    handler: controlador.cambiar,
  });
  app.post(`${RUTA}/renglones/no-previsto`, {
    schema: { ...delPresupuesto, body: esquemaNoPrevisto },
    preHandler: cambiar,
    handler: controlador.noPrevisto,
  });
}

export function rutasRenglones(
  controlador: RenglonesControlador,
  intercambioDe: IntercambioDeRenglones,
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/cambios`, {
      schema: delPresupuesto,
      preHandler: proteger({ permiso: 'presupuestos.presupuestos.ver' }),
      handler: controlador.cambios,
    });
    rutasDeCambios(app, controlador);
    rutasDeEscritura(app, controlador);
    rutasDeExcelDeRenglones(app, intercambioDe);
  };
}
