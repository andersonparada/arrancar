import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Declaracion, PagoDeIsr, VistaPreviaDeDeclaracion } from '../../servicios/declaraciones.tipos';
import { nombreDelMes } from './mes-de-declaracion';

const conMonto = (etiqueta: string, monto: string | null): DetalleDeRegistro[] =>
  monto === null ? [] : [{ etiqueta, valor: formatearMonto(monto) }];

/** El título de una declaración: el mes, con la primera letra en mayúscula. */
export function tituloDeLaDeclaracion(mes: string): string {
  const nombre = nombreDelMes(mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`;
}

/** Lo que dice la tarjeta de una declaración en la lista. */
export function detallesDeLaTarjetaDeDeclaracion(declaracion: Declaracion): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Personas', valor: String(declaracion.trabajadores) },
    ...conMonto('Total a pagar', declaracion.total),
    ...(declaracion.numeroDePlanillaIgss
      ? [{ etiqueta: 'Planilla del IGSS', valor: declaracion.numeroDePlanillaIgss }]
      : []),
  ];
}

/** Las cuotas del mes: lo que se declara y lo que se paga en la boleta. */
function detallesDeLasCifras(cifras: Declaracion | VistaPreviaDeDeclaracion): DetalleDeRegistro[] {
  return [
    ...conMonto('Salarios que cotizan', cifras.base),
    ...conMonto('Cuota laboral', cifras.laboral),
    ...conMonto('Cuota patronal', cifras.patronal),
    ...conMonto('IRTRA', cifras.irtra),
    ...conMonto('INTECAP', cifras.intecap),
    ...conMonto('Total a pagar', cifras.total),
  ];
}

const personas = (n: number | null): string => (n === null ? '' : String(n));

/** Cuándo se presentó, se pagó o se anuló, y el motivo de anular. */
function detallesDeLasFechas(declaracion: Declaracion): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (declaracion.numeroDePlanillaIgss) {
    detalles.push({ etiqueta: 'Planilla del IGSS', valor: declaracion.numeroDePlanillaIgss });
  }
  if (declaracion.fechaDePresentacion) {
    detalles.push({ etiqueta: 'Presentada el', valor: formatearFecha(declaracion.fechaDePresentacion) });
  }
  if (declaracion.fechaDePago) detalles.push({ etiqueta: 'Pagada el', valor: formatearFecha(declaracion.fechaDePago) });
  if (declaracion.observaciones) {
    detalles.push({ etiqueta: 'Observaciones', valor: declaracion.observaciones, largo: true });
  }
  return detalles;
}

/** Los datos de la ficha de una declaración: cifras, fechas y, si se anuló, el motivo. */
export function detallesDeLaFichaDeDeclaracion(declaracion: Declaracion): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Personas declaradas', valor: String(declaracion.trabajadores) },
    ...(declaracion.altas === null ? [] : [{ etiqueta: 'Altas del mes', valor: personas(declaracion.altas) }]),
    ...(declaracion.bajas === null ? [] : [{ etiqueta: 'Bajas del mes', valor: personas(declaracion.bajas) }]),
    ...detallesDeLasCifras(declaracion),
    ...detallesDeLasFechas(declaracion),
  ];
  if (declaracion.estado === 'anulada') detalles.push(...detallesDeLaAnulacion(declaracion));
  return detalles;
}

/** Cuándo se anuló y por qué: se usa en la declaración y en el pago del ISR. */
function detallesDeLaAnulacion(registro: {
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}): DetalleDeRegistro[] {
  return [
    {
      etiqueta: 'Fecha de anulación',
      valor: registro.fechaDeAnulacion ? formatearFecha(registro.fechaDeAnulacion) : '',
    },
    { etiqueta: 'Motivo de la anulación', valor: registro.motivoDeAnulacion ?? '', largo: true },
  ];
}

/** Los datos de la vista previa de un mes que todavía no termina. */
export function detallesDeLaVistaPrevia(vista: VistaPreviaDeDeclaracion): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Personas hasta hoy', valor: String(vista.trabajadores) },
    { etiqueta: 'Altas del mes', valor: String(vista.altas) },
    { etiqueta: 'Bajas del mes', valor: String(vista.bajas) },
    ...detallesDeLasCifras(vista),
  ];
}

/** Lo que dice la tarjeta de un pago de ISR a la SAT. */
export function detallesDelPagoDeIsr(pago: PagoDeIsr): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha del pago', valor: formatearFecha(pago.fecha) },
    ...conMonto('Monto', pago.monto),
  ];
  if (pago.estado === 'anulado') detalles.push(...detallesDeLaAnulacion(pago));
  return detalles;
}
