import { z } from 'zod';
import { decimalOpcional, enteroOpcional, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al editar un potrero; las reglas de negocio las revisa el dominio. */
export const esquemaPotrero = z
  .object({
    tipoDePasto: textoOpcional(80),
    fuenteDeAgua: textoOpcional(80),
    capacidadUa: decimalOpcional(2),
    diasDeDescanso: enteroOpcional(),
    observaciones: textoOpcional(500),
  })
  .strict();

export const esquemaParamsPotrero = z.object({ parcelaId: z.uuid() });

export type PotreroSolicitado = z.infer<typeof esquemaPotrero>;
export type ParamsPotrero = z.infer<typeof esquemaParamsPotrero>;
