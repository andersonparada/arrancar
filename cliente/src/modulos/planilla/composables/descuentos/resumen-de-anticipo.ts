import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { PlanDeAnticipo } from '../../servicios/descuentos.tipos';
import { planillasDelAnticipo, type EdicionDelPago } from './edicion-de-anticipo';
import { NOMBRES_DE_FORMA_DE_PAGO_DE_ANTICIPO, formatearPorcentaje } from './textos-de-descuentos';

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
  if (pago.forma === 'dinero_guardado') {
    return `en efectivo del dinero guardado de las ventas, que entrega ${pago.pagador.trim()}`;
  }
  return `en efectivo, sin banco, que entrega ${pago.pagador.trim()}`;
}

/** Registrar sin medio de pago: no sale dinero ahora; lo entrega quien tenga acceso y recién entonces se descuenta. */
export function resumenDelRegistroPorPagar(datos: {
  persona: string;
  monto: string;
  cuota?: string;
  autorizacionEscrita?: boolean;
  /** El plan que calculó el servidor con las reglas de la empresa. */
  plan?: PlanDeAnticipo;
}): string {
  const { persona, monto, cuota, autorizacionEscrita } = datos;
  const partes = [
    `Se registra un anticipo de ${formatearMonto(sinMiles(monto))} para ${persona} y queda por pagar; lo paga quien tenga permiso de pagar anticipos. Se descontará cuando se entregue.`,
  ];
  const plan = textoDelPlan({ monto, cuota, autorizacionEscrita, plan: datos.plan });
  if (plan) partes.push(plan);
  return partes.join(' ');
}

const AVISO_DE_POSIBLE_PAGO_PENDIENTE =
  'Si su empresa separa las funciones o el pago necesita aprobación, queda por pagar y lo paga otra persona; se descontará cuando se entregue.';

/** Qué control queda según cómo sale el dinero. */
function lineaDelControl(forma: EdicionDelPago['forma']): string {
  const firma = 'pida que la persona firme o ponga huella, y guarde ese papel.';
  if (forma === 'efectivo_sin_banco') return `Sin banco no hay otro control: ${firma}`;
  if (forma === 'dinero_guardado') return `No lo anote aparte como salida: ya queda anotada. Además, ${firma}`;
  const nombre = NOMBRES_DE_FORMA_DE_PAGO_DE_ANTICIPO[forma].toLowerCase();
  return `Forma de pago: ${nombre}; queda registrada en el libro de bancos.`;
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
  plan?: PlanDeAnticipo;
  /** Solo al registrar: el servidor puede dejarlo por pagar aunque se elija el medio. */
  alRegistrar?: boolean;
}): string {
  const { persona, monto, pago, medios, cuota, autorizacionEscrita } = datos;
  const partes = [
    `Se entrega ${formatearMonto(sinMiles(monto))} a ${persona} ${textoDelMedio(pago, medios)}.`,
    lineaDelControl(pago.forma),
  ];
  const plan = textoDelPlan({ monto, cuota, autorizacionEscrita, plan: datos.plan });
  if (plan) partes.push(plan);
  if (datos.alRegistrar === true) partes.push(AVISO_DE_POSIBLE_PAGO_PENDIENTE);
  return partes.join(' ');
}

/** El plan que calculó el servidor: la cuota y en cuántas planillas, o el porcentaje de la base. */
export function textoDelPlanDelServidor(plan: PlanDeAnticipo): string {
  if (plan.forma === 'vale_del_periodo') {
    return `Es un vale del período: se descuenta completo en la planilla de su fecha. Lo que no quepa se cobra en las siguientes, en ${plan.periodosMinimos} períodos.`;
  }
  if (plan.cuota === null || plan.planillas === null) {
    return `Se descuenta el ${formatearPorcentaje(plan.porcentaje ?? 0)} de la base de cada planilla hasta cubrir ${formatearMonto(plan.monto)}.`;
  }
  const { planillas } = plan;
  const cuando =
    planillas === 1
      ? 'todo en la primera planilla'
      : `en ${planillas} planillas, a ${formatearMonto(plan.cuota)} cada una`;
  return `Se descuenta ${cuando}.`;
}

/** Cómo se va a descontar: lo que calculó el servidor; si no lo hay, la cuota escrita o una frase general. */
function textoDelPlan(datos: {
  monto: string;
  cuota: string | undefined;
  autorizacionEscrita: boolean | undefined;
  plan: PlanDeAnticipo | undefined;
}): string {
  const { monto, cuota, autorizacionEscrita, plan } = datos;
  if (plan) return textoDelPlanDelServidor(plan);
  const planillas = cuota ? planillasDelAnticipo(monto, cuota) : null;
  if (planillas !== null) {
    return `Se descuenta en ${planillas} ${planillas === 1 ? 'planilla' : 'planillas'}, a ${formatearMonto(sinMiles(cuota!))} cada una.`;
  }
  if (autorizacionEscrita === undefined) return '';
  return autorizacionEscrita
    ? 'Se descuenta en la primera planilla, porque la persona lo pidió por escrito.'
    : 'Se descuenta en varias planillas, según el plazo mínimo de la empresa (CT art. 99).';
}
