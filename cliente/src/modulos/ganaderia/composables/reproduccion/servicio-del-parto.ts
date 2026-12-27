import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Parto, Servicio } from '../../servicios/reproduccion.api';
import { NOMBRES_DE_TIPO_DE_SERVICIO } from './textos-de-reproduccion';

/** Lo que hace falta de la madre para saber de qué servicio viene su parto. */
export interface HistoriaDeLaMadre {
  servicios: Servicio[];
  partos: Parto[];
}

/** La opción «no se sabe»: el parto se registra sin servicio y las crías quedan sin padre. */
export const SIN_SERVICIO = 'sin-servicio';

/** Los servicios de los que puede venir un parto de ese día: los posteriores al parto anterior, del más reciente. */
export function serviciosDelParto({ servicios, partos }: HistoriaDeLaMadre, fecha: string): Servicio[] {
  const anterior = partos
    .filter((parto) => parto.estado === 'vigente' && parto.fecha < fecha)
    .reduce((ultimo, parto) => (parto.fecha > ultimo ? parto.fecha : ultimo), '');
  return servicios
    .filter((servicio) => servicio.fecha > anterior && servicio.fecha <= fecha)
    .sort((uno, otro) => otro.fecha.localeCompare(uno.fecha));
}

const machoDe = (servicio: Servicio): string => servicio.toroId ?? servicio.toroExterno ?? '';

/**
 * El servicio que queda ligado al parto: lo que la persona eligió; si no ha elegido, el último cuando todos son del
 * mismo macho (o `SIN_SERVICIO` si no hay ninguno). `null`: hay machos distintos y debe elegir ella.
 */
export function servicioDelParto(historia: HistoriaDeLaMadre, fecha: string, elegido: string | null): string | null {
  const posibles = serviciosDelParto(historia, fecha);
  if (elegido === SIN_SERVICIO || posibles.some((servicio) => servicio.id === elegido)) return elegido;
  const [ultimo] = posibles;
  if (!ultimo) return SIN_SERVICIO;
  return posibles.every((servicio) => machoDe(servicio) === machoDe(ultimo)) ? ultimo.id : null;
}

function rotuloDelServicio({ fecha, tipo, toroId, toroArete, toroExterno }: Servicio): string {
  const macho = toroArete ?? toroExterno ?? (toroId ? 'macho del hato' : 'sin macho anotado');
  return `${formatearFecha(fecha)} · ${NOMBRES_DE_TIPO_DE_SERVICIO[tipo]} · ${macho}`;
}

/** Las opciones del selector: cada servicio posible y «no se sabe». */
export function opcionesDeServicios(
  historia: HistoriaDeLaMadre,
  fecha: string,
): { valor: string | null; texto: string }[] {
  return [
    ...serviciosDelParto(historia, fecha).map((servicio) => ({
      valor: servicio.id,
      texto: rotuloDelServicio(servicio),
    })),
    { valor: SIN_SERVICIO, texto: 'No se sabe (las crías quedan sin padre)' },
  ];
}
