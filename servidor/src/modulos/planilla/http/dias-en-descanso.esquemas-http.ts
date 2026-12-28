import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';

const persona = z.object({
  trabajadorId: z.uuid(),
  horas: z
    .string()
    .regex(/^\d{1,2}(\.\d{1,2})?$/, 'Escriba las horas trabajadas.')
    .nullable()
    .default(null),
});

const comun = {
  fecha: fechaObligatoria(),
  motivo: z.string().trim().min(1).max(300),
  personas: z.array(persona).min(1).max(200),
};

/** Las salidas de un día común en asueto o descanso, y la de un recargo que quedó en día común; no hay «aprobar de todos modos». */
export const esquemaArregloDeDiasEnDescanso = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('pagar_con_recargo'), ...comun }),
  z.object({ accion: z.literal('no_trabajo'), ...comun }),
  z.object({ accion: z.literal('volver_dia_comun'), ...comun }),
  z.object({ accion: z.literal('descanso_otro_dia'), otroDia: fechaObligatoria(), ...comun }),
]);
