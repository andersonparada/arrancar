import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_ARTICULOS_DEL_MARGEN, RESPALDOS_DE_MARGEN, TIPOS_DE_EMISOR } from '../dominio/margen-de-merma.js';

const articulo = z.object({
  articuloId: idObligatorio(),
  bodegaId: idOpcional(),
  porcentaje: decimalObligatorio(3),
  conversion: textoOpcional(300),
});

export const esquemaMargen = z.object({
  respaldo: opcionObligatoria(RESPALDOS_DE_MARGEN),
  emisor: textoOpcional(150),
  tipoDeEmisor: opcionOpcional(TIPOS_DE_EMISOR),
  profesion: textoOpcional(100),
  colegiado: textoOpcional(30),
  esIndependiente: z.boolean().default(false),
  fechaDelDictamen: fechaOpcional(),
  archivoId: idOpcional(),
  valeDesde: fechaObligatoria(),
  valeHasta: fechaOpcional(),
  finPuestoPorLaEmpresa: z.boolean().default(false),
  condiciones: textoOpcional(500),
  articulos: z.array(articulo).min(1, 'Agregue al menos un artículo.').max(MAXIMO_DE_ARTICULOS_DEL_MARGEN),
});

export const esquemaParamsMargen = z.object({ margenId: z.uuid() });
export const esquemaMotivoDeMargen = z.object({ motivo: textoObligatorio(300) });

export type MargenSolicitado = z.infer<typeof esquemaMargen>;
export type ParamsMargen = z.infer<typeof esquemaParamsMargen>;
export type MotivoDeMargenSolicitado = z.infer<typeof esquemaMotivoDeMargen>;
