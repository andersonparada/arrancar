import { normalizarTexto } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { ClaseDeDescuento, Descuento, EstadoDeDescuento } from '../../servicios/descuentos.tipos';
import { NOMBRES_DE_CLASE, NOMBRES_DE_ESTADO } from './textos-de-descuentos';

/** Lo que el usuario elige para encontrar descuentos; `clase` y `estado` los filtra el servidor, el texto, la pantalla. */
export interface FiltrosDeDescuentos {
  texto: string;
  clase: ClaseDeDescuento | null;
  /** `activos` es lo que todavía se descuenta o espera su pago; `todos`, incluso lo terminado y anulado. */
  estado: EstadoDeDescuento | 'activos' | 'todos';
}

export const SIN_FILTROS: FiltrosDeDescuentos = { texto: '', clase: null, estado: 'activos' };

const ACTIVOS: EstadoDeDescuento[] = ['vigente', 'por_pagar'];

/** Las opciones del filtro de estado, empezando por lo que se está descontando. */
export const OPCIONES_DE_ESTADO: { valor: FiltrosDeDescuentos['estado']; texto: string }[] = [
  { valor: 'activos', texto: 'Vigentes y por pagar' },
  ...(Object.entries(NOMBRES_DE_ESTADO) as [EstadoDeDescuento, string][]).map(([valor, texto]) => ({ valor, texto })),
  { valor: 'todos', texto: 'Todos' },
];

/** Las clases por nombre, con la opción de no filtrar. */
export const OPCIONES_DE_CLASE: { valor: ClaseDeDescuento | null; texto: string }[] = [
  { valor: null, texto: 'Todas las clases' },
  ...(Object.entries(NOMBRES_DE_CLASE) as [ClaseDeDescuento, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];

/** Lo que se le pide al servidor: el estado exacto, o nada si se quieren los activos (se separan aquí) o todos. */
export const estadoParaElServidor = (estado: FiltrosDeDescuentos['estado']): EstadoDeDescuento | undefined =>
  estado === 'activos' || estado === 'todos' ? undefined : estado;

/** Los descuentos que cumplen los filtros; el texto se busca en el nombre de la persona, la clase, el juzgado y el expediente. */
export function filtrarDescuentos(
  descuentos: Descuento[],
  filtros: FiltrosDeDescuentos,
  nombreDe: (trabajadorId: string) => string,
): Descuento[] {
  const buscado = normalizarTexto(filtros.texto.trim());
  return descuentos.filter((descuento) => {
    if (filtros.estado === 'activos' && !ACTIVOS.includes(descuento.estado)) return false;
    if (buscado === '') return true;
    const contenido = `${nombreDe(descuento.trabajadorId)} ${NOMBRES_DE_CLASE[descuento.clase]} ${descuento.juzgado ?? ''} ${descuento.expediente ?? ''}`;
    return normalizarTexto(contenido).includes(buscado);
  });
}

/** Cuántos descuentos hay por estado, para el resumen de arriba. */
export function contarPorEstado(descuentos: Descuento[]): Record<EstadoDeDescuento, number> {
  const cuenta: Record<EstadoDeDescuento, number> = { vigente: 0, por_pagar: 0, terminado: 0, anulado: 0 };
  for (const descuento of descuentos) cuenta[descuento.estado]++;
  return cuenta;
}

/** Las personas con descuentos primero por nombre: orden estable para que la lista no salte. */
export const ordenarDescuentos = (descuentos: Descuento[], nombreDe: (id: string) => string): Descuento[] =>
  [...descuentos].sort(
    (a, b) =>
      nombreDe(a.trabajadorId).localeCompare(nombreDe(b.trabajadorId), 'es') ||
      b.fechaDeInicio.localeCompare(a.fechaDeInicio),
  );
