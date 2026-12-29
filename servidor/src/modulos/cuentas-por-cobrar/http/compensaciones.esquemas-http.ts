import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_DOCUMENTOS_POR_LADO, TIPOS_DE_RESPALDO } from '../dominio/compensaciones/compensacion.js';

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const textoCorto = (maximo: number) => z.string().trim().min(1).max(maximo);
const lineas = z
  .array(z.object({ cargoId: z.uuid(), monto }))
  .min(1)
  .max(MAXIMO_DE_DOCUMENTOS_POR_LADO);

export const esquemaRegistrarCompensacion = z.object({
  clienteId: z.uuid(),
  proveedorId: z.uuid(),
  fecha: fechaObligatoria().optional(),
  referenciaDelAcuerdo: textoCorto(100),
  tipoDeRespaldo: z.enum(TIPOS_DE_RESPALDO).default('liquidacion_firmada'),
  numeroDeRespaldo: textoCorto(60).optional(),
  fechaDeRespaldo: fechaObligatoria().optional(),
  motivoDeLaFecha: textoCorto(300).optional(),
  observaciones: textoCorto(500).optional(),
  porCobrar: lineas,
  porPagar: lineas,
  confirmoSinRetencionPorCobrar: z.boolean().default(false),
  confirmoSinRetencionPorPagar: z.boolean().default(false),
  confirmoElUmbral: z.boolean().default(false),
  claveDeIdempotencia: z.uuid(),
});

export const esquemaListarCompensaciones = z.object({
  clienteId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export const esquemaReporteDeCompensaciones = z.object({
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  clienteId: z.uuid().optional(),
});

export const esquemaPropuestaDeCompensacion = z.object({ clienteId: z.uuid() });
export const esquemaParamsDeCompensacion = z.object({ id: z.uuid() });

export const esquemaAnularCompensacion = z.object({
  motivo: textoCorto(300),
  referenciaDeAnulacion: textoCorto(100).optional(),
  porErrorDeRegistro: z.boolean().default(false),
});

export type AnularCompensacionSolicitada = z.output<typeof esquemaAnularCompensacion>;
export type RegistrarCompensacionSolicitada = z.output<typeof esquemaRegistrarCompensacion>;
export type ListarCompensacionesSolicitado = z.output<typeof esquemaListarCompensaciones>;
export type ReporteDeCompensacionesSolicitado = z.output<typeof esquemaReporteDeCompensaciones>;
export type PropuestaDeCompensacionSolicitada = z.output<typeof esquemaPropuestaDeCompensacion>;
export type ParamsDeCompensacion = z.infer<typeof esquemaParamsDeCompensacion>;
