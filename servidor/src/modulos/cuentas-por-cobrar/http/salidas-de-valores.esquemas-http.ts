import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { TIPOS_DE_COMPROBANTE_DE_SALIDA } from '../dominio/salidas/tipos-de-salida.js';
import { montoEscrito, textoQueLaBaseGuarda } from './textos-del-dinero-guardado.js';

const textoCorto = (maximo: number) => textoQueLaBaseGuarda(maximo).optional();

export const esquemaParamsDeSalida = z.object({ id: z.uuid() });
export type ParamsDeSalida = z.infer<typeof esquemaParamsDeSalida>;

export const esquemaListarSalidas = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListarSalidasSolicitado = z.infer<typeof esquemaListarSalidas>;

/** Lo de Planilla no se pide por aquí: su salida la crea el pago en Planilla. */
export const esquemaDarSalida = z.object({
  destino: z.enum(['banco', 'gasto', 'dueno', 'otro']),
  fecha: fechaObligatoria().optional(),
  efectivo: montoEscrito(),
  entregadoA: textoQueLaBaseGuarda(150).min(1, 'Escriba a quién se le dio.'),
  motivo: textoCorto(300),
  banco: textoCorto(60),
  cuenta: textoCorto(40),
  boleta: textoCorto(60),
  conceptoId: z.uuid().optional(),
  tipoDeComprobante: z.enum(TIPOS_DE_COMPROBANTE_DE_SALIDA).optional(),
  numeroDeComprobante: textoCorto(60),
  claveDeIdempotencia: z.uuid().optional(),
});
export type DarSalidaSolicitado = z.infer<typeof esquemaDarSalida>;

export const esquemaAnularSalida = z.object({ motivo: textoQueLaBaseGuarda(300).min(1, 'Escriba el motivo.') });
export type AnularSalidaSolicitado = z.infer<typeof esquemaAnularSalida>;
