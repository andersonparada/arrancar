import { z } from 'zod';
import { enteroObligatorio, fechaObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar una autorización del libro; las reglas de negocio las revisa el dominio. */
export const esquemaAutorizacionDelLibro = z.object({
  numeroDeAutorizacion: textoObligatorio(60),
  fechaDeAutorizacion: fechaObligatoria(),
  folioDesde: enteroObligatorio(),
  folioHasta: enteroObligatorio(),
});

export const esquemaParamsAutorizacionDelLibro = z.object({ autorizacionDelLibroId: z.uuid() });

export type AutorizacionDelLibroSolicitado = z.infer<typeof esquemaAutorizacionDelLibro>;
export type ParamsAutorizacionDelLibro = z.infer<typeof esquemaParamsAutorizacionDelLibro>;
