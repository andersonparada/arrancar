import type { z } from 'zod';
import { textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaRegistrarVenta } from './ventas.esquemas-http.js';

/** La venta de siempre con la forma de un certificador, más el nombre para la factura a consumidor final. */
export const esquemaRegistrarVentaConCertificador = esquemaRegistrarVenta.extend({
  nombreDelConsumidorFinal: textoOpcional(200),
});

export type RegistrarVentaConCertificadorSolicitada = z.infer<typeof esquemaRegistrarVentaConCertificador>;
