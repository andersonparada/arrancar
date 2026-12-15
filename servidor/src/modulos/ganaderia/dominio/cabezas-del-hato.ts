import type { Propiedad } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Las cabezas que el hato tenía en un corte (finca, especie, categoría y propiedad) al final de un día. */
export interface CorteDeCabezas {
  localidadId: string;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezas: number;
}

/** Las cabezas de una especie y categoría en un potrero al final de un día, con el peso promedio de las que se pesaron. */
export interface CabezasDePotrero {
  localidadId: string;
  parcelaId: string;
  especie: Especie;
  categoria: string;
  cabezas: number;
  /** El promedio del último pesaje (hasta ese día) de estas cabezas; nulo si no se pesaron (la carga usa el peso típico). */
  pesoKg: number | null;
}

/** Las clases de movimiento que cambian las cabezas de una finca (`diseno-ganaderia.md` §13 y §22.4). */
export const TIPOS_DE_MOVIMIENTO = [
  ...['nacimiento', 'compra', 'otra_alta'],
  ...['venta', 'muerte', 'robo', 'extravio', 'consumo_interno', 'donacion', 'devolucion_al_propietario'],
  ...['reclasificacion_entra', 'reclasificacion_sale', 'traslado_entra', 'traslado_sale'],
  ...['cambio_de_propiedad_entra', 'cambio_de_propiedad_sale'],
] as const;
export type TipoDeMovimiento = (typeof TIPOS_DE_MOVIMIENTO)[number];

/**
 * Una fila normalizada de movimiento: lo que entró o salió de un corte un día. En la primera fase sale de `animales`
 * con sus historiales y bajas; con los lotes de la segunda fase se le suma su fuente sin tocar a quien la usa.
 */
export interface MovimientoDeCabezas {
  tipo: TipoDeMovimiento;
  fecha: string;
  localidadId: string;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  /** La causa de la baja (solo en las bajas). */
  causa: string | null;
  loteId?: string | null;
  cabezas: number;
}

const ENTRADAS: ReadonlySet<TipoDeMovimiento> = new Set<TipoDeMovimiento>([
  ...(['nacimiento', 'compra', 'otra_alta', 'reclasificacion_entra', 'traslado_entra'] as const),
  'cambio_de_propiedad_entra',
]);

/** Lo que el movimiento hace a las cabezas del corte: suma (`1`) o resta (`-1`). */
export const signoDe = (tipo: TipoDeMovimiento): 1 | -1 => (ENTRADAS.has(tipo) ? 1 : -1);
