import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Declaracion, PagoDeIsr, VistaPreviaDeDeclaracion } from '../../servicios/declaraciones.tipos';
import { nombreDelMes } from './mes-de-declaracion';

const conMonto = (etiqueta: string, monto: string | null): DetalleDeRegistro[] =>
  monto === null ? [] : [{ etiqueta, valor: formatearMonto(monto) }];

const conMontoPositivo = (etiqueta: string, monto: string | null): DetalleDeRegistro[] =>
  Number(monto ?? '0') > 0 ? conMonto(etiqueta, monto) : [];

/** El título de una declaración: el mes, con la primera letra en mayúscula. */
export function tituloDeLaDeclaracion(mes: string): string {
  const nombre = nombreDelMes(mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`;
}

const conConteo = (etiqueta: string, conteo: number | null): DetalleDeRegistro[] =>
  conteo === null ? [] : [{ etiqueta, valor: String(conteo) }];

/** En lugar de las cifras, cuando quien mira ve solo una parte de la empresa. */
const sinCifras = (declaracion: Declaracion): DetalleDeRegistro[] =>
  declaracion.cifrasOcultas ? [{ etiqueta: 'Cifras', valor: 'No se muestran' }] : [];

/** La cifra que resume la declaración según su estado: lo estimado, lo que se va a pagar o lo que se pagó. */
function totalDeLaTarjeta(declaracion: Declaracion): DetalleDeRegistro[] {
  const { estado, total, totalDeLaBoleta, totalPagado } = declaracion;
  if (totalPagado !== null) return conMonto(etiquetaDeLoPagado(declaracion), totalPagado);
  if (estado === 'preparada') return conMonto('Total de las cuotas', total);
  return conMonto(estado === 'anulada' ? 'Boleta del portal' : 'Total a pagar', totalDeLaBoleta ?? total);
}

const etiquetaDeLoPagado = ({ estado }: Declaracion): string =>
  estado === 'anulada' ? 'Total pagado (pago anulado)' : 'Total pagado';

/** Lo que dice la tarjeta de una declaración en la lista. */
export function detallesDeLaTarjetaDeDeclaracion(declaracion: Declaracion): DetalleDeRegistro[] {
  return [
    ...sinCifras(declaracion),
    ...conConteo('Personas', declaracion.trabajadores),
    ...totalDeLaTarjeta(declaracion),
    ...(declaracion.numeroDePlanillaIgss
      ? [{ etiqueta: 'Planilla del IGSS', valor: declaracion.numeroDePlanillaIgss }]
      : []),
  ];
}

/** Las cuotas de las planillas. */
function detallesDeLasCuotas(cifras: Declaracion | VistaPreviaDeDeclaracion): DetalleDeRegistro[] {
  return [
    ...conMonto('Salarios que cotizan', cifras.base),
    ...conMonto('Cuota laboral', cifras.laboral),
    ...conMonto('Cuota patronal', cifras.patronal),
    ...conMonto('IRTRA', cifras.irtra),
    ...conMonto('INTECAP', cifras.intecap),
  ];
}

/** Presentada, ya hay cifra del portal; antes, solo las cuotas y el estimado. */
const yaTieneBoleta = ({ estado, totalDeLaBoleta }: Declaracion): boolean =>
  estado !== 'preparada' && totalDeLaBoleta !== null;

/**
 * La cuenta de arriba abajo, para que sume: cuotas y ajuste, menos el redondeo, más los recargos, da lo que se paga (o
 * lo que se pagó). Si los recargos cambiaron al pagar, la boleta presentada va aparte.
 */
function sumaDeLaBoleta(declaracion: Declaracion): DetalleDeRegistro[] {
  const { recargos, recargosPagados, totalPagado } = declaracion;
  const cuenta = [
    ...conMonto('Cuotas y ajuste', declaracion.total),
    ...conMontoPositivo('Redondeo a favor', declaracion.redondeoAFavor),
    ...conMontoPositivo('Recargos', recargosPagados ?? recargos),
  ];
  if (totalPagado === null) {
    const etiqueta = declaracion.estado === 'anulada' ? 'Boleta del portal' : 'Total a pagar';
    return [...cuenta, ...conMonto(etiqueta, declaracion.totalDeLaBoleta)];
  }
  const cambio = recargosPagados !== recargos;
  return [
    ...cuenta,
    ...conMonto(etiquetaDeLoPagado(declaracion), totalPagado),
    ...(cambio ? conMonto('Boleta presentada (antes de pagar)', declaracion.totalDeLaBoleta) : []),
  ];
}

function detallesDelAjuste(declaracion: Declaracion): DetalleDeRegistro[] {
  if (yaTieneBoleta(declaracion)) {
    return [
      ...conMonto('Ajuste a la cuota mínima (patrono)', declaracion.ajuste),
      ...sumaDeLaBoleta(declaracion),
      ...(declaracion.motivoDelAjuste
        ? [{ etiqueta: 'Motivo de la diferencia', valor: declaracion.motivoDelAjuste, largo: true }]
        : []),
    ];
  }
  if (declaracion.estado !== 'preparada') return conMonto('Total a pagar', declaracion.total);
  return [
    ...conMonto('Total de las cuotas', declaracion.total),
    ...conMonto('Ajuste a la cuota mínima (estimado: manda la cifra del portal)', declaracion.ajusteEstimado),
  ];
}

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
    ...sinCifras(declaracion),
    ...conConteo('Personas declaradas', declaracion.trabajadores),
    ...conConteo('Altas del mes', declaracion.altas),
    ...conConteo('Bajas del mes', declaracion.bajas),
    ...detallesDeLasCuotas(declaracion),
    ...detallesDelAjuste(declaracion),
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
    ...(registro.motivoDeAnulacion
      ? [{ etiqueta: 'Motivo de la anulación', valor: registro.motivoDeAnulacion, largo: true }]
      : []),
  ];
}

/** Los datos de la vista previa de un mes que todavía no termina. */
export function detallesDeLaVistaPrevia(vista: VistaPreviaDeDeclaracion): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Personas hasta hoy', valor: String(vista.trabajadores) },
    { etiqueta: 'Altas del mes', valor: String(vista.altas) },
    { etiqueta: 'Bajas del mes', valor: String(vista.bajas) },
    ...detallesDeLasCuotas(vista),
    ...conMonto('Total de las cuotas', vista.total),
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
