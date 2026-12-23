import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { ReciboConSaldo } from '../../servicios/tipos-de-saldos';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';
import type { ResumenDeAplicacion } from '../aplicaciones/edicion-de-aplicacion';

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

export const tituloDelRecibo = ({ numeroImpreso }: Pick<ReciboConSaldo, 'numeroImpreso'>): string =>
  `Recibo ${numeroImpreso ?? 'sin número'}`;

/** «10/03/2026 · Directo (sin caja ni banco) · efectivo». */
export function detalleDelRecibo({ fecha, forma, medio }: Pick<ReciboConSaldo, 'fecha' | 'forma' | 'medio'>): string {
  const partes = [formatearFecha(fecha), NOMBRES_DE_FORMA[forma]];
  if (medio) partes.push(NOMBRES_DE_MEDIO[medio].toLowerCase());
  return partes.join(' · ');
}

/** El recibo visto como lo que se reparte entre facturas: su saldo libre y si es de control. */
export const origenAplicable = (recibo: ReciboConSaldo) => ({ saldo: recibo.libre, deControl: recibo.deControl });

export function resumenDeAplicarRecibo(recibo: ReciboConSaldo, resumen: ResumenDeAplicacion, cliente: string): string {
  const facturas = resumen.facturas === 1 ? '1 factura' : `${resumen.facturas} facturas`;
  const sobra =
    resumen.restanteCentavos > 0
      ? ` Quedarán ${formatearMonto(centavosATexto(resumen.restanteCentavos))} a favor en este recibo.`
      : ' El recibo quedará sin saldo a favor.';
  return (
    `${tituloDelRecibo(recibo)} de ${cliente} pagará ${formatearMonto(centavosATexto(resumen.aplicadoCentavos))} ` +
    `de ${facturas}.${sobra} Si se equivoca, puede quitarlo desde la ficha del cobro.`
  );
}

export interface EdicionDeCruce {
  cargoId: string | null;
  monto: string;
  motivo: string;
}

/** Lo que se propone cruzar: lo libre del recibo, sin pasar lo que debe la factura. */
export function montoDelCruce(recibo: ReciboConSaldo, factura: SaldoDeDocumento | undefined): string {
  if (!factura) return '';
  return centavosATexto(Math.min(centavosDe(recibo.libre), centavosDe(factura.saldo)));
}

export function erroresDeCruce(
  edicion: EdicionDeCruce,
  recibo: ReciboConSaldo,
  facturas: readonly SaldoDeDocumento[],
): Record<string, string> {
  const errores: Record<string, string> = {};
  const factura = facturas.find(({ id }) => id === edicion.cargoId);
  if (!factura) errores.cargoId = 'Elija la factura que se va a pagar.';
  const centavos = centavosDe(edicion.monto);
  const maximo = centavosDe(montoDelCruce(recibo, factura));
  if (centavos <= 0) errores.monto = 'Escriba un monto mayor que cero, con hasta dos decimales.';
  else if (factura && centavos > maximo) errores.monto = `No puede pasar de ${formatearMonto(centavosATexto(maximo))}.`;
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba el motivo del cruce: queda registrado.';
  return errores;
}
