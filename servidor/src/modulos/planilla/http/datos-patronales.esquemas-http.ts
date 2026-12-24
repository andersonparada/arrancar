import { z } from 'zod';
import { fechaOpcional, opcionObligatoria, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_DE_INSCRIPCION } from '../dominio/datos-patronales.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../dominio/salario-minimo.js';

/** Forma de lo que llega al guardar los datos patronales; las reglas entre campos las revisa el dominio. */
export const esquemaDatosPatronales = z.object({
  estadoDeInscripcion: opcionObligatoria(ESTADOS_DE_INSCRIPCION),
  fechaDeTramite: fechaOpcional(),
  numeroPatronal: textoOpcional(12),
  fechaDeInscripcion: fechaOpcional(),
  aplicaIrtra: z.boolean(),
  motivoSinIrtra: textoOpcional(300),
  aplicaIntecap: z.boolean(),
  motivoSinIntecap: textoOpcional(300),
  actividadPredeterminada: opcionObligatoria(ACTIVIDADES_DE_SALARIO_MINIMO),
  libroDeSalariosAutorizacion: textoOpcional(60),
});

export type DatosPatronalesSolicitados = z.infer<typeof esquemaDatosPatronales>;
