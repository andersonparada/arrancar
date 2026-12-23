/** El menú del día en edición y el «copiar el de ayer»: lógica pura, sin Vue. El servidor revisa todo de nuevo. */
import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeMenu, Menu } from '../../servicios/menus.api';

export interface RenglonEnEdicion {
  productoId: string | null;
  precioDelDia: string | number;
  cupo: string | number;
}

export interface EdicionDeMenu {
  abierta: boolean;
  id: string | null;
  fecha: string;
  nombre: string;
  activo: boolean;
  renglones: RenglonEnEdicion[];
}

export const renglonVacio = (): RenglonEnEdicion => ({ productoId: null, precioDelDia: '', cupo: '' });

export const edicionCerrada = (): EdicionDeMenu => ({
  abierta: false,
  id: null,
  fecha: '',
  nombre: '',
  activo: true,
  renglones: [],
});

export const menuNuevo = (fecha: string): EdicionDeMenu => ({
  ...edicionCerrada(),
  abierta: true,
  fecha,
  renglones: [renglonVacio()],
});

export const edicionDeMenu = ({ id, fecha, nombre, activo, renglones }: Menu): EdicionDeMenu => ({
  abierta: true,
  id,
  fecha,
  nombre,
  activo,
  renglones: renglones.map(({ productoId, precioDelDia, cupo }) => ({
    productoId,
    precioDelDia: textoDeEdicion(precioDelDia),
    cupo: textoDeEdicion(cupo),
  })),
});

/** Lo que se manda: los renglones sin producto elegido no cuentan. */
export const datosDeMenu = ({ fecha, nombre, activo, renglones }: EdicionDeMenu): DatosDeMenu => ({
  fecha,
  nombre: nombre.trim(),
  activo,
  renglones: renglones.flatMap(({ productoId, precioDelDia, cupo }) =>
    productoId ? [{ productoId, precioDelDia: textoONulo(precioDelDia), cupo: numeroONulo(cupo) }] : [],
  ),
});

/** Hoy como `AAAA-MM-DD` en el calendario del dispositivo (no en UTC, que de noche cambia de día). */
export function hoyDelDispositivo(ahora: Date = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

/** El día anterior a una fecha `AAAA-MM-DD`. */
export function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

/** Los menús de ayer que faltan en `fecha` (por nombre), ya con la fecha nueva. */
export function copiaDeAyer(deAyer: readonly Menu[], deHoy: readonly Menu[], fecha: string): DatosDeMenu[] {
  const yaEstan = new Set(deHoy.map((menu) => menu.nombre.trim().toLocaleLowerCase('es')));
  return deAyer
    .filter((menu) => !yaEstan.has(menu.nombre.trim().toLocaleLowerCase('es')))
    .map((menu) => datosDeMenu({ ...edicionDeMenu(menu), id: null, fecha }));
}

export const detallesDeMenu = ({ renglones }: Menu) =>
  renglones.map(({ producto, precio, precioDelDia, cupo }) => ({
    etiqueta: producto,
    valor: `${formatearMonto(precioDelDia ?? precio)}${cupo === null ? '' : ` · cupo ${cupo}`}`,
  }));
