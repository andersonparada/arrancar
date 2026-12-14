import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { TOPE_DE_NOVEDADES_POR_LOTE } from '../aplicacion/dto/novedad.dto.js';
import { CLASES_DE_NOVEDAD, MOTIVOS_DE_AUSENCIA } from '../dominio/datos-de-novedad.js';

/** Forma de una novedad; los topes (días, horas, concepto, condición vigente) los revisa el dominio. */
const esquemaNovedad = z.object({
  trabajadorId: idObligatorio(),
  fecha: fechaObligatoria(),
  clase: z.enum(CLASES_DE_NOVEDAD),
  motivoDeAusencia: z.enum(MOTIVOS_DE_AUSENCIA).nullish(),
  conceptoId: idOpcional(),
  cantidad: decimalOpcional(2),
  monto: decimalOpcional(2),
  observaciones: textoOpcional(300),
  periodoDePrestacion: fechaOpcional(),
});

/** Un lote de novedades, para la grilla de la planilla y para el celular del campo. Todo o nada. */
export const esquemaLoteDeNovedades = z.object({
  novedades: z.array(esquemaNovedad).min(1).max(TOPE_DE_NOVEDADES_POR_LOTE),
});

export const esquemaParamsNovedad = z.object({ novedadId: z.uuid() });

export const esquemaConsultaDeNovedades = z.object({
  trabajadorId: z.uuid().optional(),
  grupoDePagoId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type LoteDeNovedadesSolicitado = z.infer<typeof esquemaLoteDeNovedades>;
export type ParamsNovedad = z.infer<typeof esquemaParamsNovedad>;
export type ConsultaDeNovedades = z.infer<typeof esquemaConsultaDeNovedades>;
