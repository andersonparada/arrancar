import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CLASES_DE_BAJA } from '../dominio/baja-por-facturar.js';

const linea = z.object({
  lineaId: idObligatorio(),
  cantidadFacturada: decimalObligatorio(4),
  unidadId: idOpcional(),
  entradas: z
    .array(z.object({ movimientoId: z.uuid(), cantidad: decimalObligatorio(4).nullish().default(null) }))
    .min(1, 'Elija al menos una entrada.')
    .max(200),
});

export const esquemaLiga = z.object({
  claveDeIdempotencia: z.uuid(),
  documentoDeCompraId: idObligatorio(),
  motivoDeLaDiferencia: textoOpcional(300),
  lineas: z
    .array(linea)
    .min(1, 'Elija al menos una línea.')
    .max(200)
    .refine((lineas) => new Set(lineas.map((l) => l.lineaId)).size === lineas.length, 'Cada línea va una sola vez.'),
});

/** «Ensayo» calcula la liga sin guardarla. */
export const esquemaEnsayo = z.object({ ensayo: z.enum(['true', 'false']).default('false') });

export const esquemaBaja = z.object({
  claveDeIdempotencia: z.uuid(),
  fecha: fechaObligatoria(),
  claseDeBaja: z.enum(CLASES_DE_BAJA),
  motivo: textoObligatorio(300),
  soporte: textoObligatorio(150),
  renglones: z
    .array(z.object({ movimientoDeEntradaId: z.uuid(), cantidad: decimalObligatorio(4), unidadId: idOpcional() }))
    .min(1, 'Agregue al menos un renglón.')
    .max(200),
});

export const esquemaParaLigar = z.object({ documentoDeCompraId: z.uuid() });
export const esquemaSinFactura = z.object({ total: decimalObligatorio(2).optional() });

export const esquemaParamsLiga = z.object({ ligaId: z.uuid() });
export const esquemaParamsBaja = z.object({ bajaId: z.uuid() });

export type LigaSolicitada = z.infer<typeof esquemaLiga>;
export type EnsayoSolicitado = z.infer<typeof esquemaEnsayo>;
export type BajaSolicitada = z.infer<typeof esquemaBaja>;
export type ParaLigarSolicitado = z.infer<typeof esquemaParaLigar>;
export type SinFacturaSolicitada = z.infer<typeof esquemaSinFactura>;
export type ParamsLiga = z.infer<typeof esquemaParamsLiga>;
export type ParamsBaja = z.infer<typeof esquemaParamsBaja>;
