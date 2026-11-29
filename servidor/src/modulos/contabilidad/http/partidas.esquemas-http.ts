import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  ESTADOS_DE_PARTIDA,
  LARGO_MAXIMO_DE_GLOSA,
  LARGO_MAXIMO_DEL_MOTIVO_DE_REVERSA,
  TIPOS_DE_PARTIDA,
  TIPOS_MANUALES,
} from '../dominio/tipos-de-partida.js';
import { MAXIMO_DE_LINEAS } from '../dominio/linea-de-partida.js';

const esquemaLinea = z.object({
  cuentaId: z.uuid('Elija una cuenta.'),
  debe: decimalObligatorio(2).default('0'),
  haber: decimalObligatorio(2).default('0'),
  descripcion: textoOpcional(300),
  terceroId: idOpcional(),
  localidadId: idOpcional(),
  departamentoId: idOpcional(),
});

/** Forma de una partida manual; las reglas (cuentas, fechas, períodos) las revisa el caso de uso. */
export const esquemaPartida = z.object({
  tipo: z.enum(TIPOS_MANUALES),
  fecha: fechaObligatoria(),
  periodo13: z.boolean().default(false),
  glosa: textoObligatorio(LARGO_MAXIMO_DE_GLOSA),
  referenciaDeRespaldo: textoOpcional(150),
  lineas: z.array(esquemaLinea).min(1, 'Escriba al menos una línea.').max(MAXIMO_DE_LINEAS),
});

export const esquemaAnulacionDePartida = z.object({ motivo: textoObligatorio(500) });

export const esquemaReversaDePartida = z.object({
  motivo: textoObligatorio(LARGO_MAXIMO_DEL_MOTIVO_DE_REVERSA),
  fecha: fechaObligatoria().nullish(),
});

const LIMITE_POR_OMISION = 50;
const LIMITE_MAXIMO = 200;

/** Filtros y página de la lista; `pagina` empieza en 1 y `limite` es de 50 por omisión (máximo 200). */
export const esquemaFiltroDePartidas = z.object({
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  tipo: z.enum(TIPOS_DE_PARTIDA).optional(),
  estado: z.enum(ESTADOS_DE_PARTIDA).optional(),
  cuentaId: z.uuid().optional(),
  terceroId: z.uuid().optional(),
  origenModulo: z.string().trim().min(1).max(60).optional(),
  origenDocumentoId: z.uuid().optional(),
  texto: z.string().trim().max(100).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(LIMITE_MAXIMO).default(LIMITE_POR_OMISION),
});

export const esquemaParamsDePartida = z.object({ partidaId: z.uuid() });

export type PartidaSolicitada = z.output<typeof esquemaPartida>;
export type AnulacionDePartidaSolicitada = z.output<typeof esquemaAnulacionDePartida>;
export type ReversaDePartidaSolicitada = z.output<typeof esquemaReversaDePartida>;
export type FiltroDePartidasSolicitado = z.output<typeof esquemaFiltroDePartidas>;
export type ParamsDePartida = z.infer<typeof esquemaParamsDePartida>;
