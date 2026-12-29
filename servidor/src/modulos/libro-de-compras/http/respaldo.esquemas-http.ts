import { z } from 'zod';
import { esquemaDocumento } from './documentos.esquemas-http.js';
import { decimalObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Los datos de la factura que llegó después de un recibo: las líneas, el proveedor y el destino salen del recibo. */
export const esquemaFacturaDeRecibo = esquemaDocumento
  .pick({
    tipo: true,
    tipoDte: true,
    nitEmisor: true,
    serie: true,
    numero: true,
    autorizacionFel: true,
    fechaEmision: true,
    fechaRecepcion: true,
    periodo: true,
    ivaDeLaFel: true,
    observaciones: true,
    datosFiscalesDelProveedor: true,
    confirmarCambioDeRegimen: true,
  })
  .extend({ total: decimalObligatorio(2), otrosRecibos: z.array(z.uuid()).max(50).default([]) });

export const esquemaEnsayoDeFactura = z.object({
  ensayo: z.enum(['true', 'false']).default('false'),
});

export type FacturaDeReciboEnviada = z.output<typeof esquemaFacturaDeRecibo>;
export type EnsayoDeFactura = z.output<typeof esquemaEnsayoDeFactura>;
