import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearCantidad,
  formatearCostoUnitario,
  formatearFecha,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import type { Asignacion, LineaPorAsignar, MovimientoPorAsignar } from '../../servicios/asignaciones.api';
import { resumenDeRentaAnulada } from '../renta/edicion-de-renta';
import { nombreDelMes } from '../renta/meses-de-renta';
import { centavosDe, quedariaPorAsignar, type EdicionDeAsignacion } from './edicion-de-asignacion';

/** Asignar costos solo tiene qué ofrecer con compras o con pagos: basta uno de los dos módulos. */
export const CON_COSTOS_POR_ASIGNAR = { conAlgunModulo: ['libro-de-compras', 'bancos'] } as const;

type ModuloActivo = (clave: string) => boolean;

/** Cómo se llega a ver costos por asignar, nombrando solo lo que la empresa tiene. */
export function comoVerLoPorAsignar(moduloActivo: ModuloActivo): string {
  const fuentes = [
    moduloActivo('libro-de-compras') ? 'el Libro de compras' : '',
    moduloActivo('bancos') ? 'Bancos' : '',
  ].filter(Boolean);
  return `Para asignar costos hace falta poder ver ${fuentes.join(' o ')}. Pídaselo a quien administra los permisos.`;
}

/** El estado vacío de las asignaciones: qué se carga y desde qué pantalla, según lo que la empresa lleve. */
export function comoSeEmpiezaAAsignar(moduloActivo: ModuloActivo): string {
  const cargas = [moduloActivo('libro-de-compras') ? 'una compra' : '', moduloActivo('bancos') ? 'un pago' : ''].filter(
    Boolean,
  );
  const [que, donde] = cargas.length
    ? [cargas.join(' o '), 'Asignar costos']
    : ['la renta que se paga con cosecha', 'Renta que se paga con cosecha'];
  return `Cuando cargue ${que} al costo de un ciclo, queda aquí. Se empieza desde ${donde}.`;
}

/** El número que ve el operador: «2026-3» para la asignación 3 del año. */
export const numeroDeAsignacion = (asignacion: Pick<Asignacion, 'anio' | 'numero'>): string =>
  anioConNumero(asignacion.anio, asignacion.numero);

const sinRepetir = (valores: Array<string | null | undefined>): string[] =>
  valores.filter((valor): valor is string => !!valor);

/** El título de la tarjeta de una línea: el proveedor y el documento. */
export const tituloDeLinea = (linea: LineaPorAsignar): string => `${linea.proveedorNombre} · ${linea.documento}`;

/** El título de la tarjeta de un movimiento: a quién se le pagó, o la cuenta. */
export const tituloDeMovimiento = (movimiento: MovimientoPorAsignar): string =>
  movimiento.beneficiario ?? movimiento.cuentaNombre;

/** Lo que muestra la tarjeta de una línea del libro. */
export function resumenDeLinea(linea: LineaPorAsignar): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(linea.fecha) },
    { etiqueta: 'Concepto', valor: linea.conceptoNombre },
    { etiqueta: 'Costo de la línea', valor: formatearMonto(linea.costo) },
    { etiqueta: 'Por asignar', valor: formatearMonto(linea.porAsignar) },
  ];
  if (linea.descripcion) detalles.push({ etiqueta: 'Descripción', valor: linea.descripcion, largo: true });
  return detalles;
}

/** Lo que muestra la tarjeta de un movimiento de Bancos. */
export function resumenDeMovimiento(movimiento: MovimientoPorAsignar): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(movimiento.fecha) },
    { etiqueta: 'Cuenta', valor: movimiento.cuentaNombre },
    { etiqueta: 'Concepto', valor: movimiento.conceptoNombre },
    { etiqueta: 'Monto', valor: formatearMonto(movimiento.monto) },
    { etiqueta: 'Por asignar', valor: formatearMonto(movimiento.porAsignar) },
  ];
  if (movimiento.referencia) detalles.push({ etiqueta: 'Referencia', valor: movimiento.referencia });
  return detalles;
}

const ORIGENES: Record<Asignacion['origen'], string> = {
  linea_de_compra: 'Libro de compras',
  movimiento_bancario: 'Bancos',
  renta_en_especie: 'Renta que se paga con cosecha',
};

/** El porcentaje pactado, solo si la renta es un porcentaje de la cosecha. */
const porcentajePactado = ({ porcentajeDeCosecha }: Asignacion): DetalleDeRegistro[] =>
  porcentajeDeCosecha === null
    ? []
    : [{ etiqueta: 'Porcentaje pactado', valor: `${Number(porcentajeDeCosecha)} % de la cosecha` }];

