import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EstadoDeOrden, LineaDeOrden, Orden, OrdenResumen } from '../../servicios/ordenes.api';
import type { RenglonDeOrden } from './edicion-de-orden';

export const ESTADOS: Record<EstadoDeOrden, string> = {
  borrador: 'Borrador',
  por_autorizar: 'Por autorizar',
  vigente: 'Enviada',
  cerrada: 'Cerrada',
  anulada: 'Anulada',
};

type ConNumero = Pick<OrdenResumen, 'numero' | 'anioDeNumero'>;

export function numeroDeOrden({ numero, anioDeNumero }: ConNumero): string {
  if (numero === null) return 'Sin número';
  return anioDeNumero ? `Orden ${numero}-${anioDeNumero}` : `Orden ${numero}`;
}

/** Una orden enviada cuya fecha esperada ya pasó. */
export const estaAtrasada = (orden: Pick<OrdenResumen, 'estado' | 'fechaEsperada'>, hoy: string): boolean =>
  orden.estado === 'vigente' && orden.fechaEsperada !== null && orden.fechaEsperada < hoy;

export const insigniaDeOrden = (orden: OrdenResumen, hoy: string): string =>
  estaAtrasada(orden, hoy) ? 'Atrasada' : ESTADOS[orden.estado];

const totalDe = ({ totalConIva, moneda }: OrdenResumen): DetalleDeRegistro[] =>
  totalConIva && Number(totalConIva) > 0 ? [{ etiqueta: 'Total', valor: formatearMonto(totalConIva, moneda) }] : [];

export function detallesDeLaTarjeta(orden: OrdenResumen): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Pedido', valor: orden.productos, largo: true },
    { etiqueta: 'Número', valor: numeroDeOrden(orden).replace('Orden ', '') },
    ...(orden.fechaEsperada ? [{ etiqueta: 'Se espera', valor: formatearFecha(orden.fechaEsperada) }] : []),
    ...totalDe(orden),
  ];
}

export function detallesDeLaFicha(orden: Orden): DetalleDeRegistro[] {
  const opcional = (etiqueta: string, valor: string | null) => (valor ? [{ etiqueta, valor }] : []);
  return [
    { etiqueta: 'Estado', valor: ESTADOS[orden.estado] },
    ...(orden.version > 1 ? [{ etiqueta: 'Versión', valor: String(orden.version) }] : []),
    { etiqueta: 'Fecha', valor: formatearFecha(orden.fecha) },
    ...opcional('Se espera', orden.fechaEsperada && formatearFecha(orden.fechaEsperada)),
    ...totalDe(orden),
    ...opcional('Condiciones', orden.condiciones),
    ...opcional('Observaciones', orden.observaciones),
    ...opcional('Motivo de la anulación', orden.anulacion?.motivo ?? null),
    ...opcional('Motivo del cierre', orden.cierre?.motivo ?? null),
  ];
}

export const cantidadDeLinea = (linea: Pick<LineaDeOrden, 'cantidad' | 'unidadNombre'>): string =>
  formatearCantidad(linea.cantidad, linea.unidadNombre ?? undefined, Number.isInteger(Number(linea.cantidad)) ? 0 : 2);

/** El número como lo pide `wa.me`: solo dígitos y con el 502 si es un celular de Guatemala. */
export function enlaceDeWhatsApp(numero: string, texto: string): string {
  const digitos = numero.replace(/\D/g, '');
  const completo = digitos.length === 8 ? `502${digitos}` : digitos;
  return `https://wa.me/${completo}?text=${encodeURIComponent(texto)}`;
}

type PrecioAnterior = Pick<RenglonDeOrden, 'precioAnterior' | 'monedaAnterior'>;

/** Lo que se dice junto al precio: cuánto fue la última vez, en la moneda de aquella vez. */
export function ayudaDelPrecio(anterior: PrecioAnterior, moneda: string): string {
  const { precioAnterior, monedaAnterior } = anterior;
  if (!precioAnterior) return 'Déjelo vacío si no lo han acordado.';
  const deAquellaVez = monedaAnterior ?? moneda;
  const antes = `La última vez: ${formatearMonto(precioAnterior, deAquellaVez)}`;
  return deAquellaVez === moneda ? antes : `${antes}. Fue en otra moneda: escriba el precio en ${moneda}.`;
}
