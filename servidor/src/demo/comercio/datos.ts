/**
 * Las tablas del comercio de la demo (punto 7 del diseño). Dinero en centavos; los precios llevan IVA y los costos,
 * no. Los meses se cuentan por posición: el primero es septiembre cuando se enseña en enero de 2027.
 */
import type { FiestaLocal } from '../calendario.js';

export const EMPRESA_DEL_COMERCIO = 'Ferretería La Vereda (ejemplo)';
export const DUENO_DEL_COMERCIO = 'tiendadueno';
export const CAJERA_DEL_COMERCIO = 'tiendacajera';

/** Chiquimula: la Virgen del Tránsito. */
export const FIESTAS_DEL_COMERCIO: readonly FiestaLocal[] = [{ mes: 8, dia: 15 }];

export interface ArticuloDelComercio {
  codigo: string;
  nombre: string;
  precio: number;
  costo: number;
  /** Lo que se vende en un mes de factor 1. */
  unidadesAlMes: number;
  condicion: 'contado' | 'credito';
}

const articulo = (
  [codigo, nombre, condicion]: [string, string, ArticuloDelComercio['condicion']],
  [precio, costo, unidadesAlMes]: [number, number, number],
): ArticuloDelComercio => ({ codigo, nombre, condicion, precio, costo, unidadesAlMes });

export const ARTICULOS: readonly ArticuloDelComercio[] = [
  articulo(['CEM', 'Cemento (saco)', 'contado'], [9500, 7200, 120]),
  articulo(['VAR', 'Varilla de hierro', 'contado'], [3800, 2800, 100]),
  articulo(['PIN', 'Pintura (galón)', 'credito'], [19500, 14000, 16]),
  articulo(['CAB', 'Cable eléctrico (rollo)', 'credito'], [42000, 31000, 8]),
  articulo(['FOC', 'Foco', 'credito'], [2200, 1400, 60]),
  articulo(['LLA', 'Llave de chorro', 'contado'], [6500, 4500, 20]),
];

/** Cuánto se vende cada mes respecto de uno normal. */
export const FACTOR_DE_VENTA = [1, 1, 1.5, 2] as const;
/** Cuánto se compra cada mes: se repone para el mes siguiente. */
export const FACTOR_DE_COMPRA = [1, 1.5, 2, 1] as const;

export const VENTAS_DE_CONTADO_AL_MES = 16;
export const VENTAS_AL_CREDITO_AL_MES = 8;
/** Ninguna venta de contado lo pasa: el cobro directo sobre este monto pide a una segunda persona. */
export const TOPE_DEL_COBRO_DIRECTO = 500_000;

/** Las tres facturas de servicio de cada mes, con IVA. */
export const SERVICIOS_AL_MES = [336_000, 280_000, 280_000] as const;

export const APERTURA = {
  banco: 6_000_000,
  porCobrar: [336_000, 336_000],
  porPagar: 1_120_000,
} as const;

/** Sueldos: dos personas de 4,200.00 más 250.00 de bonificación, menos 4.83 % de IGSS. */
export const EGRESOS_DEL_MES = {
  sueldos: 849_428,
  cuotas: 147_000,
  aguinaldo: 840_000,
  alquiler: 336_000,
  luz: 56_000,
} as const;
