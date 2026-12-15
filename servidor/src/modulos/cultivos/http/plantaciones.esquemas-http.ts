import { z } from 'zod';
import {
  enteroOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaSuperficie } from './ciclos.esquemas-http.js';

const ESTADOS = ['en_formacion', 'en_produccion', 'retirada', 'perdida'] as const;

const datosEditables = {
  variedadId: idOpcional(),
  plantas: enteroOpcional(),
  distanciamiento: textoOpcional(40),
  observaciones: textoOpcional(500),
};

/** Forma de lo que llega al registrar una plantación; las reglas de negocio las revisa el dominio. */
export const esquemaPlantacion = z.object({
  codigo: textoObligatorio(20),
  localidadId: idObligatorio(),
  cultivoId: idObligatorio(),
  fechaDeSiembra: fechaObligatoria(),
  nombreDelCicloDeFormacion: textoOpcional(120),
  ...datosEditables,
  parcelas: z.array(esquemaSuperficie).min(1, 'Elija al menos una parcela.'),
});

/** Al editar solo llegan los datos descriptivos. */
export const esquemaEdicionDePlantacion = z.object(datosEditables);

/** Una fila del Excel de plantaciones: la plantación con una de sus parcelas. */
export const esquemaFilaDePlantacion = esquemaPlantacion.omit({ parcelas: true }).extend(esquemaSuperficie.shape);

export const esquemaFiltrosDePlantaciones = z.object({
  localidadId: z.uuid().optional(),
  cultivoId: z.uuid().optional(),
  estado: opcionObligatoria(ESTADOS).optional(),
});

export const esquemaParamsPlantacion = z.object({ plantacionId: z.uuid() });

export type PlantacionSolicitada = z.infer<typeof esquemaPlantacion>;
export type EdicionDePlantacionSolicitada = z.infer<typeof esquemaEdicionDePlantacion>;
export type FilaDePlantacionSolicitada = z.infer<typeof esquemaFilaDePlantacion>;
export type ParamsPlantacion = z.infer<typeof esquemaParamsPlantacion>;
export type FiltrosDePlantacionesSolicitados = z.infer<typeof esquemaFiltrosDePlantaciones>;
