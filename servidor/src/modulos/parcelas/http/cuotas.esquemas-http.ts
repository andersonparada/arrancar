import { z } from 'zod';
import { textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { LADOS_DE_CONTRATO } from '../dominio/datos-de-contrato.js';

export const esquemaMarcaDeCuota = z.object({ referencia: textoOpcional(150) });

export const esquemaOmisionDeCuota = z.object({ motivo: textoObligatorio(300) });

/** Los filtros de la lista de rentas. */
export const esquemaFiltrosDeCuotas = z.object({
  contratoId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  lado: z.enum(LADOS_DE_CONTRATO).optional(),
  estado: z.enum(['pendiente', 'documentada', 'omitida']).optional(),
  venceAntesDe: z.iso.date().optional(),
});

export const esquemaParamsCuota = z.object({ cuotaId: z.uuid() });

export type MarcaDeCuotaSolicitada = z.infer<typeof esquemaMarcaDeCuota>;
export type OmisionDeCuotaSolicitada = z.infer<typeof esquemaOmisionDeCuota>;
export type FiltrosDeCuotasSolicitados = z.infer<typeof esquemaFiltrosDeCuotas>;
export type ParamsCuota = z.infer<typeof esquemaParamsCuota>;
