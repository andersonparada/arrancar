import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { EstadoDeDescuento } from '../datos-de-descuento.js';
import { esFechaIso } from '../fecha-iso.js';
import { motivoValido } from '../motivos-de-planilla.js';
import { ReintegroExcedeLoDescontado, ReintegroInvalido } from './errores-de-abono.js';

/** Lo que del descuento decide cuánto se puede reintegrar, en centavos. */
export interface CifrasParaReintegrar {
  estado: EstadoDeDescuento;
  descontadoCentavos: number;
  reintegradoCentavos: number;
  /** Registrado para pagarse después por Bancos: todavía no cambia el saldo, pero ya está comprometido. */
  porPagarCentavos?: number;
  /** Negativo si se le cobró de más; `null` sin monto total. */
  saldoCentavos: number | null;
}

/**
 * Lo más que se puede devolver (§37.4, P-8d-3): de un descuento vigente, lo descontado en planillas aprobadas que no se
 * haya reintegrado; de uno terminado, solo lo que se cobró de más (deja el saldo en cero, sin reabrirlo).
 */
export function maximoAReintegrar(cifras: CifrasParaReintegrar): number {
  const { estado, descontadoCentavos, reintegradoCentavos, porPagarCentavos = 0, saldoCentavos } = cifras;
  const descontado = Math.max(0, descontadoCentavos - reintegradoCentavos - porPagarCentavos);
  if (estado === 'vigente') return descontado;
  if (estado !== 'terminado') return 0;
  return saldoCentavos === null ? descontado : Math.max(0, -saldoCentavos - porPagarCentavos);
}

/**
 * Revisa un reintegro: fecha real, monto mayor que cero y hasta el máximo, y motivo de 10 a 300 letras.
 * @returns el motivo sin espacios sobrantes.
 * @throws ReintegroInvalido o ReintegroExcedeLoDescontado.
 */
export function validarReintegro(
  datos: { montoCentavos: number; fecha: string; motivo: string; condonado?: boolean | undefined },
  maximoCentavos: number,
): string {
  if (!esFechaIso(datos.fecha)) throw new ReintegroInvalido('La fecha del reintegro no es válida.');
  if (datos.montoCentavos <= 0) throw new ReintegroInvalido('El reintegro debe ser mayor que cero.');
  const motivo = motivoValido(datos.motivo);
  if (motivo === null) throw new ReintegroInvalido('Escriba el motivo (de 10 a 300 caracteres).');
  if (datos.montoCentavos > maximoCentavos)
    throw new ReintegroExcedeLoDescontado(deCentavos(maximoCentavos), datos.condonado);
  return motivo;
}
