import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { fechaObligatoria, textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarConceptosDeSuFactura } from '../aplicacion/casos-uso/ventas/consultar-conceptos-de-su-factura.js';
import type { RegistrarFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/registrar-factura-de-la-venta.js';
import type { ObtenerTiposDeFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/obtener-tipos-de-factura-de-la-venta.js';
import { TIPOS_DTE_DE_UNA_VENTA } from '../dominio/tipos-dte-de-una-venta.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas/:ventaId';

const params = z.object({ ventaId: z.uuid() });
const esquemaFecha = z.object({ fecha: z.iso.date() });

/** Solo los datos de la factura: si llegan un total o un cliente, no se usan. */
const esquemaDeSuFactura = z.object({
  tipoDte: z.enum(TIPOS_DTE_DE_UNA_VENTA),
  serie: textoObligatorio(20),
  numero: textoObligatorio(20),
  autorizacion: z.guid('La autorización es el código de 36 caracteres de la factura.'),
  fechaDeEmision: fechaObligatoria(),
  tipoConfirmado: z.boolean().optional(),
  fechaDelImpuesto: z.iso.date().nullish(),
  motivoDelImpuesto: textoOpcional(200),
  conceptos: z
    .array(z.object({ productoId: z.uuid(), conceptoDeIngresoId: z.uuid() }))
    .max(200)
    .optional(),
});

export interface CasosDeSuFactura {
  registrar: RegistrarFacturaDeLaVenta;
  tipos: ObtenerTiposDeFacturaDeLaVenta;
  conceptos: ConsultarConceptosDeSuFactura;
}

/** «Registrar su factura» de una venta ya anotada (D1-i), con su propio permiso: sirve al contador que no vende. */
export function rutasDeSuFactura({ registrar, tipos, conceptos }: CasosDeSuFactura): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'cuentas-por-cobrar.regularizaciones.crear' });
    app.post(`${RUTA}/registrar-factura`, {
      schema: { tags: etiquetas, params, body: esquemaDeSuFactura },
      preHandler,
      handler: (solicitud, respuesta) => {
        void respuesta.status(201);
        return registrar.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
      },
    });
    app.get(`${RUTA}/tipos-de-factura`, {
      schema: { tags: etiquetas, params, querystring: esquemaFecha },
      preHandler,
      handler: (solicitud) => tipos.ejecutar(operadorDe(solicitud), { ...solicitud.query, ...solicitud.params }),
    });
    app.get(`${RUTA}/conceptos-de-la-factura`, {
      schema: { tags: etiquetas, params },
      preHandler,
      handler: (solicitud) => conceptos.ejecutar(operadorDe(solicitud), solicitud.params),
    });
  };
}
