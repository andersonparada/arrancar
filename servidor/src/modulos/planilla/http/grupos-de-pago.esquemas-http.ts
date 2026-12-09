import { z } from 'zod';
import {
  fechaObligatoria,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un grupo de pago; las reglas de negocio las revisa el dominio. */
export const esquemaGrupoDePago = z.object({
  codigo: textoObligatorio(12),
  nombre: textoObligatorio(80),
  periodicidad: opcionObligatoria(['mensual', 'quincenal', 'catorcenal', 'semanal']),
  fechaAncla: fechaObligatoria(),
  localidadId: idOpcional(),
  activo: z.boolean().default(true),
});

export const esquemaParamsGrupoDePago = z.object({ grupoDePagoId: z.uuid() });

export type GrupoDePagoSolicitado = z.infer<typeof esquemaGrupoDePago>;
export type ParamsGrupoDePago = z.infer<typeof esquemaParamsGrupoDePago>;
