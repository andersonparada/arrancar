import { diasEntre } from './edad.js';
import { CamadaInvalida } from './errores-de-reproduccion.js';
import { pareCamada, type Especie } from './especies.js';
import type { DatosDePropiedad } from './propiedad.js';

/** Lo que se dice de una camada además del parto: a qué lote van los nacidos vivos y cuánto pesan juntos. */
export interface DatosDeCamada {
  criasVivas: number;
  loteId: string | null;
  pesoTotalKg: string | null;
}

/** La cerda o el lote que la recibe: la finca y de quién son. */
export interface DuenoYFinca extends Pick<DatosDePropiedad, 'propietarioId' | 'propietario' | 'porcentajePropio'> {
  localidadId: string;
  propiedad: string;
}

/** @throws CamadaInvalida si la especie no pare camada. */
export function exigirEspecieConCamada(especie: Especie): void {
  if (!pareCamada(especie)) throw new CamadaInvalida('La camada es de las cerdas: anote este parto cría por cría.');
}

/** @throws CamadaInvalida si hay nacidos vivos sin lote, o lote o peso sin nacidos vivos, o el peso no es positivo. */
export function exigirDatosDeCamada({ criasVivas, loteId, pesoTotalKg }: DatosDeCamada): void {
  if (criasVivas > 0 && loteId === null) throw new CamadaInvalida('Elija el lote donde quedan los lechones.');
  if (criasVivas === 0 && (loteId !== null || pesoTotalKg !== null))
    throw new CamadaInvalida('Sin nacidos vivos no se anota lote ni peso.');
  if (pesoTotalKg !== null && !(Number(pesoTotalKg) > 0))
    throw new CamadaInvalida('El peso de la camada debe ser mayor que cero.');
}

const porcentaje = (valor: string | null): number => Number(valor ?? 0);

const mismoDueno = (a: DuenoYFinca, b: DuenoYFinca): boolean =>
  a.propiedad === b.propiedad &&
  a.propietarioId === b.propietarioId &&
  a.propietario === b.propietario &&
  porcentaje(a.porcentajePropio) === porcentaje(b.porcentajePropio);

/**
 * El lote de los lechones es de la especie de la madre, de su finca y del mismo dueño y porcentaje: así no se mezcla
 * lo que no es igual.
 * @throws CamadaInvalida si algo no coincide.
 */
export function exigirLoteDeLaCamada(
  madre: DuenoYFinca & { especie: Especie },
  lote: DuenoYFinca & { especie: Especie },
): void {
  if (lote.especie !== madre.especie) throw new CamadaInvalida('El lote debe ser de cerdos.');
  if (lote.localidadId !== madre.localidadId) throw new CamadaInvalida('El lote debe estar en la finca de la cerda.');
  if (!mismoDueno(madre, lote))
    throw new CamadaInvalida('El lote debe tener el mismo dueño y porcentaje que la cerda.');
}

/** Hasta estos días después del parto se entiende que la cerda sin destete sigue lactando. */
const DIAS_DE_LACTANCIA = 60;

/** La camada de un parto y la fecha de su destete vigente, si lo tiene. */
export interface PartoYDestete {
  fecha: string;
  criasVivas: number;
  destetado: string | null;
}

/** Si en esa fecha la cerda seguía criando la camada de alguno de esos partos. */
export const estabaLactando = (partos: readonly PartoYDestete[], fecha: string): boolean =>
  partos.some(
    (parto) =>
      parto.criasVivas > 0 &&
      parto.fecha <= fecha &&
      diasEntre(parto.fecha, fecha) <= DIAS_DE_LACTANCIA &&
      (parto.destetado === null || parto.destetado > fecha),
  );
