import { deDiezmilesimas } from './decimales.js';
import {
  DevolucionDeVentaAntesDeLaSalida,
  DevolucionDeVentaDeVariasBodegas,
  DevolucionDeVentaMayorQueLaSalida,
} from './errores-de-venta.js';
import {
  exigirRenglones,
  SIN_DESTINO,
  textoObligatorio,
  textoOpcional,
  type OrigenDelDocumento,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

/** Una salida de venta vigente y lo que ya se le devolvió. */
export interface SalidaDevolvible {
  movimientoId: string;
  articuloId: string;
  bodegaId: string;
  loteId: string | null;
  /** El documento `salida_por_venta` de Inventarios. */
  documentoId: string;
  /** El tipo de inventario con que salió. */
  tipoDeInventario?: string;
  /** Fecha de la salida (AAAA-MM-DD): la devolución no puede ser anterior. */
  fecha: string;
  /** Diezmilésimas de la unidad base, mayor que cero. */
  cantidad: bigint;
  /** Σ de las devoluciones vigentes de esta salida. */
  devuelta: bigint;
}

/** Un renglón devuelto: la salida y la cantidad ya pasada a la unidad base. */
export interface RenglonDeVentaDevuelto {
  salida: SalidaDevolvible;
  renglon: RenglonDePlan;
}

export interface DevolucionDeVentaEscrita {
  fecha: string;
  origen: OrigenDelDocumento;
  observaciones: string | null;
  renglones: readonly RenglonDeVentaDevuelto[];
}

function devueltoPorSalida(renglones: readonly RenglonDeVentaDevuelto[]) {
  const totales = new Map<string, { salida: SalidaDevolvible; total: bigint }>();
  for (const { salida, renglon } of renglones) {
    const actual = totales.get(salida.movimientoId) ?? { salida, total: 0n };
    totales.set(salida.movimientoId, { salida, total: actual.total + renglon.cantidad });
  }
  return totales;
}

function exigirCantidades(renglones: readonly RenglonDeVentaDevuelto[]): void {
  for (const { salida, total } of devueltoPorSalida(renglones).values()) {
    const disponible = salida.cantidad - salida.devuelta;
    if (total > disponible) throw new DevolucionDeVentaMayorQueLaSalida(deDiezmilesimas(disponible));
  }
}

/**
 * Revisa la devolución de una venta (§7.1, A-15): la mercadería vuelve a la bodega de la que salió, al costo **vigente de
 * su salida** (el motor lo calcula y lo sigue si el costo de la salida cambia). Nunca más de lo que salió, ni antes de
 * la salida.
 * @throws DocumentoInvalido si no hay renglones o alguna cantidad no es positiva.
 * @throws DevolucionDeVentaDeVariasBodegas, DevolucionDeVentaMayorQueLaSalida, DevolucionDeVentaAntesDeLaSalida.
 */
export function planDeDevolucionDeVenta(escrita: DevolucionDeVentaEscrita): PlanDeDocumento {
  const { renglones } = escrita;
  exigirRenglones(renglones.map(({ renglon }) => renglon));
  if (new Set(renglones.map(({ salida }) => salida.bodegaId)).size > 1) throw new DevolucionDeVentaDeVariasBodegas();
  if (renglones.some(({ salida }) => salida.fecha > escrita.fecha)) throw new DevolucionDeVentaAntesDeLaSalida();
  exigirCantidades(renglones);
  return {
    ...SIN_DESTINO,
    clase: 'devolucion_de_venta',
    fecha: escrita.fecha,
    bodegaId: renglones[0]!.salida.bodegaId,
    moduloDeOrigen: textoObligatorio(escrita.origen.modulo, 'Módulo de origen', 60),
    documentoDeOrigenId: escrita.origen.documentoId,
    observaciones: textoOpcional(escrita.observaciones, 'Observaciones', 500),
    renglones: renglones.map(({ salida, renglon }) => ({
      ...renglon,
      costoTotal: 0n,
      movimientoDeOrigenId: salida.movimientoId,
    })),
    avisos: [],
  };
}
