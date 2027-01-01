import { cuentaComoParto, type TipoDeParto } from './reglas-del-parto.js';

/** Por qué cambió la categoría o el propósito del animal (`docs/modulos/diseno-ganaderia.md` §5.8). */
export const MOTIVOS_DE_CATEGORIA = [
  'alta',
  'destete',
  'castracion',
  'primer_parto',
  'edad',
  'descarte',
  'manual',
] as const;
export type MotivoDeCategoria = (typeof MOTIVOS_DE_CATEGORIA)[number];

/** Los motivos que el usuario elige al reclasificar; `alta` es solo la primera categoría de cada animal. */
export const MOTIVOS_ELEGIBLES_DE_CATEGORIA = [
  'destete',
  'castracion',
  'primer_parto',
  'edad',
  'descarte',
  'manual',
] as const satisfies readonly MotivoDeCategoria[];

/** Lo que se sabe para decidir si el parto corrige la categoría con que entró el animal. */
export interface CambioPorElParto {
  /** La categoría vigente: desde cuándo y por qué empezó. */
  vigente: { desde: string; motivo: MotivoDeCategoria; proposito: string };
  pedido: { fecha: string; motivo: MotivoDeCategoria; proposito: string };
  /** Los partos vigentes de la hembra. */
  partos: readonly { fecha: string; tipo: TipoDeParto }[];
}

/**
 * Si el parto es del mismo día en que se dio de alta al animal, la categoría del alta se corrige sin abrir otra: no
 * hubo un día en que fuera la anterior. Solo con un parto de cría de esa fecha y sin cambiar el propósito.
 */
export function corrigeLaCategoriaDelAlta({ vigente, pedido, partos }: CambioPorElParto): boolean {
  const delMismoDia = vigente.motivo === 'alta' && pedido.fecha === vigente.desde;
  if (!delMismoDia || pedido.motivo !== 'primer_parto' || pedido.proposito !== vigente.proposito) return false;
  return partos.some((parto) => parto.fecha === pedido.fecha && cuentaComoParto(parto.tipo));
}