/** Solo la renta que se paga con cosecha: el mes, lo entregado y el precio con el que se valuó, con su unidad. */
function detallesDeRenta(asignacion: Asignacion): DetalleDeRegistro[] {
  if (asignacion.origen !== 'renta_en_especie') return [];
  const { cantidad, unidad, valorUnitario } = asignacion;
  return [
    { etiqueta: 'Mes de la renta', valor: asignacion.mes ? nombreDelMes(asignacion.mes) : '—' },
    { etiqueta: 'Cantidad', valor: cantidad ? formatearCantidad(cantidad, unidad ?? undefined, 4) : '—' },
    {
      etiqueta: `Precio por ${unidad ?? 'unidad'}`,
      valor: valorUnitario ? formatearCostoUnitario(valorUnitario) : '—',
    },
    ...porcentajePactado(asignacion),
  ];
}

/** Lo que muestra la tarjeta de una asignación. */
export function resumenDeAsignacion(asignacion: Asignacion): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha del costo', valor: formatearFecha(asignacion.fecha) },
    { etiqueta: 'Cargado a', valor: asignacion.cicloCodigo ?? 'Bolsa común' },
    { etiqueta: 'Rubro', valor: asignacion.rubroNombre },
    { etiqueta: 'Monto', valor: formatearMonto(asignacion.monto) },
    { etiqueta: 'Viene de', valor: ORIGENES[asignacion.origen] },
  ];
  detalles.push(...detallesDeRenta(asignacion));
  if (asignacion.observaciones)
    detalles.push({ etiqueta: 'Observaciones', valor: asignacion.observaciones, largo: true });
  if (asignacion.estado === 'anulada')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: asignacion.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** Los nombres de lo elegido, para decirlo con palabras en el resumen. */
export interface NombresDeLoElegido {
  ciclo: string;
  localidad: string;
  rubro: string;
}

/** Lo que queda por asignar del origen después de esta asignación, dicho con palabras. */
function frasesDeLoQueQueda(edicion: EdicionDeAsignacion): string {
  const resto = quedariaPorAsignar(edicion);
  if (resto === null) return '';
  if (Number(resto) <= 0) return 'Con esto queda totalmente asignado.';
  const de = edicion.origen?.tipo === 'linea' ? 'esta línea' : 'este pago';
  return `Quedan ${formatearMonto(resto)} por asignar de ${de}.`;
}

/** Lo que se le dice al operador antes de asignar: cuánto, a dónde y cuánto queda. */
export function resumenAntesDeAsignar(edicion: EdicionDeAsignacion, nombres: NombresDeLoElegido): string {
  const monto = centavosDe(edicion.monto);
  if (!edicion.origen || monto === null || monto <= 0) return '';
  const destino =
    edicion.destino === 'ciclo' ? `al ciclo ${nombres.ciclo}` : `a la bolsa común de ${nombres.localidad}`;
  return [
    `Se cargarán ${formatearMonto(edicion.monto)} ${destino}, en el rubro ${nombres.rubro}.`,
    frasesDeLoQueQueda(edicion),
    'No se compra ni se paga nada de nuevo: el gasto solo pasa al costo del cultivo.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Lo que se le dice al operador antes de anular una asignación. */
export function resumenDeAnulacionDeAsignacion(asignacion: Asignacion): string {
  if (asignacion.origen === 'renta_en_especie') return resumenDeRentaAnulada(asignacion);
  const donde = asignacion.cicloCodigo ? `el ciclo ${asignacion.cicloCodigo}` : 'la bolsa común';
  return (
    `La asignación ${numeroDeAsignacion(asignacion)} de ${formatearMonto(asignacion.monto)} sale de ${donde} ` +
    'y vuelve a la bandeja para asignarla de nuevo. No se borra: sigue en el historial con su motivo.'
  );
}

/** Lo que escribe el operador para buscar en la bandeja: sin mayúsculas ni tildes. */
const normalizado = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** ¿Alguna de las partes contiene lo buscado? Una búsqueda vacía deja pasar todo. */
export function coincide(busqueda: string, partes: Array<string | null | undefined>): boolean {
  const buscado = normalizado(busqueda.trim());
  return !buscado || normalizado(sinRepetir(partes).join(' ')).includes(buscado);
}

/** Las partes de una línea donde se busca. */
export const textoDeLinea = (linea: LineaPorAsignar): Array<string | null> => [
  linea.proveedorNombre,
  linea.documento,
  linea.conceptoNombre,
  linea.descripcion,
];

/** Las partes de un movimiento donde se busca. */
export const textoDeMovimiento = (movimiento: MovimientoPorAsignar): Array<string | null> => [
  movimiento.beneficiario,
  movimiento.cuentaNombre,
  movimiento.conceptoNombre,
  movimiento.referencia,
];
