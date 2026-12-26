import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Pago, Retiro } from '../../servicios/pagos.tipos';
import { NOMBRE_DE_LO_GUARDADO } from './nombre-de-lo-guardado';
import {
  NOMBRES_DE_DESTINO_DEL_FALTANTE,
  NOMBRES_DE_FORMA_DE_PAGO,
  NOMBRES_DE_FORMA_DE_RETIRO,
} from './textos-de-pagos';

export const numeroDelPago = (pago: Pick<Pago, 'numero' | 'anio'>): string => numeroConAnio(pago.numero, pago.anio);
export const numeroDelRetiro = (retiro: Pick<Retiro, 'numero' | 'anio'>): string =>
  numeroConAnio(retiro.numero, retiro.anio);

const conMonto = (etiqueta: string, monto: string | null): DetalleDeRegistro[] =>
  monto === null ? [] : [{ etiqueta, valor: formatearMonto(monto) }];

/** Un pago anulado ya no tiene recibos vigentes: se cuentan los que tuvo, que son los de su total. */
const personasDe = (pago: Pago): number =>
  pago.estado === 'anulado' ? pago.recibos.length : pago.recibos.filter((recibo) => recibo.vigente).length;

/** El día de entrega manda en la boleta y el ISR; si difiere del de los libros, se dicen los dos. */
function fechasDe({ fecha, fechaDeEntrega }: Pago): DetalleDeRegistro[] {
  if (!fechaDeEntrega) return [{ etiqueta: 'Fecha', valor: formatearFecha(fecha) }];
  return [
    { etiqueta: 'Entregado el', valor: formatearFecha(fechaDeEntrega) },
    { etiqueta: 'En libros', valor: formatearFecha(fecha) },
  ];
}

/** De dónde viene un pago corregido y qué se le hizo. */
function correccionesDe(pago: Pago): DetalleDeRegistro[] {
  const { reemplazaA, reemplazadoPor, corregidoEn, corregidoPorNombre, motivoDeCorreccion } = pago;
  const porQuien = corregidoPorNombre ? ` por ${corregidoPorNombre}` : '';
  return [
    ...(reemplazaA ? [{ etiqueta: 'Sustituye al pago', valor: numeroDelPago(reemplazaA) }] : []),
    ...(reemplazadoPor ? [{ etiqueta: 'Corregido por el pago', valor: numeroDelPago(reemplazadoPor) }] : []),
    ...(corregidoEn
      ? [
          {
            etiqueta: 'Corregido',
            valor: `${formatearFecha(corregidoEn)}${porQuien}: ${motivoDeCorreccion}`,
            largo: true,
          },
        ]
      : []),
  ];
}

/** Lo que dice la tarjeta de un pago en la lista. */
export function detallesDeLaTarjetaDePago(pago: Pago): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Forma', valor: NOMBRES_DE_FORMA_DE_PAGO[pago.forma] },
    ...fechasDe(pago),
    { etiqueta: 'Personas', valor: String(personasDe(pago)) },
    ...conMonto('Total', pago.monto),
  ];
}

/** Los datos de la ficha de un pago, con el motivo si se anuló. */
export function detallesDeLaFichaDePago(pago: Pago): DetalleDeRegistro[] {
  const detalles = detallesDeLaTarjetaDePago(pago);
  if (pago.pagador) detalles.push({ etiqueta: 'Pagó', valor: pago.pagador });
  if (pago.salioDelDineroGuardado) detalles.push({ etiqueta: 'Salió', valor: NOMBRE_DE_LO_GUARDADO });
  detalles.push(...correccionesDe(pago));
  if (pago.estado === 'anulado') {
    detalles.push(
      { etiqueta: 'Anulado el', valor: pago.fechaDeAnulacion ? formatearFecha(pago.fechaDeAnulacion) : '' },
      { etiqueta: 'Motivo de la anulación', valor: pago.motivoDeAnulacion ?? '', largo: true },
    );
  }
  return detalles;
}

/** Lo que dice la tarjeta de un retiro en la lista. */
export function detallesDeLaTarjetaDeRetiro(retiro: Retiro): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Custodio', valor: retiro.custodio },
    { etiqueta: 'Fecha', valor: formatearFecha(retiro.fecha) },
    ...conMonto('Retirado', retiro.monto),
    ...(retiro.estado === 'abierto' ? conMonto('Por repartir', retiro.disponible) : []),
  ];
}

/** Los datos de la ficha de un retiro: lo repartido, lo que sobró y faltó, y el motivo si se anuló. */
export function detallesDeLaFichaDeRetiro(retiro: Retiro): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cómo se retiró', valor: NOMBRES_DE_FORMA_DE_RETIRO[retiro.forma] },
    ...detallesDeLaTarjetaDeRetiro(retiro),
    ...conMonto('Repartido', retiro.repartido),
  ];
  if (retiro.estado === 'liquidado') {
    detalles.push(...conMonto('Se devolvió', retiro.sobrante), ...conMonto('Faltó', retiro.faltante));
    if (retiro.destinoDelFaltante) {
      detalles.push(
        { etiqueta: 'Destino del faltante', valor: NOMBRES_DE_DESTINO_DEL_FALTANTE[retiro.destinoDelFaltante] },
        { etiqueta: 'Motivo del faltante', valor: retiro.motivoDeFaltante ?? '', largo: true },
      );
    }
  }
  if (retiro.estado === 'anulado') {
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: retiro.motivoDeAnulacion ?? '', largo: true });
  }
  return detalles;
}

/** Lo más reciente primero: por fecha y, en la misma fecha, por número. */
export function masRecientesPrimero<T extends { fecha: string; numero: number }>(registros: readonly T[]): T[] {
  return [...registros].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.numero - a.numero);
}
