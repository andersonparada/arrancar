import { z } from 'zod';
import { CAUSAS_DE_FIN } from '../dominio/datos-de-relacion.js';
import { fechaObligatoria, opcionObligatoria } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaTerminacion = z.object({
  fechaDeFin: fechaObligatoria(),
  causaDeFin: opcionObligatoria(CAUSAS_DE_FIN),
  /** Debe venir en `true`; sin ella el caso de uso responde `confirmacion_de_inamovilidad_requerida`. */
  confirmoSinInamovilidad: z.boolean().optional(),
  /** La renuncia o el acuerdo constan por escrito y son voluntarios: se pide en toda renuncia y todo mutuo acuerdo. */
  confirmoRenunciaEscritaYVoluntaria: z.boolean().optional(),
  /** Solo con renuncia o mutuo acuerdo: la ratificación ante la Inspección General de Trabajo, con su fecha y número de acta. */
  ratificacion: z
    .object({ fecha: fechaObligatoria(), acta: z.string().trim().min(1, 'Campo obligatorio.').max(60) })
    .nullish(),
});

/** Terminar de una vez a varias personas (hasta 500): quién, cuándo, por qué y la confirmación de que ninguna tiene inamovilidad. */
export const esquemaTerminacionEnLote = z.object({
  trabajadorIds: z.array(z.uuid()).min(1).max(500),
  fechaDeFin: fechaObligatoria(),
  causaDeFin: z.enum(CAUSAS_DE_FIN).optional(),
  /** Otra causa para algunas personas, por su identificador (p. ej. `mutuo_acuerdo` para quien no calza con el plazo). */
  causasPorTrabajador: z.record(z.uuid(), z.enum(CAUSAS_DE_FIN)).optional(),
  confirmoSinInamovilidad: z.boolean().optional(),
  confirmoRenunciaEscritaYVoluntaria: z.boolean().optional(),
});

export type TerminacionSolicitada = z.infer<typeof esquemaTerminacion>;
export type TerminacionEnLoteSolicitada = z.infer<typeof esquemaTerminacionEnLote>;
