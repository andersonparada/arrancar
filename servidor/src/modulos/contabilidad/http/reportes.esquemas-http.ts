import { z } from 'zod';
import { TIPOS_DE_PARTIDA } from '../dominio/tipos-de-partida.js';

const TAMANO_POR_OMISION = 50;
const TAMANO_MAXIMO = 200;

const fecha = z.iso.date();

const pagina = {
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(TAMANO_MAXIMO).default(TAMANO_POR_OMISION),
};

/** El rango obligatorio de un libro. */
const rango = { desde: fecha, hasta: fecha };

/** Libro Diario: rango de fechas, tipo de partida y página de partidas (50 por omisión, máximo 200). */
export const esquemaFiltroDelDiario = z.object({ ...rango, tipo: z.enum(TIPOS_DE_PARTIDA).optional(), ...pagina });

/** Libro Mayor: una cuenta o un rango de códigos, y página de cuentas (50 por omisión, máximo 200). */
export const esquemaFiltroDelMayor = z.object({
  ...rango,
  cuentaId: z.uuid().optional(),
  codigoDesde: z.string().trim().min(1).max(50).optional(),
  codigoHasta: z.string().trim().min(1).max(50).optional(),
  ...pagina,
});

/** Balance de comprobación: la fecha de corte; el rango empieza el 1 de enero de su ejercicio si no se dice. */
export const esquemaFiltroDelBalance = z.object({
  hasta: fecha,
  desde: fecha.optional(),
  nivel: z.coerce.number().int().min(1).max(20).optional(),
  antesDelCierre: z.stringbool().optional(),
});

export const esquemaFiltroDelAuxiliar = z.object({ ...rango, cuentaId: z.uuid(), terceroId: z.uuid().optional() });

export const esquemaFiltroDeHechosSinPartida = z.object({
  desde: fecha.optional(),
  hasta: fecha.optional(),
  /** Solo los que esperan una cuenta (falta un enlace). */
  codigo: z.enum(['falta_enlace']).optional(),
  ...pagina,
});

export const esquemaFiltroDePartidasPorOrigen = z.object({
  modulo: z.string().trim().min(1).max(100).optional(),
  documentoId: z.uuid().optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  ...pagina,
});

export const esquemaFiltroDeCuadraturas = z.object({ corte: fecha });

export type FiltroDelDiarioSolicitado = z.output<typeof esquemaFiltroDelDiario>;
export type FiltroDelMayorSolicitado = z.output<typeof esquemaFiltroDelMayor>;
export type FiltroDelBalanceSolicitado = z.output<typeof esquemaFiltroDelBalance>;
export type FiltroDelAuxiliarSolicitado = z.output<typeof esquemaFiltroDelAuxiliar>;
export type FiltroDeHechosSinPartidaSolicitado = z.output<typeof esquemaFiltroDeHechosSinPartida>;
export type FiltroDePartidasPorOrigenSolicitado = z.output<typeof esquemaFiltroDePartidasPorOrigen>;
export type FiltroDeCuadraturasSolicitado = z.output<typeof esquemaFiltroDeCuadraturas>;
