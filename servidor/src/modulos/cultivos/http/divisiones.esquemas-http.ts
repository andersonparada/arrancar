import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaSuperficie } from './ciclos.esquemas-http.js';

const booleanoDeTexto = z
  .enum(['true', 'false'])
  .optional()
  .transform((valor) => (valor === undefined ? undefined : valor === 'true'));

/**
 * Dividir un ciclo: desde cuándo, el código, el nombre y el destino del ciclo nuevo, las parcelas con el área que pasan
 * y la producción esperada de cada lado. Las reglas las revisa el dominio.
 */
export const esquemaDivision = z.object({
  fecha: fechaObligatoria(),
  codigo: textoObligatorio(20),
  nombre: textoObligatorio(120),
  destinoId: idOpcional(),
  parcelas: z.array(esquemaSuperficie).min(1, 'Elija al menos una parcela.').max(200),
  produccionEsperada: decimalOpcional(4),
  produccionEsperadaDelOrigen: decimalOpcional(4),
  observaciones: textoOpcional(500),
  copiarPresupuesto: z.boolean().default(false),
});

export const esquemaAnulacionDeDivision = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeDivisiones = z.object({
  cicloId: z.uuid().optional(),
  incluirAnuladas: booleanoDeTexto,
});

export const esquemaParamsDeCicloADividir = z.object({ cicloId: z.uuid() });
export const esquemaParamsDivision = z.object({ divisionId: z.uuid() });

export type DivisionSolicitada = z.infer<typeof esquemaDivision>;
export type AnulacionDeDivisionSolicitada = z.infer<typeof esquemaAnulacionDeDivision>;
export type FiltrosDeDivisionesSolicitados = z.infer<typeof esquemaFiltrosDeDivisiones>;
export type ParamsDeCicloADividir = z.infer<typeof esquemaParamsDeCicloADividir>;
export type ParamsDivision = z.infer<typeof esquemaParamsDivision>;
