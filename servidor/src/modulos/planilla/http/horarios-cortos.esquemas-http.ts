import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { MODOS_DE_HORARIO } from '../dominio/horarios-cortos/horario-corto.js';

const motivo = z.string().trim().min(10, 'Escriba el motivo (al menos 10 letras).').max(300);

export const esquemaConsultaDeHorarios = z.object({ cuadrillaId: z.uuid().optional() });

export const esquemaHorario = z.strictObject({
  /** Nula: el de la empresa. */
  cuadrillaId: z.uuid().nullable().default(null),
  diaDeLaSemana: z.number().int().min(1).max(7),
  modo: z.enum(MODOS_DE_HORARIO),
  horas: z
    .string()
    .regex(/^\d(\.\d{1,2})?$/, 'Escriba las horas con hasta dos decimales.')
    .nullable()
    .default(null),
  vigenteDesde: fechaObligatoria(),
  motivo,
});

export const esquemaAnulacionDeHorario = z.strictObject({ motivo });

export type ConsultaDeHorarios = z.infer<typeof esquemaConsultaDeHorarios>;
export type HorarioSolicitado = z.infer<typeof esquemaHorario>;
export type AnulacionDeHorario = z.infer<typeof esquemaAnulacionDeHorario>;
