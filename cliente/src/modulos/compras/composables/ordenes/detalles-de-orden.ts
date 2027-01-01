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

/** «Recibida en parte» y «Recibida» no se guardan: salen de lo que ha llegado. */
export function estadoDeOrden({ estado, avance }: Pick<OrdenResumen, 'estado' | 'avance'>): string {
  if (estado !== 'vigente' || !avance) return ESTADOS[estado];
  return avance.completas === avance.lineas ? 'Recibida' : 'Recibida en parte';
}

export const insigniaDeOrden = (orden: OrdenResumen, hoy: string): string =>
  estaAtrasada(orden, hoy) && estadoDeOrden(orden) !== 'Recibida' ? 'Atrasada' : estadoDeOrden(orden);

const totalDe = ({ totalConIva, moneda }: OrdenResumen): DetalleDeRegistro[] =>
  totalConIva && Number(totalConIva) > 0 ? [{ etiqueta: 'Total', valor: formatearMonto(totalConIva, moneda) }] : [];

/** «25 de 40 Quintal», o cuántas cosas ya llegaron completas. */
export function textoDelAvance({ avance }: Pick<OrdenResumen, 'avance'>): string | null {
  if (!avance) return null;
  const { recibida, pedida, unidadNombre, completas, lineas } = avance;
  if (recibida === null || pedida === null) return `${completas} de ${lineas} completas`;
  return `${cantidad(recibida)} de ${cantidadDeLinea({ cantidad: pedida, unidadNombre })}`;
}

export function detallesDeLaTarjeta(orden: OrdenResumen): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Pedido', valor: orden.productos, largo: true },
    { etiqueta: 'Número', valor: numeroDeOrden(orden).replace('Orden ', '') },
    ...(orden.fechaEsperada ? [{ etiqueta: 'Se espera', valor: formatearFecha(orden.fechaEsperada) }] : []),
    ...(orden.avance ? [{ etiqueta: 'Ha llegado', valor: textoDelAvance(orden)! }] : []),
    ...totalDe(orden),
  ];
}

export function detallesDeLaFicha(orden: Orden): DetalleDeRegistro[] {
  const opcional = (etiqueta: string, valor: string | null) => (valor ? [{ etiqueta, valor }] : []);
  return [
    { etiqueta: 'Estado', valor: estadoDeOrden(orden) },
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

/** Sin decimales si es entera. */
export const cantidad = (valor: string, unidad?: string): string =>
  formatearCantidad(valor, unidad, Number.isInteger(Number(valor)) ? 0 : 2);

export const cantidadDeLinea = (linea: Pick<LineaDeOrden, 'cantidad' | 'unidadNombre'>): string =>
  cantidad(linea.cantidad, linea.unidadNombre ?? undefined);

/** Lo que se dice bajo cada cosa; vacío si no ha llegado ni se ha dejado de esperar nada. */
export function llegadoDeLinea({ recibida, facturada, cantidadCerrada, pendiente }: LineaDeOrden): string {
  const partes = [];
  if (Number(recibida) > 0) partes.push(`Llegó ${cantidad(recibida)}`);
  if (Number(cantidadCerrada) > 0) partes.push(`ya no se esperan ${cantidad(cantidadCerrada)}`);
  if (partes.length && Number(pendiente) > 0) partes.push(`faltan ${cantidad(pendiente)}`);
  if (Number(facturada) > 0) partes.push(`facturado ${cantidad(facturada)}`);
  const texto = partes.join(' · ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** El número como lo pide `wa.me`: solo dígitos y con el 502 si es un celular de Guatemala. */
export function enlaceDeWhatsApp(numero: string, texto: string): string {
  const digitos = numero.replace(/\D/g, '');
  const completo = digitos.length === 8 ? `502${digitos}` : digitos;
  return `https://wa.me/${completo}?text=${encodeURIComponent(texto)}`;
}

type PrecioAnterior = Pick<RenglonDeOrden, 'precioAnterior' | 'monedaAnterior' | 'sinIvaAnterior'>;

/** Lo que se dice junto al precio: cuánto fue la última vez, en la moneda de aquella vez. */
export function ayudaDelPrecio(anterior: PrecioAnterior, moneda: string): string {
  const { precioAnterior, monedaAnterior } = anterior;
  if (!precioAnterior) return 'Déjelo vacío si no lo han acordado.';
  const deAquellaVez = monedaAnterior ?? moneda;
  const iva = anterior.sinIvaAnterior ? ' más IVA' : '';
  const antes = `La última vez: ${formatearMonto(precioAnterior, deAquellaVez)}${iva}`;
  return deAquellaVez === moneda ? antes : `${antes}. Fue en otra moneda: escriba el precio en ${moneda}.`;
}
