import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DE_PERDIDA, SOPORTES_DE_PERDIDA } from '../dominio/datos-de-perdida.js';

const esquemaParcelaAfectada = z.object({ parcelaId: idObligatorio(), superficieM2: decimalObligatorio(2) });

/** Forma de una pérdida: la causa, las parcelas afectadas y el porcentaje del costo que se da de baja (o el monto). */
export const esquemaPerdida = z.object({
  cicloId: idObligatorio(),
  fecha: fechaObligatoria(),
  causa: z.enum(CAUSAS_DE_PERDIDA),
  detalle: textoOpcional(300),
  parcelas: z.array(esquemaParcelaAfectada).min(1, 'Elija al menos una parcela afectada.').max(100),
  porcentaje: decimalOpcional(2),
  monto: decimalOpcional(2),
  soporte: z.enum(SOPORTES_DE_PERDIDA).default('ninguno'),
  referenciaDelSoporte: textoOpcional(120),
});

export const esquemaAnulacionDePerdida = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDePerdidas = z.object({
  cicloId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  causa: z.enum(CAUSAS_DE_PERDIDA).optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  incluirAnuladas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => (valor === undefined ? undefined : valor === 'true')),
});

export const esquemaParamsPerdida = z.object({ perdidaId: z.uuid() });

/** Lo que documenta el acta que se sube: nulo deja el soporte y la referencia como estaban. */
export const esquemaDeclaracionDeActa = z.object({
  soporte: z
    .enum(SOPORTES_DE_PERDIDA)
    .exclude(['ninguno'])
    .optional()
    .transform((valor) => valor ?? null),
  referencia: textoOpcional(120),
});

export type DeclaracionDeActaSolicitada = z.infer<typeof esquemaDeclaracionDeActa>;
export type PerdidaSolicitada = z.infer<typeof esquemaPerdida>;
export type AnulacionDePerdidaSolicitada = z.infer<typeof esquemaAnulacionDePerdida>;
export type FiltrosDePerdidasSolicitados = z.infer<typeof esquemaFiltrosDePerdidas>;
export type ParamsPerdida = z.infer<typeof esquemaParamsPerdida>;
