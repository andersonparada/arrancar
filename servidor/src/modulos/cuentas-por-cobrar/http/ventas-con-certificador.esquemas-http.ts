import { z } from 'zod';
import { textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaRegistrarVenta } from './ventas.esquemas-http.js';

/** La venta de siempre con la forma de un certificador, más el nombre para la factura a consumidor final. */
export const esquemaRegistrarVentaConCertificador = esquemaRegistrarVenta.extend({
  nombreDelConsumidorFinal: textoOpcional(200),
});

export type RegistrarVentaConCertificadorSolicitada = z.infer<typeof esquemaRegistrarVentaConCertificador>;

/** Estricto: ni el cliente, ni las líneas ni el monto se corrigen aquí. */
export const esquemaCorregirFactura = z.strictObject({
  receptor: z
    .strictObject({
      clase: z.enum(['nit', 'cui', 'cf']),
      identificacion: z.string().trim().max(20).nullish(),
      nombre: z.string().trim().max(255).nullish(),
    })
    .nullish(),
  conFechaDeHoy: z.boolean().default(false),
});

export type CorreccionDeFacturaSolicitada = z.infer<typeof esquemaCorregirFactura>;
