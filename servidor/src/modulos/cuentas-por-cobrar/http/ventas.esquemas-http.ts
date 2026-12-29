import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaDeLinea } from './lineas.esquemas-http.js';
import { camposDeLoteVencido, camposDeLotesDeEntrega } from './lotes-vencidos.esquemas-http.js';
import { esquemaAnticipo } from './cobros.esquemas-http.js';
import { CAUSAS_DE_ANULACION_DE_FACTURA } from '../dominio/anulacion-de-venta-con-factura.js';
import { CAUSAS_CONCRETAS, CAUSAS_DE_MERMA, CAUSAS_SIN_DEVOLUCION } from '../dominio/descarga-de-venta.js';
import { MEDIOS_DE_REGRESO } from '../dominio/devolucion-de-venta-directa.js';
import { MOTIVOS_ADMITIDOS } from '../dominio/motivo-y-fecha-de-venta.js';

/** Hasta cuántas líneas lleva una venta: acota el trabajo que se hace con el número ya tomado (NC-P12, §25.4). */
export const MAXIMO_DE_LINEAS_POR_VENTA = 500;
export const MAXIMO_DE_PAGOS_POR_VENTA = 20;

export const esquemaDePago = z.object({
  medioId: idObligatorio(),
  monto: decimalObligatorio(2),
  recibido: decimalOpcional(2),
  referencia: textoOpcional(60),
  bancoDelCheque: textoOpcional(60),
});

/** La forma de una venta: los precios los pone el servidor, salvo el que escribe quien puede (S-09). Las reglas las revisa el dominio. */
export const esquemaRegistrarVenta = z.object({
  cajaId: idObligatorio(),
  formaId: idObligatorio(),
  claveDeIdempotencia: z.uuid(),
  clienteId: idOpcional(),
  lineas: z.array(esquemaDeLinea).min(1, 'Agregue al menos un producto.').max(MAXIMO_DE_LINEAS_POR_VENTA),
  /** Vacío al crédito y en un pedido sin anticipo; el caso de uso exige los que la condición pide. */
  pagos: z.array(esquemaDePago).max(MAXIMO_DE_PAGOS_POR_VENTA).default([]),
  condicion: z.enum(['contado', 'credito', 'mixto']).default('contado'),
  entrega: z.enum(['entregada', 'pendiente']).default('entregada'),
  anticipo: esquemaAnticipo.optional(),
  autorizacionDeLimiteId: idOpcional(),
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
  ...camposDeLoteVencido,
});

export const esquemaEntregarVenta = z.object({
  pagos: z.array(esquemaDePago).max(MAXIMO_DE_PAGOS_POR_VENTA).default([]),
  motivoDeControl: z
    .enum(MOTIVOS_ADMITIDOS)
    .nullish()
    .transform((motivo) => motivo ?? null),
  motivoDeControlTexto: textoOpcional(200),
  ...camposDeLotesDeEntrega,
  lotes: camposDeLotesDeEntrega.lotes.default([]),
  autorizacionDeLimiteId: idOpcional(),
  autorizacionDeCobroDirectoId: idOpcional(),
  ...camposDeLoteVencido,
});

/** La referencia y quién recibió (caja de turnos); en la venta sin caja, además con qué se regresó cada pago. */
export const esquemaDevolucionDeAnulacion = z.object({
  referencia: textoOpcional(60),
  recibio: textoOpcional(100),
  partes: z
    .array(z.object({ pagoId: z.uuid(), devueltoCon: z.enum(MEDIOS_DE_REGRESO), referencia: textoOpcional(60) }))
    .max(50)
    .optional(),
});
export const esquemaAnularVenta = z.object({
  motivo: textoObligatorio(300),
  /** Solo en una venta con factura: la SAT la anuló o se escribió mal. */
  causa: z.enum(CAUSAS_DE_ANULACION_DE_FACTURA).nullish(),
  fechaDeAnulacionSat: fechaOpcional(),
  autorizacionId: idObligatorio(),
  /** La referencia de lo devuelto que no es efectivo y, en la venta directa, quién recibió el dinero. */
  devolucion: esquemaDevolucionDeAnulacion.nullish().transform((devolucion) => devolucion ?? null),
  autorizacionDeDevolucionId: idOpcional(),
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
      /** En una merma de lo preparado al vender, los ingredientes que se perdieron por otra causa. */
      causasPorArticulo: z
        .array(z.object({ articuloId: z.uuid(), causa: z.enum(CAUSAS_DE_MERMA) }))
        .max(100)
        .optional(),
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
export type EntregarVentaSolicitada = z.infer<typeof esquemaEntregarVenta>;
export type AnularVentaSolicitada = z.infer<typeof esquemaAnularVenta>;
export type ParamsMostrador = z.infer<typeof esquemaParamsMostrador>;
export type ParamsVenta = z.infer<typeof esquemaParamsVenta>;

const textoBuscado = z
  .string()
  .trim()
  .max(100)
  .transform((texto) => texto || undefined)
  .optional();

export const esquemaListarVentas = z.object({
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  numero: textoBuscado,
  cliente: textoBuscado,
  estado: z.enum(['vigente', 'anulada']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export type ListarVentasSolicitado = z.output<typeof esquemaListarVentas>;
