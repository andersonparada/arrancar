import { deDiezmilesimas } from './decimales.js';
import type { UsoDeLaObra } from './documento.js';
import {
  DevolucionDeObraAntesDeLaSalida,
  DevolucionDeObraDeVariasSalidas,
  DevolucionDeObraMayorQueLaSalida,
} from './errores-de-activo-fijo.js';
import {
  exigirRenglones,
  SIN_DESTINO,
  textoOpcional,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

/** Una salida a obra vigente del kardex y lo que ya se le devolvió. */
export interface SalidaDeObra {
  movimientoId: string;
  articuloId: string;
  bodegaId: string;
  loteId: string | null;
  /** El documento `salida_por_consumo` con destino a obra. */
  documentoId: string;
  /** El activo en construcción que recibió el costo de la salida. */
  activoFijoId: string;
  usoDeLaObra: UsoDeLaObra;
  /** Fecha de la salida (AAAA-MM-DD): la devolución no puede ser anterior. */
  fecha: string;
  /** Diezmilésimas de la unidad base, mayor que cero. */
  cantidad: bigint;
  /** Σ de las devoluciones vigentes de esta salida. */
  devuelta: bigint;
}

export interface RenglonDeObraDevuelto {
  salida: SalidaDeObra;
  renglon: RenglonDePlan;
}

export interface DevolucionDeObraEscrita {
  fecha: string;
  observaciones: string | null;
  renglones: readonly RenglonDeObraDevuelto[];
}

function exigirCantidades(renglones: readonly RenglonDeObraDevuelto[]): void {
  const totales = new Map<string, { salida: SalidaDeObra; total: bigint }>();
  for (const { salida, renglon } of renglones) {
    const actual = totales.get(salida.movimientoId) ?? { salida, total: 0n };
    totales.set(salida.movimientoId, { salida, total: actual.total + renglon.cantidad });
  }
  for (const { salida, total } of totales.values()) {
    const disponible = salida.cantidad - salida.devuelta;
    if (total > disponible) throw new DevolucionDeObraMayorQueLaSalida(deDiezmilesimas(disponible));
  }
}

/**
 * Revisa la devolución de obra (U-7): la mercadería vuelve a la bodega de la que salió, al costo **vigente de su salida**
 * (el motor lo calcula y lo sigue), y el documento queda ligado a la salida. Nunca más de lo que salió, ni antes de la
 * salida, y de una sola salida.
 * @throws DocumentoInvalido si no hay renglones o alguna cantidad no es positiva.
 * @throws DevolucionDeObraDeVariasSalidas, DevolucionDeObraMayorQueLaSalida, DevolucionDeObraAntesDeLaSalida.
 */
export function planDeDevolucionDeObra(escrita: DevolucionDeObraEscrita): PlanDeDocumento {
  const { renglones } = escrita;
  exigirRenglones(renglones.map(({ renglon }) => renglon));
  const primera = renglones[0]!.salida;
  if (renglones.some(({ salida }) => salida.documentoId !== primera.documentoId))
    throw new DevolucionDeObraDeVariasSalidas();
  if (primera.fecha > escrita.fecha) throw new DevolucionDeObraAntesDeLaSalida();
  exigirCantidades(renglones);
  return {
    ...SIN_DESTINO,
    clase: 'devolucion_de_obra',
    fecha: escrita.fecha,
    bodegaId: primera.bodegaId,
    documentoRelacionadoId: primera.documentoId,
    observaciones: textoOpcional(escrita.observaciones, 'Observaciones', 500),
    renglones: renglones.map(({ salida, renglon }) => ({
      ...renglon,
      costoTotal: 0n,
      movimientoDeOrigenId: salida.movimientoId,
    })),
    avisos: [],
  };
}
