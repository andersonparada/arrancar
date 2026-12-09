import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un cultivo; las reglas de negocio las revisa el dominio. */
export const esquemaCultivo = z.object({
  nombre: textoObligatorio(80),
  clase: opcionObligatoria(['anual', 'permanente', 'semipermanente']),
  nombreCientifico: textoOpcional(120),
  tratamientoDeSiembra: opcionOpcional(['plantacion', 'ciclo_productivo']),
  diasDeCiclo: enteroOpcional(),
  mesesDeFormacion: enteroOpcional(),
  diasAPrimeraCosecha: enteroOpcional(),
  vidaProductivaMeses: enteroOpcional(),
  unidadDeRendimiento: textoOpcional(30),
  rendimientoEsperado: decimalOpcional(2),
  activo: z.boolean().default(true),
});

export const esquemaParamsCultivo = z.object({ cultivoId: z.uuid() });

export type CultivoSolicitado = z.infer<typeof esquemaCultivo>;
export type ParamsCultivo = z.infer<typeof esquemaParamsCultivo>;
