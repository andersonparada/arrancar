import { proporcion } from './costeo/escalas.js';
import { deDiezmilesimas } from './decimales.js';
import { DevolucionMayorQueLoPorFacturar } from './errores-de-por-facturar.js';
import { DevolucionAntesDeLaEntrada } from './errores-de-recepcion.js';
import {
  exigirRenglones,
  SIN_DESTINO,
  textoObligatorio,
  textoOpcional,
  type DatosPorFacturar,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

/** Un movimiento de una entrada por facturar y lo que ya se le devolvió, ligó a facturas o dio de baja. */
export interface SaldoDeEntrada {
  movimientoId: string;
  articuloId: string;
  loteId: string | null;
  /** Diezmilésimas de la unidad base. */
  cantidad: bigint;
  devuelta: bigint;
  ligada: bigint;
  deBaja: bigint;
  /** El costo estimado con que entró, en centavos: la deuda por facturar. */
  costoCentavos: bigint;
  /** La deuda que ya se quitó con devoluciones, ligas y bajas vigentes. */
  costoQuitado: bigint;
}

export const porFacturarDe = (saldo: SaldoDeEntrada): bigint =>
  saldo.cantidad - saldo.devuelta - saldo.ligada - saldo.deBaja;

/** La deuda que quita devolver, ligar o dar de baja `cantidad`: por tramos, y el último toma los centavos que falten. */
export function costoDelTramo(saldo: SaldoDeEntrada, cantidad: bigint): bigint {
  const queda = saldo.costoCentavos - saldo.costoQuitado;
  if (cantidad === porFacturarDe(saldo)) return queda;
  const tramo = proporcion(saldo.costoCentavos, cantidad, saldo.cantidad);
  return tramo < queda ? tramo : queda;
}

export interface RenglonPorDevolver {
  saldo: SaldoDeEntrada;
  renglon: RenglonDePlan;
}

export interface DevolucionPorFacturarEscrita extends DatosPorFacturar {
  fecha: string;
  entrada: { id: string; fecha: string; bodegaId: string };
  motivo: string;
  seLaLlevo: string;
  observaciones: string | null;
  renglones: readonly RenglonPorDevolver[];
}

/** Cada renglón con la deuda que quita; dos renglones del mismo movimiento van sumando. */
function renglonesDevueltos(renglones: readonly RenglonPorDevolver[]): RenglonDePlan[] {
  const saldos = new Map<string, SaldoDeEntrada>();
  return renglones.map(({ saldo: escrito, renglon }) => {
    const saldo = saldos.get(escrito.movimientoId) ?? escrito;
    const porFacturar = porFacturarDe(saldo);
    if (renglon.cantidad > porFacturar) throw new DevolucionMayorQueLoPorFacturar(deDiezmilesimas(porFacturar));
    const monto = costoDelTramo(saldo, renglon.cantidad);
    const devuelta = saldo.devuelta + renglon.cantidad;
    saldos.set(saldo.movimientoId, { ...saldo, devuelta, costoQuitado: saldo.costoQuitado + monto });
    return { ...renglon, movimientoDeOrigenId: saldo.movimientoId, montoDeNota: monto };
  });
}

/**
 * Devolver antes de la factura: sale al costo estimado de su entrada, nunca al promedio, y baja lo que está por
 * facturar. Lo ya facturado se devuelve con nota de crédito.
 * @throws DevolucionMayorQueLoPorFacturar, DevolucionAntesDeLaEntrada, DocumentoInvalido.
 */
export function planDeDevolucionPorFacturar(datos: DevolucionPorFacturarEscrita): PlanDeDocumento {
  const escritos = datos.renglones.map(({ renglon }) => renglon);
  exigirRenglones(escritos);
  if (datos.fecha < datos.entrada.fecha) throw new DevolucionAntesDeLaEntrada();
  return {
    ...SIN_DESTINO,
    clase: 'devolucion_por_facturar',
    fecha: datos.fecha,
    bodegaId: datos.entrada.bodegaId,
    documentoRelacionadoId: datos.entrada.id,
    proveedorId: datos.proveedorId,
    cuentaId: datos.cuentaId,
    claveDeIdempotencia: datos.claveDeIdempotencia,
    hashDelContenido: datos.hashDelContenido,
    soporte: textoObligatorio(datos.motivo, 'Motivo', 150),
    entregadoA: textoObligatorio(datos.seLaLlevo, 'Quién se lo llevó', 150),
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    renglones: renglonesDevueltos(datos.renglones),
    avisos: [],
  };
}
