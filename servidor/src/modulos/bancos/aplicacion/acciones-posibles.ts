import type { CambioDeMovimiento } from '../../core/contratos/bancos.contratos.js';
import { MODULO_CUENTAS_POR_PAGAR, moduloQueMarca } from '../dominio/conceptos-reservados.js';
import type { ParteDeApertura } from '../dominio/partes-de-apertura.js';

/** Lo que se sabe de un movimiento para decidir qué se puede hacer con él. */
export interface HechosDeUnMovimiento {
  tipo: 'credito' | 'debito' | 'cheque';
  saldoInicial: boolean;
  /** La parte de la carga inicial que es; nulo si es un movimiento normal. */
  parteDeApertura: ParteDeApertura | null;
  esDeTransferencia: boolean;
  marcadoEnConciliacion: boolean;
  anulado: boolean;
  revertido: boolean;
  esInverso: boolean;
  /** Lo generó otro módulo (P6): su concepto lo fija ese módulo. */
  esDeOtroModulo: boolean;
  /** La clave de su concepto si es de sistema; con las demás condiciones de `moduloMarcado`, decide si es una nota marcada. */
  claveDelConcepto: string | null;
  /** «Pago a proveedores» no la marca: la empresa anota sus compras como pagadas, o la nota ya paga una. */
  sinMarcaDeProveedores?: boolean;
  /** Su fecha cae en un mes ya conciliado (autorizado) de su cuenta. */
  mesConciliado: boolean;
  /** Su cuenta tiene alguna conciliación, de cualquier estado. */
  cuentaConConciliaciones: boolean;
  /**
   * Los cambios que otro módulo rechaza porque lo tiene ligado, o porque lo marcó y está apagado (ver
   * `LigasDeMovimientos`). Sin dato, ninguno.
   */
  impedidos?: readonly CambioDeMovimiento[];
}

/** Lo que la pantalla puede ofrecer de una nota o de un saldo inicial. */
export interface AccionesDeMovimiento {
  puedeCorregir: boolean;
  puedeAnular: boolean;
  puedeEliminar: boolean;
  puedeReclasificar: boolean;
  /** Estructural, solo de una nota de débito: el servidor además exige que Cuentas por pagar esté activo al marcar. */
  puedeMarcar: boolean;
  puedeDesmarcar: boolean;
  /** Decir de quién es (CT-TER-B): no cambia dinero, así que procede en meses conciliados. */
  puedeAsignarTercero: boolean;
}

const esNotaSuelta = (hechos: HechosDeUnMovimiento): boolean =>
  (hechos.tipo === 'debito' || hechos.tipo === 'credito') &&
  !hechos.saldoInicial &&
  !hechos.esDeTransferencia &&
  !hechos.esInverso &&
  !hechos.esDeOtroModulo;

export const esVigente = (hechos: HechosDeUnMovimiento): boolean => !hechos.anulado && !hechos.revertido;

/**
 * El módulo para el que una nota suelta, sin origen, está marcada (VC-0b): lo dice su concepto de sistema
 * (`CONCEPTO_QUE_MARCA_PARA_MODULO`: «Pago a proveedores» → Cuentas por pagar; «Cobros a clientes» → Cuentas por cobrar).
 * Solo marca en la dirección que le toca (débito de pago, crédito de cobro). Una nota anulada o revertida conserva su concepto y sigue siendo «marcada». Nulo si no lo está.
 */
export const moduloMarcado = (hechos: HechosDeUnMovimiento): string | null => {
  const marca = esNotaSuelta(hechos) ? moduloQueMarca(hechos.claveDelConcepto, hechos.tipo) : null;
  return marca === MODULO_CUENTAS_POR_PAGAR && hechos.sinMarcaDeProveedores ? null : marca;
};

export const estaMarcada = (hechos: HechosDeUnMovimiento): boolean => moduloMarcado(hechos) !== null;

/**
 * «Limpio» es lo que se puede eliminar de verdad: nunca pasó por el banco (no está marcado en una
 * conciliación ni cae en un mes conciliado) y no tiene historia de reversión (ni revierte a otro ni
 * fue revertido) ni está anulado.
 */
export function estaLimpio(hechos: HechosDeUnMovimiento): boolean {
  const conHistoria = hechos.anulado || hechos.revertido || hechos.esInverso;
  return !conHistoria && !hechos.marcadoEnConciliacion && !hechos.mesConciliado;
}

/**
 * Las reglas del B7 para una nota o un saldo inicial. Las notas de una transferencia y los movimientos
 * de cheque se anulan o eliminan desde su transferencia o su cheque, nunca sueltos. El saldo inicial no
 * se anula: se corrige o, si la cuenta nunca se concilió, se elimina.
 */
