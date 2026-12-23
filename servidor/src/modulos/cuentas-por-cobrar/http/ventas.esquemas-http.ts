import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_CONCRETAS, CAUSAS_SIN_DEVOLUCION } from '../dominio/descarga-de-venta.js';
import { MOTIVOS_ADMITIDOS } from '../dominio/motivo-y-fecha-de-venta.js';

/** Hasta cuántas líneas lleva una venta: acota el trabajo que se hace con el número ya tomado (NC-P12, §25.4). */
export const MAXIMO_DE_LINEAS_POR_VENTA = 500;
const MAXIMO_DE_PAGOS_POR_VENTA = 20;

const esquemaDeLinea = z.object({
  productoId: idObligatorio(),
  loteId: idOpcional(),
  cantidad: decimalObligatorio(4),
  descuento: z
    .object({ tipo: z.enum(['monto', 'porcentaje']), valor: decimalObligatorio(2) })
    .nullish()
    .transform((descuento) => descuento ?? null),
});

const esquemaDePago = z.object({
  medioId: idObligatorio(),
  monto: decimalObligatorio(2),
  recibido: decimalOpcional(2),
  referencia: textoOpcional(60),
  bancoDelCheque: textoOpcional(60),
});

/** La forma de una venta: nunca lleva precios, el servidor los pone (S-09). Las reglas las revisa el dominio. */
export const esquemaRegistrarVenta = z.object({
  cajaId: idObligatorio(),
  formaId: idObligatorio(),
  claveDeIdempotencia: z.uuid(),
  clienteId: idOpcional(),
  lineas: z.array(esquemaDeLinea).min(1, 'Agregue al menos un producto.').max(MAXIMO_DE_LINEAS_POR_VENTA),
  pagos: z.array(esquemaDePago).min(1, 'Agregue al menos un pago.').max(MAXIMO_DE_PAGOS_POR_VENTA),
  motivoDeControl: z
    .enum(MOTIVOS_ADMITIDOS)
    .nullish()
    .transform((motivo) => motivo ?? null),
  motivoDeControlTexto: textoOpcional(200),
  fecha: fechaOpcional(),
  motivoDeRetrofecha: textoOpcional(200),
  autorizacionDeDescuentoId: idOpcional(),
  autorizacionDeRetrofechaId: idOpcional(),
  autorizacionDeCobroDirectoId: idOpcional(),
});

export const esquemaAnularVenta = z.object({
  motivo: textoObligatorio(300),
  autorizacionId: idObligatorio(),
  /** «¿Volvió la mercadería?»: obligatoria si la venta lleva mercadería (§11.2). */
  mercaderia: z
    .object({
      volvio: z.boolean(),
      causa: z
        .enum(CAUSAS_SIN_DEVOLUCION)
        .nullish()
        .transform((causa) => causa ?? null),
      causaConcreta: z
        .enum(CAUSAS_CONCRETAS)
        .nullish()
        .transform((causa) => causa ?? null),
      /** El número y el archivo del acta o la denuncia de una merma. */
      soporteNumero: textoOpcional(60),
      soporteArchivoId: idOpcional(),
      /** El soporte escrito de una salida especial, obligatorio en ella. */
      soporte: textoOpcional(150),
      entregadoA: textoOpcional(150),
    })
    .nullish()
    .transform((mercaderia) => mercaderia ?? null),
});

export const esquemaParamsMostrador = z.object({ cajaId: z.uuid() });
export const esquemaParamsVenta = z.object({ ventaId: z.uuid() });

export type RegistrarVentaSolicitada = z.infer<typeof esquemaRegistrarVenta>;
export type AnularVentaSolicitada = z.infer<typeof esquemaAnularVenta>;
export type ParamsMostrador = z.infer<typeof esquemaParamsMostrador>;
export type ParamsVenta = z.infer<typeof esquemaParamsVenta>;
