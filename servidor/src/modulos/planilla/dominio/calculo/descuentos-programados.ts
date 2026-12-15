import type { ContextoDeCalculo } from './contexto.js';
import { porcentajeDe } from './dinero.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { ConceptoDelDescuentoFaltante } from './errores-de-calculo.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { esEmbargo } from '../datos-de-descuento.js';

/** Los descuentos que corren en esta planilla: ya empezaron y no es una complementaria (esa solo paga lo olvidado). */
export function descuentosQueCorren(contexto: ContextoDeCalculo): DescuentoDeCalculo[] {
  const { entrada } = contexto;
  if (entrada.complementaria) return [];
  return entrada.descuentos.filter((descuento) => descuento.fechaDeInicio <= entrada.periodo.hasta);
}

export const embargosQueCorren = (contexto: ContextoDeCalculo): DescuentoDeCalculo[] =>
  descuentosQueCorren(contexto).filter((descuento) => esEmbargo(descuento.clase));

export const otrosQueCorren = (contexto: ContextoDeCalculo): DescuentoDeCalculo[] =>
  descuentosQueCorren(contexto).filter((descuento) => !esEmbargo(descuento.clase));

/**
 * Lo que el descuento pide en esta planilla antes de aplicar los límites: su cuota, su porcentaje de la base o lo que le
 * falta al tope del mes; nunca más que su saldo.
 */
export function pedidoDe(descuento: DescuentoDeCalculo, base: number): number {
  const { forma, cuota, porcentaje, saldo, descontadoEnElMes } = descuento;
  const pedido =
    forma === 'porcentaje'
      ? porcentajeDe(base, porcentaje ?? '0')
      : forma === 'monto_mensual'
        ? Math.max(0, (cuota ?? 0) - descontadoEnElMes)
        : (cuota ?? 0);
  return saldo === null ? pedido : Math.min(pedido, Math.max(0, saldo));
}

/** La línea del recibo de un descuento: lo que se descuenta y lo que queda pendiente por falta de margen. */
export function lineaDelDescuento(
  contexto: ContextoDeCalculo,
  descuento: DescuentoDeCalculo,
  montos: { monto: number; pendiente: number },
): LineaCalculada {
  const concepto = contexto.conceptoPorId.get(descuento.conceptoId);
  if (concepto === undefined) throw new ConceptoDelDescuentoFaltante();
  const linea = lineaDe(concepto, {
    monto: montos.monto,
    origen: 'descuento_programado',
    descuentoProgramadoId: descuento.id,
  });
  return { ...linea, pendienteNoDescontado: montos.pendiente };
}

/**
 * Los descuentos que no son embargos (anticipos, préstamos de terceros, cuotas sindicales y voluntarios) como líneas con
 * su monto pedido: el neto los recorta después en su orden (§3.10, pasos 5 y 6). El porcentaje se toma de la base embargable.
 */
export function lineasDeOtrosDescuentos(contexto: ContextoDeCalculo, base: number): LineaCalculada[] {
  return otrosQueCorren(contexto)
    .map((descuento) => ({ descuento, pedido: pedidoDe(descuento, base) }))
    .filter(({ pedido }) => pedido > 0)
    .map(({ descuento, pedido }) => lineaDelDescuento(contexto, descuento, { monto: pedido, pendiente: 0 }));
}
