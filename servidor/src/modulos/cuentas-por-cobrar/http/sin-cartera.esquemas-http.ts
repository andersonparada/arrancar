import { z } from 'zod';

const MAXIMO_POR_INGRESO = 200;

export const esquemaIngresoSinAuxiliar = z.object({
  documentos: z
    .array(
      z.object({
        documentoId: z.uuid(),
        clase: z.enum(['por_cobrar_sin_cartera', 'saldo_a_favor_sin_cartera']),
      }),
    )
    .min(1, 'Elija al menos un documento.')
    .max(MAXIMO_POR_INGRESO, `Ingrese a lo sumo ${MAXIMO_POR_INGRESO} documentos a la vez.`),
});

export type IngresoSolicitado = z.infer<typeof esquemaIngresoSinAuxiliar>;
