import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import { rotuloDeAnimal, type AnimalElegible } from '../traslados/seleccion-de-animales';

export interface LoElegidoParaVender {
  fecha: string;
  porCabezas: boolean;
  animales: readonly AnimalElegible[];
  lineas: readonly { loteId: string | null }[];
}

/** Lo que de lo elegido sigue en retiro de carne en la fecha de la venta, con hasta cuándo. */
export function retirosDeLoElegido(venta: LoElegidoParaVender, enRetiro: readonly AnimalEnRetiro[]): string[] {
  const vigentes = enRetiro.filter((r) => !!r.retiroDeCarneHasta && venta.fecha <= r.retiroDeCarneHasta);
  const hasta = (r: AnimalEnRetiro) => `en retiro de carne hasta el ${formatearFecha(r.retiroDeCarneHasta!)}`;
  if (venta.porCabezas) {
    const elegidos = new Set(venta.lineas.map((linea) => linea.loteId));
    return vigentes
      .filter((r) => !r.animalId && !!r.loteId && elegidos.has(r.loteId))
      .map((r) => `El lote ${r.loteCodigo} está ${hasta(r)}.`);
  }
  return venta.animales.flatMap((animal) => {
    const retiro = vigentes.find((r) => r.animalId === animal.id);
    return retiro ? [`${rotuloDeAnimal(animal)} está ${hasta(retiro)}.`] : [];
  });
}