export function accionesDeMovimiento(hechos: HechosDeUnMovimiento): AccionesDeMovimiento {
  if (hechos.saldoInicial) {
    const sinAcciones = {
      puedeCorregir: false,
      puedeAnular: false,
      puedeReclasificar: false,
      puedeMarcar: false,
      puedeDesmarcar: false,
      puedeAsignarTercero: false,
    };
    return { ...sinAcciones, puedeEliminar: !hechos.cuentaConConciliaciones };
  }
  const acciones = {
    puedeCorregir: sePuedeCorregir(hechos),
    ...accionesDeBaja(hechos),
    puedeReclasificar: sePuedeReclasificar(hechos),
    ...accionesDeMarca(hechos),
    puedeAsignarTercero: sePuedeAsignarTercero(hechos),
  };
  return sinLoImpedido(acciones, hechos.impedidos ?? []);
}

/** Solo una nota suelta, vigente, fuera de la carga inicial y de un mes ya conciliado. */
const sePuedeCorregir = (hechos: HechosDeUnMovimiento): boolean =>
  esNotaSuelta(hechos) && esVigente(hechos) && hechos.parteDeApertura === null && !hechos.mesConciliado;

/** Lo que otro módulo rechazaría no se ofrece; marcar avisa a los módulos como `reclasificar`. */
function sinLoImpedido(acciones: AccionesDeMovimiento, impedidos: readonly CambioDeMovimiento[]): AccionesDeMovimiento {
  return {
    puedeCorregir: acciones.puedeCorregir && !impedidos.includes('corregir'),
    puedeAnular: acciones.puedeAnular && !impedidos.includes('anular'),
    puedeMarcar: acciones.puedeMarcar && !impedidos.includes('reclasificar'),
    puedeEliminar: acciones.puedeEliminar && !impedidos.includes('eliminar'),
    puedeReclasificar: acciones.puedeReclasificar && !impedidos.includes('reclasificar'),
    puedeDesmarcar: acciones.puedeDesmarcar && !impedidos.includes('desmarcar'),
    puedeAsignarTercero: acciones.puedeAsignarTercero,
  };
}

/** Anular y eliminar: solo notas sueltas; lo que generó otro módulo se anula, pero no se elimina. */
function accionesDeBaja(hechos: HechosDeUnMovimiento) {
  const suelto = !hechos.esDeTransferencia && hechos.tipo !== 'cheque';
  const vigente = !hechos.anulado && !hechos.revertido && !hechos.esInverso;
  return {
    puedeAnular: suelto && vigente,
    puedeEliminar: suelto && estaLimpio(hechos) && !hechos.esDeOtroModulo,
  };
}

/** Marcar una nota vigente que no lo está, o desmarcar la que sí (CP4). */
function accionesDeMarca(hechos: HechosDeUnMovimiento) {
  const vigente = esVigente(hechos);
  return {
    puedeMarcar:
      esNotaSuelta(hechos) &&
      hechos.tipo === 'debito' &&
      vigente &&
      !estaMarcada(hechos) &&
      !hechos.sinMarcaDeProveedores,
    puedeDesmarcar: estaMarcada(hechos) && vigente,
  };
}

/** Un original suelto y vigente, fuera de la carga inicial; la marcada para Cuentas por pagar no lleva tercero. */
const sePuedeAsignarTercero = (hechos: HechosDeUnMovimiento): boolean =>
  sePuedeReclasificar(hechos) &&
  esVigente(hechos) &&
  hechos.parteDeApertura === null &&
  moduloMarcado(hechos) !== 'cuentas-por-pagar';

/** Solo un original de Bancos: ni las notas de una transferencia, ni un inverso, ni lo que generó otro módulo. */
const sePuedeReclasificar = (hechos: HechosDeUnMovimiento): boolean =>
  !hechos.esDeTransferencia && !hechos.esInverso && !hechos.esDeOtroModulo;

/** Lo que la pantalla puede ofrecer de una transferencia. */
export interface AccionesDeTransferencia {
  puedeAnular: boolean;
  puedeEliminar: boolean;
}

/** Una transferencia se anula si no está anulada, y se elimina si sus dos notas están limpias. */
export function accionesDeTransferencia(
  anulada: boolean,
  notas: { origen: HechosDeUnMovimiento; destino: HechosDeUnMovimiento },
): AccionesDeTransferencia {
  return {
    puedeAnular: !anulada,
    puedeEliminar: !anulada && estaLimpio(notas.origen) && estaLimpio(notas.destino),
  };
}
