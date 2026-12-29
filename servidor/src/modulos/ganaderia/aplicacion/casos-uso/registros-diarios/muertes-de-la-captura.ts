import type { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import type { RegistroDiario } from '../../../dominio/registro-diario.js';
import type { RegistroDiarioDto } from '../../dto/registro-diario.dto.js';

/** En una captura de muertes, el renglón 1 son las muertes y el 2 los descartes, con o sin causa. */
export function muertesDeLaCaptura(filas: readonly MovimientoDeLote[]): { muertes: number; descartes: number } {
  const deRenglon = (renglon: number) =>
    filas
      .map((m) => m.instantanea())
      .filter((m) => m.renglon === renglon)
      .reduce((total, m) => total + m.cabezas, 0);
  return { muertes: deRenglon(1), descartes: deRenglon(2) };
}

/** `libro` es el del lote: de él salen las muertes que se anotaron con la misma captura. */
export function aDtoDeRegistro(registro: RegistroDiario, libro: readonly MovimientoDeLote[]): RegistroDiarioDto {
  const { id, empresaId, claveDeCaptura, anuladoEn, anuladoPor, ...datos } = registro.instantanea();
  // Las ya anuladas en el libro no cuentan.
  const filas = libro.filter((m) => {
    const { claveDeCaptura: clave, estado } = m.instantanea();
    return clave === claveDeCaptura && estado === 'vigente';
  });
  return { ...datos, id: id.valor, ...muertesDeLaCaptura(filas), anuladoEn: anuladoEn?.toISOString() ?? null };
}
