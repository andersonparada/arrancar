import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../dominio/centavos.js';
import type { PropiedadesDeMovimiento } from '../dominio/propiedades-de-movimiento.js';
import { CorreccionRequiereAprobacion } from './errores-de-aprobaciones.js';
import type { PuertaDeAprobacion } from './puerta-de-aprobacion.js';

/** Cómo queda la nota que se corrige. */
export interface NotaCorregida {
  tipo: 'credito' | 'debito';
  fecha: string;
  monto: string;
  beneficiario: string | null;
  /** Si el concepto con el que queda la nota pide aprobación. */
  pideElConcepto: boolean;
}

/** El nombre sin acentos, mayúsculas ni espacios a los lados: «Juan Pérez» y «JUAN PEREZ» son el mismo. */
const nombreParaComparar = (nombre: string | null): string =>
  (nombre ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** Lo de otro módulo, de una transferencia o del saldo inicial no pasa por aprobación (y `corregir` ya lo rechaza). */
const esUnaNotaSuelta = ({ saldoInicial, moduloDeOrigen, transferenciaId }: PropiedadesDeMovimiento): boolean =>
  !saldoInicial && moduloDeOrigen === null && transferenciaId === null;

/** Si la corrección toca lo que decidió la aprobación: sube el monto, cambia el beneficiario o la nota pasa a ser débito. */
function tocaLoAprobado(anterior: PropiedadesDeMovimiento, nueva: NotaCorregida): boolean {
  if (anterior.tipo !== 'debito') return true;
  const sube = aCentavos(nueva.monto) > aCentavos(anterior.monto);
  return sube || nombreParaComparar(nueva.beneficiario) !== nombreParaComparar(anterior.beneficiario);
}

/**
 * Corregir una nota de débito que pide aprobación no puede esquivarla (Q-A8): si sube el monto, cambia el beneficiario
 * o pasa de crédito a débito, y el resultado pediría aprobación, se rechaza («anúlela y solicite otra»). La fecha, la
 * referencia y las observaciones se corrigen como siempre.
 * @throws CorreccionRequiereAprobacion
 */
export async function exigirCorreccionSinAprobacion(
  aprobaciones: PuertaDeAprobacion,
  operador: Operador,
  { anterior, nueva }: { anterior: PropiedadesDeMovimiento; nueva: NotaCorregida },
): Promise<void> {
  if (nueva.tipo !== 'debito' || !esUnaNotaSuelta(anterior) || !tocaLoAprobado(anterior, nueva)) return;
  const { aprobadores } = await aprobaciones.evaluar(operador, {
    tipo: 'nota_de_debito',
    pideElConcepto: nueva.pideElConcepto,
    cuentaDestinoId: null,
    cuentaBancariaId: anterior.cuentaBancariaId,
    fecha: nueva.fecha,
    monto: nueva.monto,
    beneficiario: nueva.beneficiario,
    excluirMovimientoId: anterior.id.valor,
  });
  if (aprobadores > 0) throw new CorreccionRequiereAprobacion();
}
