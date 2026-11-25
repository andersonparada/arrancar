import type { CausaDeAjuste } from './ajuste.js';
import { ConteoInvalido, ConteoNoEnCurso } from './errores-de-conteo.js';
import { textoOpcional } from './plan-de-documento.js';

export const ESTADOS_DE_CONTEO = ['en_curso', 'cerrado', 'anulado'] as const;

export type EstadoDeConteo = (typeof ESTADOS_DE_CONTEO)[number];

/** Lo que se cuenta de un artículo y lote (§5.18), en diezmilésimas de la unidad base. */
export interface LineaContable {
  articuloId: string;
  loteId: string | null;
  /** La existencia al abrir el conteo (congelada). */
  existenciaTeorica: bigint;
  /** Nula mientras no se cuenta. */
  contado: bigint | null;
}

/** La diferencia de un artículo y lote: negativa es faltante, positiva es sobrante. */
export interface DiferenciaDeConteo {
  articuloId: string;
  loteId: string | null;
  cantidad: bigint;
  causa: CausaDeAjuste;
}

/** Lo que contó quien contó: la cantidad (no negativa) y una observación opcional. */
export interface ConteoDeUnaLinea {
  contado: bigint;
  observacion: string | null;
}

/** @throws ConteoNoEnCurso si el conteo ya se cerró o se anuló. */
export function exigirEnCurso(estado: EstadoDeConteo): void {
  if (estado !== 'en_curso') throw new ConteoNoEnCurso();
}

/**
 * Revisa lo contado de un artículo: no puede ser negativo y la observación cabe en 300 caracteres.
 * @throws ConteoInvalido
 */
export function revisarConteoDeUnaLinea(conteo: ConteoDeUnaLinea): ConteoDeUnaLinea {
  if (conteo.contado < 0n) throw new ConteoInvalido('Lo contado no puede ser negativo.');
  return { contado: conteo.contado, observacion: textoOpcional(conteo.observacion, 'Observación', 300) };
}

/** @throws DocumentoInvalido si los participantes pasan de 500 caracteres. */
export const participantesValidos = (texto: string | null | undefined): string | null =>
  textoOpcional(texto, 'Participantes', 500);

/** Las líneas que nadie contó todavía. */
export const pendientesDe = (lineas: readonly Pick<LineaContable, 'contado'>[]): number =>
  lineas.filter((linea) => linea.contado === null).length;

/**
 * Lo que el conteo le difiere a la existencia de cierre (§6.10): lo no contado cuenta como cero, el faltante lleva la
 * causa `sin_causa_exceptuada` por omisión (quien aprueba la cambia y adjunta el soporte) y el sobrante, `sobrante`.
 * `existenciaAlCerrar` da la existencia de cada artículo y lote al cerrar el conteo.
 */
export function diferenciasDelConteo(
  lineas: readonly LineaContable[],
  existenciaAlCerrar: (linea: LineaContable) => bigint,
): DiferenciaDeConteo[] {
  const diferencias: DiferenciaDeConteo[] = [];
  for (const linea of lineas) {
    const cantidad = (linea.contado ?? 0n) - existenciaAlCerrar(linea);
    if (cantidad === 0n) continue;
    const causa = cantidad < 0n ? 'sin_causa_exceptuada' : 'sobrante';
    diferencias.push({ articuloId: linea.articuloId, loteId: linea.loteId, cantidad, causa });
  }
  return diferencias;
}
