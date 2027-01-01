/**
 * Las tablas de la Carnicería El Potrerito (§7 de `PRODUCCION-VARIOS.md`): precios y rendimientos inventados. Dinero
 * en centavos y con IVA; los pesos, en libras.
 */
import type { FiestaLocal } from '../calendario.js';

export const EMPRESA_DE_LA_CARNICERIA = 'Carnicería El Potrerito (ejemplo)';
export const DUENO_DE_LA_CARNICERIA = 'carniceriadueno';
export const CORTE_DE_LA_CARNICERIA = 'carniceriacorte';
export const CAJERA_DE_LA_CARNICERIA = 'carniceriacajera';
/** Lo que debe ver todo el que la use: en las recetas, la dirección (sale en el comprobante) y la hoja. */
export const AVISO_DE_EJEMPLO = 'precios y rendimientos de ejemplo';
export const AVISO_DEL_DICTAMEN = 'Dictamen de ejemplo: no sirve ante la SAT';
/** Quién «emite» el dictamen: la pantalla le antepone «Dictamen de». */
export const EMISOR_DEL_DICTAMEN = 'institución de ejemplo (no sirve ante la SAT)';
/** Lo más que se le fía al comedor, en centavos: le queda poco margen sobre lo que ya debe, para verlo pasarse. */
export const LIMITE_DEL_COMEDOR = 250_000;
/** El de los demás clientes de la cuenta (los de la quesería), que la cajera también puede elegir. */
export const LIMITE_DE_OTRO_CLIENTE = 100_000;
/** Lo que se le fía en vivo, por monto: lo primero cabe en el límite y lo segundo ya no. */
export const FIADO_EN_VIVO = { cabe: 24_000, pasa: 28_800 } as const;

/** Chiquimula: la Virgen del Tránsito. */
export const FIESTAS_DE_LA_CARNICERIA: readonly FiestaLocal[] = [{ mes: 8, dia: 15 }];

export type CategoriaDeLaCarniceria = 'canales' | 'res' | 'cerdo' | 'otros';

export const CATEGORIAS: Readonly<Record<CategoriaDeLaCarniceria, string>> = {
  canales: 'Canales (ejemplo)',
  res: 'Cortes de res (ejemplo)',
  cerdo: 'Cortes de cerdo (ejemplo)',
  otros: 'Hueso, sebo y tocino (ejemplo)',
};

interface Articulo {
  nombre: string;
  categoria: CategoriaDeLaCarniceria;
  /** El de venta por libra, con IVA; `null` si no se vende tal cual. */
  precio: number | null;
}

export const ARTICULOS = {
  'CANAL-RES': { nombre: 'Canal de res', categoria: 'canales', precio: null },
  'CANAL-CERDO': { nombre: 'Canal de cerdo', categoria: 'canales', precio: null },
  LOMO: { nombre: 'Lomos', categoria: 'res', precio: 4500 },
  PRIMERA: { nombre: 'Carne de primera', categoria: 'res', precio: 3600 },
  MOLIDA: { nombre: 'Segunda y molida', categoria: 'res', precio: 2800 },
  COSTILLA: { nombre: 'Costilla', categoria: 'res', precio: 2400 },
  'CARNE-CERDO': { nombre: 'Carne y costilla de cerdo', categoria: 'cerdo', precio: 2800 },
  HUESO: { nombre: 'Hueso', categoria: 'otros', precio: 600 },
  SEBO: { nombre: 'Sebo', categoria: 'otros', precio: 300 },
  TOCINO: { nombre: 'Tocino', categoria: 'otros', precio: null },
  CHICHARRON: { nombre: 'Chicharrón', categoria: 'cerdo', precio: 4800 },
  MANTECA: { nombre: 'Manteca', categoria: 'cerdo', precio: 1200 },
} as const satisfies Record<string, Articulo>;

export type CodigoDeArticulo = keyof typeof ARTICULOS;
export type Pesos = Partial<Record<CodigoDeArticulo, number>>;

export const codigos = (pesos: Pesos): CodigoDeArticulo[] => Object.keys(pesos) as CodigoDeArticulo[];
export const precioDe = (codigo: CodigoDeArticulo): number => ARTICULOS[codigo].precio!;

export type ClaveDeReceta = 'res' | 'cerdo' | 'chicharron';

