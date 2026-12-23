import { z } from 'zod';
import { CLAVES_DE_LISTAS_DE_LABORES } from '../dominio/labores-sugeridas.js';

const nombres = z.array(z.string().trim().min(1).max(60)).max(50).default([]);

/** Lo marcado en la ventana «Agregar las labores de…». */
export const esquemaLaboresSugeridas = z.object({
  lista: z.enum(CLAVES_DE_LISTAS_DE_LABORES),
  labores: nombres,
  unidades: nombres,
});

export type LaboresSugeridasSolicitadas = z.infer<typeof esquemaLaboresSugeridas>;
