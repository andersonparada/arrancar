import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DE_CASTIGO } from '../dominio/causas-de-castigo.js';

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const textoCorto = (maximo: number) => z.string().trim().min(1).max(maximo);

export const esquemaParamsDeCastigo = z.object({ id: z.uuid() });
export const esquemaMotivoDeAnulacion = z.object({ motivo: textoCorto(300) });
export const esquemaPropuestaDeCastigo = z.object({
  cargoId: z.uuid(),
  monto: monto.optional(),
  fecha: fechaObligatoria().optional(),
});

export const esquemaRegistrarCastigo = z.object({
  cargoId: z.uuid(),
  monto,
  causa: z.enum(CAUSAS_DE_CASTIGO),
  motivo: textoCorto(500),
  respaldo: textoCorto(200),
  fecha: fechaObligatoria().optional(),
});

export const esquemaRegistrarRecuperacion = z.object({
  monto,
  motivo: textoCorto(300),
  fecha: fechaObligatoria().optional(),
});

export const esquemaListarCastigos = z.object({
  clienteId: z.uuid().optional(),
  cargoId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export type ParamsDeCastigo = z.infer<typeof esquemaParamsDeCastigo>;
export type MotivoDeAnulacionSolicitado = z.output<typeof esquemaMotivoDeAnulacion>;
export type PropuestaDeCastigoSolicitada = z.output<typeof esquemaPropuestaDeCastigo>;
export type RegistrarCastigoSolicitado = z.output<typeof esquemaRegistrarCastigo>;
export type RegistrarRecuperacionSolicitada = z.output<typeof esquemaRegistrarRecuperacion>;
export type ListarCastigosSolicitado = z.output<typeof esquemaListarCastigos>;
