import { describe, expect, it } from 'vitest';
import { NOMBRES_EN_PANTALLA } from '../../../servidor/src/demo/hoja/nombres-en-pantalla';
import { PANTALLAS } from '../../../servidor/src/demo/hoja/pantallas';
import { construirMenu } from './core/menu/construir-menu';
import { modulosCliente } from './indice';

/**
 * La hoja para la reunión de la demo cita pantallas, botones y campos por su nombre. Si alguno cambia aquí, se corrige
 * en `servidor/src/demo/hoja/` (`pantallas.ts` y `nombres-en-pantalla.ts`) y en los pasos que lo nombran.
 */

const FUENTES = import.meta.glob<string>(['./**/*.{ts,vue}', '!./**/*.{prueba,soporte}.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const menu = construirMenu(modulosCliente, {
  moduloActivo: () => true,
  puede: () => true,
  funcionEncendida: () => true,
  esSuperacceso: false,
});

const rutas = new Set(
  menu.flatMap(({ titulo, secciones }) =>
    secciones.flatMap((seccion) =>
      seccion.entradas.map((entrada) => [titulo, seccion.titulo, entrada.titulo].join(' › ')),
    ),
  ),
);

/** El nombre escrito como texto: entre comillas o etiquetas, o como comienzo de un rótulo al que se le suma un dato. */
function escrito(fuente: string, nombre: string): boolean {
  const literal = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(["'\`>]|· |^[ \\t]*)${literal}(["'\`<]|[ \\t]*$| [({$·])`, 'm').test(fuente);
}

describe('los nombres que cita la hoja de la demo', () => {
  it('cada camino del menú existe tal cual', () => {
    const faltan = Object.values(PANTALLAS)
      .map((camino) => camino.join(' › '))
      .filter((camino) => !rutas.has(camino));
    expect(faltan).toEqual([]);
  });

  it('cada botón, pestaña y campo sigue escrito en su pantalla', () => {
    const faltan = Object.entries(NOMBRES_EN_PANTALLA).flatMap(([archivo, nombres]) =>
      nombres.filter((nombre) => !escrito(FUENTES[`./${archivo}`] ?? '', nombre)).map((nombre) => [archivo, nombre]),
    );
    expect(faltan).toEqual([]);
  });

  it('todo archivo citado existe', () => {
    expect(Object.keys(NOMBRES_EN_PANTALLA).filter((archivo) => !FUENTES[`./${archivo}`])).toEqual([]);
  });
});
