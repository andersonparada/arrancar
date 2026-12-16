import { z } from 'zod';
import { decimalObligatorio, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Una producción esperada: el coproducto y cuánto se espera, en la unidad base de su artículo. */
export const esquemaProduccionEsperada = z.object({
  articuloId: idObligatorio(),
  cantidad: decimalObligatorio(4),
});

/** Forma de la lista completa; las reglas de negocio las revisa el dominio. */
export const esquemaProduccionesEsperadas = z.object({ producciones: z.array(esquemaProduccionEsperada).max(50) });

export type ProduccionEsperadaSolicitada = z.infer<typeof esquemaProduccionEsperada>;
export type ProduccionesEsperadasSolicitadas = z.infer<typeof esquemaProduccionesEsperadas>;
