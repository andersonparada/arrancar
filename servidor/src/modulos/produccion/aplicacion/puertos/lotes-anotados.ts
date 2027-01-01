import type { ClaseDeProducto } from '../../dominio/productos.js';

/** Un lote de varios productos como quedó guardado, antes de saber cuánto pesa cada cosa. */
export interface LoteAnotado {
  ordenId: string;
  numero: number;
  fecha: string;
  recetaId: string;
  receta: string;
  /** Materia prima usada, en la unidad de la receta. */
  preparada: string;
  unidad: string;
  /** Lo normal de la versión con que se hizo. */
  normal: string | null;
  materiaId: string;
  /** Los artículos que la receta dice que salen. */
  enLaReceta: string[];
  principal: { articuloId: string; unidadId: string; nombre: string; unidad: string } | null;
  /** Hay cambios de costo suyos por poner al día. */
  pendiente: boolean;
  /** Lo usado; `unidadId` es la de la bodega. */
  consumos: { articuloId: string; unidadId: string; usada: string; esBase: boolean }[];
  /** `buena` y `danada`, como se anotaron, en `unidadId`; `enBase`, las dos juntas según el kardex. */
  productos: {
    articuloId: string;
    nombre: string;
    unidad: string;
    unidadId: string;
    clase: ClaseDeProducto;
    buena: string;
    danada: string;
    enBase: string;
    costoCentavos: number;
    ventaCentavos: number;
  }[];
}
