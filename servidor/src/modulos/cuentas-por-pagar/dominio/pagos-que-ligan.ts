import { agruparPor } from '../../core/compartido/dominio/agrupar.js';
import type { LigaDeMovimiento, MovimientoLigado } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CambioDeMovimiento } from '../../core/contratos/bancos.contratos.js';
import type { EstadoDeUnPago, FormaDePago } from './pagos.js';

/** De un pago con movimiento de Bancos, lo que decide qué cambios rechaza y cómo se explica. */
export interface PagoDeUnMovimiento {
  movimientoId: string;
  pagoId: string;
  /** El número como se escribe en Cuentas por pagar. */
  numero: string;
  forma: FormaDePago;
  estado: EstadoDeUnPago;
  montoCentavos: number;
  /** El monto del movimiento de Bancos: con él se sabe si los pagos lo aplican entero. */
  movimientoCentavos: number;
}

const CON_PAGO_VIGENTE: readonly CambioDeMovimiento[] = ['anular', 'corregir', 'desmarcar', 'eliminar', 'reclasificar'];

const liga = (situacion: LigaDeMovimiento['situacion'], documentos: LigaDeMovimiento['documentos']) =>
  ({ modulo: 'cuentas-por-pagar', clase: 'pagos', situacion, documentos }) satisfies LigaDeMovimiento;

function ligaVigente(vigentes: readonly PagoDeUnMovimiento[]): LigaDeMovimiento {
  const aplicado = vigentes.reduce((suma, pago) => suma + pago.montoCentavos, 0);
  return liga(
    aplicado < vigentes[0]!.movimientoCentavos ? 'vigente_en_parte' : 'vigente',
    vigentes.map(({ pagoId, numero }) => ({ id: pagoId, numero })),
  );
}

/** Lo que un solo movimiento tiene ligado; lo que este módulo emitió ya lo protege su origen. */
function ligadoDe(movimientoId: string, suyos: readonly PagoDeUnMovimiento[]): MovimientoLigado[] {
  const vigentes = suyos.filter(({ estado }) => estado === 'vigente');
  const ligados = vigentes.filter(({ forma }) => forma === 'nota_ligada');
  if (ligados.length > 0) return [{ movimientoId, impide: CON_PAGO_VIGENTE, liga: ligaVigente(ligados) }];
  if (vigentes.length > 0 || !suyos.some(({ forma }) => forma === 'nota_ligada')) return [];
  return [{ movimientoId, impide: ['eliminar'], liga: liga('anulada', []) }];
}

/** Las decisiones de la bandeja de cheques anulados que citan un movimiento como pago sustituto. */
export interface DecisionQueCita {
  movimientoId: string;
  vigente: boolean;
}

/**
 * Deshecha, la decisión sigue citando su pago sustituto (salvo que ya lo diga un pago): no se elimina ni, si es un
 * cheque, se blanquea, que borra su movimiento.
 */
function citadosPorDecisionesDeshechas(
  decisiones: readonly DecisionQueCita[],
  yaLigados: readonly MovimientoLigado[],
): MovimientoLigado[] {
  const vistos = new Set(yaLigados.map(({ movimientoId }) => movimientoId));
  const citados = decisiones.filter(({ movimientoId, vigente }) => !vigente && !vistos.has(movimientoId));
  return [...new Set(citados.map(({ movimientoId }) => movimientoId))].map((movimientoId) => ({
    movimientoId,
    impide: ['blanquear', 'eliminar'],
    liga: liga('anulada', []),
  }));
}

/**
 * Lo que `AtenderMovimientoPorCambiar` rechazaría: con una nota ligada vigente, todo; con solo pagos anulados o una
 * decisión deshecha, lo que borra el movimiento (la llave lo sigue citando). Los pagos llegan en el orden en que se
 * quieren mostrar.
 */
export function movimientosLigadosAPagos(
  pagos: readonly PagoDeUnMovimiento[],
  decisiones: readonly DecisionQueCita[] = [],
): MovimientoLigado[] {
  const dePagos = [...agruparPor(pagos, (pago) => pago.movimientoId)].flatMap(([movimientoId, suyos]) =>
    ligadoDe(movimientoId, suyos),
  );
  return [...dePagos, ...citadosPorDecisionesDeshechas(decisiones, dePagos)];
}
