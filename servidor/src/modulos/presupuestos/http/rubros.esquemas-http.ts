import { z } from 'zod';
import {
  enteroObligatorio,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { LARGO_DEL_MOTIVO } from '../dominio/cambios.js';
import { LARGO_DEL_GRUPO, LARGO_DEL_NOMBRE, MEDIDAS, SENTIDOS } from '../dominio/rubro.js';

/** Forma de lo que llega al registrar o cambiar un rubro; las reglas de negocio las revisa el dominio. */
export const esquemaRubro = z.object({
  nombre: textoObligatorio(LARGO_DEL_NOMBRE),
  grupo: textoOpcional(LARGO_DEL_GRUPO),
  orden: enteroObligatorio().min(0).max(999),
  mide: opcionObligatoria(MEDIDAS),
  mueveDinero: z.boolean().default(true),
  pagaIva: z.boolean().default(true),
  activo: z.boolean().default(true),
  sentido: z.enum(SENTIDOS).nullish(),
  esDePlanilla: z.boolean().optional(),
});

/** El motivo solo va al cambiar; en el Excel no existe. */
export const esquemaCambioDeRubro = esquemaRubro.extend({ motivo: textoOpcional(LARGO_DEL_MOTIVO) });

export const esquemaParamsRubro = z.object({ rubroId: z.uuid() });

export type RubroSolicitado = z.infer<typeof esquemaRubro>;
export type CambioDeRubroSolicitado = z.infer<typeof esquemaCambioDeRubro>;
export type ParamsRubro = z.infer<typeof esquemaParamsRubro>;
