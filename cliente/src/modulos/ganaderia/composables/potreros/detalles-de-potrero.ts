import { formatearCantidad, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Potrero } from '../../servicios/potreros.api';

/** Cómo se lee la carga animal: «4.0 UA por ha», o que falta medir la superficie. */
export const textoDeCarga = (potrero: Pick<Potrero, 'cargaUaPorHa'>): string =>
  potrero.cargaUaPorHa === null ? 'Sin medir la superficie' : formatearCantidad(potrero.cargaUaPorHa, 'UA por ha', 1);

/** Lo que muestra la tarjeta del potrero: lo que hay hoy y para qué sirve. */
export function detallesDePotrero(potrero: Potrero): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Finca', valor: potrero.localidadNombre },
    { etiqueta: 'Cabezas hoy', valor: String(potrero.cabezas) },
    { etiqueta: 'Carga animal', valor: textoDeCarga(potrero) },
    { etiqueta: 'Capacidad', valor: formatearCantidad(potrero.capacidadUa, 'UA') },
    { etiqueta: 'Pasto', valor: formatearTexto(potrero.tipoDePasto) },
    { etiqueta: 'Agua', valor: formatearTexto(potrero.fuenteDeAgua) },
    { etiqueta: 'Descanso', valor: potrero.diasDeDescanso === null ? '—' : `${potrero.diasDeDescanso} días` },
  ];
}

/**
 * Si el potrero pasó su capacidad: lo dice el servidor con la capacidad y las unidades animal que ya trae, sin que el
 * cliente invente una regla (solo compara los dos números).
 */
export const estaLleno = (potrero: Pick<Potrero, 'capacidadUa' | 'unidadesAnimal'>): boolean =>
  potrero.capacidadUa !== null && potrero.unidadesAnimal > Number(potrero.capacidadUa);
