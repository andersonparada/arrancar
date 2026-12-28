import { z } from 'zod';
import {
  enteroOpcional,
  idObligatorio,
  opcionObligatoria,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAPACIDAD_MAXIMA, MENSAJE_DE_CAPACIDAD_MAXIMA, TIPOS_DE_INSTALACION } from '../dominio/instalacion.js';

/** Forma de lo que llega al registrar o cambiar una instalación; las reglas de negocio las revisa el dominio. */
export const esquemaInstalacion = z.object({
  localidadId: idObligatorio(),
  nombre: textoObligatorio(80),
  tipo: opcionObligatoria(TIPOS_DE_INSTALACION),
  capacidad: enteroOpcional().refine(
    (cabezas) => cabezas === null || cabezas <= CAPACIDAD_MAXIMA,
    MENSAJE_DE_CAPACIDAD_MAXIMA,
  ),
  activo: z.boolean().default(true),
});

export const esquemaParamsInstalacion = z.object({ instalacionId: z.uuid() });

export type InstalacionSolicitada = z.infer<typeof esquemaInstalacion>;
export type ParamsInstalacion = z.infer<typeof esquemaParamsInstalacion>;
