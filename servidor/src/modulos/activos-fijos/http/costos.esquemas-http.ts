import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CLASES_DE_COSTO_ELEGIBLES, CONTRAPARTIDAS_DE_COSTO_MANUAL } from '../dominio/tipos-de-costo.js';

/** Un costo escrito a mano: lleva su documento de soporte y, si queda fuera del libro fiscal, su motivo (V-8). */
export const esquemaCostoManual = z.object({
  claseDeCosto: opcionObligatoria(CLASES_DE_COSTO_ELEGIBLES),
  fecha: fechaObligatoria(),
  monto: decimalObligatorio(2),
  documentoDeSoporte: textoObligatorio(150),
  descripcion: textoOpcional(300),
  aplicaAlLibroFiscal: z.boolean().default(true),
  motivoFueraDelLibroFiscal: textoOpcional(300),
  noEsEdificacion: z.boolean().default(false),
  /** De dónde sale el costo: obligatorio (lo exige el dominio, con su mensaje). */
  contrapartida: opcionOpcional(CONTRAPARTIDAS_DE_COSTO_MANUAL),
  /** Solo en un bien de control. */
  conceptoDeGastoId: idOpcional(),
});

export const esquemaAnulacionDeCosto = z.object({ motivo: textoObligatorio(300) });

/** U-7: pasar un costo a otro activo en construcción, con su motivo. */
export const esquemaReclasificacionDeCosto = z.object({
  activoDestinoId: idObligatorio(),
  motivo: textoObligatorio(300),
});

export const esquemaParamsCosto = z.object({ costoId: z.uuid() });

export type CostoManualSolicitado = z.infer<typeof esquemaCostoManual>;
export type AnulacionDeCostoSolicitada = z.infer<typeof esquemaAnulacionDeCosto>;
export type ReclasificacionDeCostoSolicitada = z.infer<typeof esquemaReclasificacionDeCosto>;
export type ParamsCosto = z.infer<typeof esquemaParamsCosto>;

export const esquemaConceptoDeCosto = z.object({ conceptoDeGastoId: idObligatorio() });

export const esquemaPropuestaDeCosto = z.object({ claseDeCosto: opcionObligatoria(CLASES_DE_COSTO_ELEGIBLES) });

export type ConceptoDeCostoSolicitado = z.infer<typeof esquemaConceptoDeCosto>;
export type PropuestaDeCostoSolicitada = z.infer<typeof esquemaPropuestaDeCosto>;
