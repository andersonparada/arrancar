import { deDiezmilesimas } from './decimales.js';
import { costoDelTramo, porFacturarDe, type SaldoDeEntrada } from './devolucion-por-facturar.js';
import { DevolucionMayorQueLoPorFacturar } from './errores-de-por-facturar.js';
import { SIN_DESTINO, type PlanDeDocumento, type RenglonDePlan } from './plan-de-documento.js';

/**
 * Por qué se quita una deuda que nunca se facturará (§7). Anotada por error no es baja (se anula la entrada) y la que
 * sí se debe se documenta con un recibo.
 */
export const CLASES_DE_BAJA = ['bonificacion', 'regalo', 'deuda_perdonada'] as const;
export type ClaseDeBaja = (typeof CLASES_DE_BAJA)[number];

/** Solo la bonificación de una compra baja el costo de la mercadería; las otras van a otros ingresos. */
export const bajaElCosto = (clase: ClaseDeBaja): boolean => clase === 'bonificacion';

export interface TramoDeBaja {
  saldo: SaldoDeEntrada;
  cantidad: bigint;
  /** La deuda que quita, en centavos. */
  monto: bigint;
}

/** @throws DevolucionMayorQueLoPorFacturar si se pide más de lo pendiente. */
export function tramoDeBaja(saldo: SaldoDeEntrada, cantidad: bigint): TramoDeBaja {
  const pendiente = porFacturarDe(saldo);
  if (cantidad > pendiente) throw new DevolucionMayorQueLoPorFacturar(deDiezmilesimas(pendiente));
  return { saldo, cantidad, monto: costoDelTramo(saldo, cantidad) };
}

export interface RebajaDeBonificacion {
  fecha: string;
  bajaId: string;
  motivo: string;
  tramo: TramoDeBaja;
}

const renglonDe = ({ saldo, monto }: TramoDeBaja): RenglonDePlan => ({
  articuloId: saldo.articuloId,
  loteId: null,
  cantidad: 0n,
  cantidadEscrita: null,
  unidadEscritaId: null,
  costoTotal: 0n,
  movimientoDeOrigenId: saldo.movimientoId,
  reparto: { base: 'valor', parte: -monto },
});

/**
 * La bonificación baja el costo de lo que sigue en bodega y de lo que ya salió. Es un documento de solo valor, sin
 * línea del libro, ligado a su baja para que no se anule por otro camino.
 */
export function planDeRebajaPorBonificacion({ fecha, bajaId, motivo, tramo }: RebajaDeBonificacion): PlanDeDocumento {
  return {
    ...SIN_DESTINO,
    clase: 'rebaja_de_costo',
    fecha,
    bodegaId: null,
    moduloDeOrigen: 'inventarios',
    documentoDeOrigenId: bajaId,
    observaciones: `Bonificación: ${motivo}`.slice(0, 500),
    renglones: [renglonDe(tramo)],
    avisos: [],
  };
}
