import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { planillasDelAnticipo, type EdicionDelPago } from './edicion-de-anticipo';
import { NOMBRES_DE_FORMA_DE_PAGO_DE_ANTICIPO } from './textos-de-descuentos';

const textoDe = (opciones: readonly OpcionBuscable<string>[], valor: string | null): string =>
  opciones.find((opcion) => opcion.valor === valor)?.texto ?? '';

/** De dónde sale el dinero, en una frase: «por transferencia desde la cuenta X», «con un cheque de X», «en efectivo que entrega X». */
export function textoDelMedio(
  pago: EdicionDelPago,
  opciones: { cuentas: readonly OpcionBuscable<string>[]; chequeras: readonly OpcionBuscable<string>[] },
): string {
  if (pago.forma === 'transferencia')
    return `por transferencia desde ${textoDe(opciones.cuentas, pago.cuentaBancariaId)}`;
  if (pago.forma === 'cheque') return `con un cheque de ${textoDe(opciones.chequeras, pago.chequeraId)}`;
  return `en efectivo, sin banco, que entrega ${pago.pagador.trim()}`;
}

/** Lo que se le dice a quien va a pagar un anticipo, para que confirme sabiendo qué pasa con el dinero. */
export function resumenDelPagoDeAnticipo(datos: {
  persona: string;
  monto: string;
  pago: EdicionDelPago;
  medios: { cuentas: readonly OpcionBuscable<string>[]; chequeras: readonly OpcionBuscable<string>[] };
  cuota?: string;
  /** Solo al registrar: sin cuota, dice si se descuenta todo en la primera planilla o en al menos cinco. */
  autorizacionEscrita?: boolean;
}): string {
  const { persona, monto, pago, medios, cuota, autorizacionEscrita } = datos;
  const partes = [
    `Se entrega ${formatearMonto(monto.replace(',', '.'))} a ${persona} ${textoDelMedio(pago, medios)}.`,
    pago.forma === 'efectivo_sin_banco'
      ? 'Sin banco no hay otro control: pida que la persona firme o ponga huella.'
      : `Forma de pago: ${NOMBRES_DE_FORMA_DE_PAGO_DE_ANTICIPO[pago.forma].toLowerCase()}; queda registrada en Bancos.`,
  ];
  const plan = textoDelPlan(monto, cuota, autorizacionEscrita);
  if (plan) partes.push(plan);
  return partes.join(' ');
}

/** Cómo se va a descontar. Sin cuota no se calcula: el mínimo de planillas es configuración del servidor. */
function textoDelPlan(monto: string, cuota: string | undefined, autorizacionEscrita: boolean | undefined): string {
  const planillas = cuota ? planillasDelAnticipo(monto, cuota) : null;
  if (planillas !== null) {
    return `Se descuenta en ${planillas} ${planillas === 1 ? 'planilla' : 'planillas'}, a ${formatearMonto(cuota!.replace(',', '.'))} cada una.`;
  }
  if (autorizacionEscrita === undefined) return '';
  return autorizacionEscrita
    ? 'Se descuenta en la primera planilla, porque la persona lo pidió por escrito.'
    : 'Se descuenta en al menos cinco planillas (CT art. 99).';
}
