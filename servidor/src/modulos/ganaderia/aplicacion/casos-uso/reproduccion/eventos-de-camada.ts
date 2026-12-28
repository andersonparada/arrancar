import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Animal } from '../../../dominio/animal.js';
import { AltaAnulada, AnimalesDadosDeAlta, type DatosDeAnimalesDadosDeAlta } from '../../../dominio/eventos.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';

/** Los lechones de una camada entran (o dejan de estar) como cabezas de un lote, no como animales. */
export function datosDelEventoDeCamada(
  operador: Operador,
  { nacimiento, madre }: { nacimiento: PropiedadesDeMovimiento; madre: Animal },
): DatosDeAnimalesDadosDeAlta {
  const { localidadId, fecha, loteId, categoria, cabezas, pesoTotalKg, partoId } = nacimiento;
  const { especie, proposito } = madre.instantanea();
  const peso = pesoTotalKg === null ? {} : { pesoKg: pesoTotalKg };
  return {
    empresaId: operador.empresaId,
    localidadId,
    fecha,
    origen: 'nacimiento',
    partoId: partoId!,
    animales: [{ loteId, especie, cabezas, categoria, proposito, ...peso }],
  };
}

export const camadaDadaDeAlta = (datos: DatosDeAnimalesDadosDeAlta) => new AnimalesDadosDeAlta(datos);
export const camadaAnulada = (datos: DatosDeAnimalesDadosDeAlta) => new AltaAnulada(datos);
