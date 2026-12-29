import type { IngredienteAlMomentoDto } from '../../dto/anulacion-de-venta.dto.js';
import type { IngredienteDeLinea } from '../../puertos/puertos-de-produccion.js';

/** Cada artículo una sola vez, por nombre: la causa de una pérdida se dice por artículo y no por línea. */
export const ingredientesSinRepetir = (ingredientes: readonly IngredienteDeLinea[]): IngredienteAlMomentoDto[] =>
  [...new Map(ingredientes.map(({ articuloId, nombre }) => [articuloId, { articuloId, nombre }])).values()].sort(
    (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  );