interface Despiece {
  nombre: string;
  materia: CodigoDeArticulo;
  /** Lo que entra, en libras. */
  tanda: number;
  sale: Pesos;
  /** Lo que va de sobrante: se valora a su precio y no reparte el costo. */
  sobrantes: readonly CodigoDeArticulo[];
  /** Porcentaje aprovechado que se tiene por normal. */
  normal: string;
}

/** La res es el caso A y el cerdo con su tocino, el caso G (§12), con los precios de arriba. */
export const DESPIECES: Readonly<Record<ClaveDeReceta, Despiece>> = {
  res: {
    nombre: `Despiece de canal de res: ${AVISO_DE_EJEMPLO}`,
    materia: 'CANAL-RES',
    tanda: 480,
    sale: { LOMO: 45, PRIMERA: 115, MOLIDA: 120, COSTILLA: 60, HUESO: 85, SEBO: 30 },
    sobrantes: ['HUESO', 'SEBO'],
    normal: '95',
  },
  cerdo: {
    nombre: `Despiece de canal de cerdo: ${AVISO_DE_EJEMPLO}`,
    materia: 'CANAL-CERDO',
    tanda: 165,
    sale: { 'CARNE-CERDO': 99, TOCINO: 35, HUESO: 26 },
    sobrantes: ['HUESO'],
    normal: '96',
  },
  chicharron: {
    nombre: `Chicharrón y manteca: ${AVISO_DE_EJEMPLO}`,
    materia: 'TOCINO',
    tanda: 35,
    sale: { CHICHARRON: 12, MANTECA: 18 },
    sobrantes: [],
    normal: '85',
  },
};

/** El precio con que la receta reparte el costo de lo que no se vende tal cual (14.00, menos lo de terminarlo). */
export const PRECIO_DEL_TOCINO = 1400;

/** Lo que cuesta cada libra de canal, con IVA; sin él son Q18.00 la res y Q14.00 el cerdo. */
export const LIBRA_DE_CANAL = { res: 2016, cerdo: 1568 } as const;
export const totalDeLaCanal = (clave: 'res' | 'cerdo'): number => LIBRA_DE_CANAL[clave] * DESPIECES[clave].tanda;
/** El costo sin IVA, que es el que entra a bodega. */
export const costoDeLaCanal = (clave: 'res' | 'cerdo'): number => Math.round((totalDeLaCanal(clave) * 100) / 112);

/** Lo que se vende en cada una de las cuatro semanas, en libras. */
export const VENTAS_DE_CADA_SEMANA: readonly Pesos[] = [
  { LOMO: 20, PRIMERA: 55, MOLIDA: 45, COSTILLA: 28, HUESO: 38, SEBO: 12 },
  { LOMO: 18, PRIMERA: 50, MOLIDA: 40, COSTILLA: 26, HUESO: 35, SEBO: 10 },
  { LOMO: 28, PRIMERA: 70, MOLIDA: 118, COSTILLA: 34, HUESO: 50, SEBO: 18 },
  { LOMO: 18, PRIMERA: 40, MOLIDA: 30, COSTILLA: 22, HUESO: 40, SEBO: 12, 'CARNE-CERDO': 80 },
];
/** «Deme Q30 de costilla»: una vez cada semana, además de lo de arriba. */
export const VENTA_POR_MONTO_DE_COSTILLA = 3000;

/** El dictamen de ejemplo: porcentaje sobre lo vendido de cada corte de res. */
export const MERMA_NORMAL: Readonly<Partial<Record<CodigoDeArticulo, string>>> = {
  LOMO: '1.5',
  PRIMERA: '1.5',
  MOLIDA: '2',
  COSTILLA: '1.5',
};

/** Lo que falta de molida en el segundo conteo (caso I) y en el que se hace en vivo, en libras. */
export const FALTA_EN_EL_CONTEO = 2.5;
export const FALTA_EN_VIVO = 1;
/** Lo que se daña en el lote de res que se anota en vivo. */
export const MOLIDA_DANADA = 2;
export const VENTA_DE_CHICHARRON = 2500;

export const INSUMOS_DE_LA_SEMANA = 13_440;
export const SALDO_INICIAL_DEL_BANCO = 1_500_000;
export const TOPE_DEL_COBRO_DIRECTO = 500_000;
