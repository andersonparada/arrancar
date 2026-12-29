import { z } from 'zod';
import { correoOpcional, fechaObligatoria, fechaOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { CLASES_DE_RESOLUCION } from '../dominio/resolucion-fiscal.js';

export const esquemaDatosDelEmisor = z.object({ correoDeCopia: correoOpcional });

export const esquemaMarcaDePractica = z.object({ esDePractica: z.boolean() });

export const esquemaResolucion = z.object({
  clase: z.enum(CLASES_DE_RESOLUCION, 'Elija una opción.'),
  numero: z.string().trim().min(4, 'Escriba el número completo.').max(50),
  fecha: fechaObligatoria(),
  vigenteDesde: fechaObligatoria(),
  vigenteHasta: fechaOpcional(),
});

export const esquemaCierreDeResolucion = z.object({ vigenteHasta: fechaObligatoria() });

export const esquemaParamsResolucion = z.object({ resolucionId: z.uuid() });
