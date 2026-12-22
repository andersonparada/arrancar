/** «¿Volvió la mercadería?» al anular una venta que descargó (o debe descargar) del inventario. */
import type { DestinoDeLaMercaderia, Venta } from '../servicios/ventas.api';

export type CausaSinDevolucion = NonNullable<DestinoDeLaMercaderia['causa']>;

export interface RespuestaDeMercaderia {
  volvio: boolean | null;
  causa: CausaSinDevolucion | null;
}

export const CAUSAS: { valor: CausaSinDevolucion; texto: string }[] = [
  { valor: 'error_de_registro', texto: 'Nunca salió: fue un error al registrar la venta' },
  { valor: 'merma', texto: 'Se perdió o se dañó (merma)' },
  { valor: 'salida_especial', texto: 'Se entregó como retiro o cortesía (salida especial)' },
];

const conEstado = (venta: Venta, estado: Venta['lineas'][number]['estadoDeDescarga']) =>
  venta.lineas.filter((linea) => linea.estadoDeDescarga === estado);

export const lineasPorDescargar = (venta: Venta) => conEstado(venta, 'pendiente');

/** Hay que preguntar si la venta tiene mercadería descargada o por descargar. */
export const llevaMercaderia = (venta: Venta): boolean =>
  conEstado(venta, 'hecha').length + conEstado(venta, 'pendiente').length > 0;

/** Lo que se manda; `null` si la venta no lleva mercadería o la respuesta está incompleta. */
export function mercaderiaPedida(venta: Venta, { volvio, causa }: RespuestaDeMercaderia): DestinoDeLaMercaderia | null {
  if (!llevaMercaderia(venta) || volvio === null) return null;
  if (volvio) return { volvio, causa: null };
  return causa ? { volvio, causa } : null;
}

function efectoEnElInventario({ volvio, causa }: DestinoDeLaMercaderia): string {
  if (volvio) return 'La mercadería vuelve a la existencia (con el mes ya cerrado, como devolución con fecha de hoy).';
  if (causa === 'error_de_registro') return 'La salida se quita del inventario: la mercadería nunca salió.';
  return 'La mercadería sigue fuera de la existencia y la salida de la venta queda en el kardex. No registre otra salida.';
}

/** Qué va a pasar con el inventario según lo respondido; `null` si todavía no se sabe. */
export function resumenDeMercaderia(venta: Venta, respuesta: RespuestaDeMercaderia): string | null {
  const destino = mercaderiaPedida(venta, respuesta);
  if (!destino) return null;
  const pendiente = lineasPorDescargar(venta).length > 0 ? ' Lo que estaba por descargar ya no se descargará.' : '';
  return `${efectoEnElInventario(destino)}${pendiente}`;
}
