import type { z } from 'zod';
import * as esquemas from './reportes.esquemas-http.js';

export const CLAVES_DE_REPORTES = [
  ...['movimientoDelHato', 'existencias', 'kardex', 'conteo', 'mortalidad', 'cargaAnimal', 'ganadoAjeno'],
  ...['gananciaDePeso', 'indicadores', 'guias', 'comprasYVentas', 'bajas', 'retiros', 'balanceDeLeche'],
] as const;
export type ClaveDeReporte = (typeof CLAVES_DE_REPORTES)[number];

export interface DefinicionDeReporte {
  clave: ClaveDeReporte;
  /** Cuelga de `/ganaderia/reportes/`; la exportación es `<ruta>/exportar`. */
  ruta: string;
  archivo: string;
  filtro: z.ZodType;
  params?: z.ZodType;
  /** Recorre la historia del hato: lleva el límite de consultas por minuto (§6.3). */
  pesado: boolean;
  /** Qué parte del filtro pone la fecha en el nombre del archivo. */
  fechaDelNombre?: 'fecha' | 'hasta';
}

/** Los reportes de §13: cada uno se consulta con `reportes.ver` y se exporta con `reportes.exportar`. */
export const REPORTES: readonly DefinicionDeReporte[] = [
  {
    clave: 'movimientoDelHato',
    ruta: 'movimiento-del-hato',
    archivo: 'movimiento-del-hato',
    pesado: true,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeMovimiento,
  },
  {
    clave: 'existencias',
    ruta: 'existencias',
    archivo: 'existencias-de-ganado',
    pesado: true,
    fechaDelNombre: 'fecha',
    filtro: esquemas.esquemaFiltroDeExistencias,
  },
  {
    clave: 'kardex',
    ruta: 'kardex/:animalId',
    archivo: 'kardex-del-animal',
    pesado: true,
    filtro: esquemas.esquemaVacio,
    params: esquemas.esquemaParamsDeKardex,
  },
  {
    clave: 'conteo',
    ruta: 'conteo-contra-el-sistema',
    archivo: 'conteo-contra-el-sistema',
    pesado: true,
    fechaDelNombre: 'fecha',
    filtro: esquemas.esquemaFiltroDeConteo,
  },
  {
    clave: 'mortalidad',
    ruta: 'mortalidad',
    archivo: 'mortalidad',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeMovimiento,
  },
  {
    clave: 'cargaAnimal',
    ruta: 'carga-animal',
    archivo: 'carga-animal',
    pesado: false,
    fechaDelNombre: 'fecha',
    filtro: esquemas.esquemaFiltroDeCarga,
  },
  {
    clave: 'ganadoAjeno',
    ruta: 'ganado-ajeno',
    archivo: 'ganado-ajeno-en-la-finca',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeGanadoAjeno,
  },
  {
    clave: 'gananciaDePeso',
    ruta: 'ganancia-de-peso',
    archivo: 'ganancia-de-peso',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeGananciaDePeso,
  },
  {
    clave: 'indicadores',
    ruta: 'indicadores-reproductivos',
    archivo: 'indicadores-reproductivos',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeIndicadores,
  },
  {
    clave: 'guias',
    ruta: 'guias-de-movilizacion',
    archivo: 'guias-de-movilizacion',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeGuias,
  },
  {
    clave: 'comprasYVentas',
    ruta: 'compras-y-ventas',
    archivo: 'compras-y-ventas-de-ganado',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeComprasYVentas,
  },
  {
    clave: 'bajas',
    ruta: 'bajas-con-soporte',
    archivo: 'bajas-con-soporte',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDeBajasConSoporte,
  },
  {
    clave: 'retiros',
    ruta: 'retiros-vigentes',
    archivo: 'retiros-vigentes',
    pesado: false,
    fechaDelNombre: 'fecha',
    filtro: esquemas.esquemaFiltroDeRetiros,
  },
  {
    clave: 'balanceDeLeche',
    ruta: 'balance-de-leche',
    archivo: 'balance-de-leche',
    pesado: false,
    fechaDelNombre: 'hasta',
    filtro: esquemas.esquemaFiltroDelBalance,
  },
];
