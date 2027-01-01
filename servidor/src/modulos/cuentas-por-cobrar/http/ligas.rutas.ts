import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { BuscarVentasPorLigar } from '../aplicacion/casos-uso/ligas/buscar-ventas-por-ligar.js';
import type { ListarVentasDeLaFactura } from '../aplicacion/casos-uso/ligas/listar-ventas-de-la-factura.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas';

const esquemaPorLigar = z.object({
  clienteId: z.uuid().optional(),
  fecha: z.iso.date(),
  /** Con un día, trae además sus ventas para la factura del día. */
  dia: z.iso.date().optional(),
  /** El establecimiento de la factura: sin él, las ventas del día de todos. */
  localidadId: z.uuid().optional(),
});
const esquemaDeLaFactura = z.object({ documentoId: z.uuid() });

export interface CasosDeUsoDeLigas {
  porLigar: BuscarVentasPorLigar;
  deLaFactura: ListarVentasDeLaFactura;
}

/** Lo que se lee de las ventas ligadas con facturas: para elegirlas en «Venta con factura» y en la ficha (VCJ-9). */
export function rutasDeLigas({ porLigar, deLaFactura }: CasosDeUsoDeLigas): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/por-ligar`, {
      schema: { tags: etiquetas, querystring: esquemaPorLigar },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.dte.transcribir' }),
      handler: (solicitud) => {
        const { clienteId = null, fecha, dia = null, localidadId = null } = solicitud.query;
        const delDia = { diaDeLasVentas: dia, localidadId, conLista: dia !== null };
        const busqueda = { clienteId, fecha, totalCentavos: null, ...delDia };
        return porLigar.ejecutar(operadorDe(solicitud), busqueda);
      },
    });
    app.get(`${RUTA}/de-la-factura/:documentoId`, {
      schema: { tags: etiquetas, params: esquemaDeLaFactura },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.ver' }),
      handler: (solicitud) => deLaFactura.ejecutar(operadorDe(solicitud), solicitud.params.documentoId),
    });
  };
}
