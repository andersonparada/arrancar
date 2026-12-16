import { diasEntre, gananciaDiaria } from './ganancia-diaria.js';

/** Un pesaje de un animal dentro del período del reporte. */
export interface PesajeParaGanancia {
  animalId: string;
  arete: string | null;
  categoria: string;
  loteNombre: string | null;
  localidadNombre: string;
  fecha: string;
  pesoKg: number;
}

/** El primer y el último pesaje del animal en el período, y lo que ganó por día entre los dos. */
export interface GananciaDelAnimal {
  animalId: string;
  arete: string | null;
  categoria: string;
  loteNombre: string | null;
  localidadNombre: string;
  pesajes: number;
  fechaInicial: string;
  pesoInicialKg: number;
  fechaFinal: string;
  pesoFinalKg: number;
  dias: number;
  /** Kg por día; nula con menos de 7 días entre los dos pesajes o con un solo pesaje. */
  gananciaDiariaKg: number | null;
}

function deUnAnimal(pesajes: readonly PesajeParaGanancia[]): GananciaDelAnimal {
  const ordenados = [...pesajes].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const primero = ordenados[0] as PesajeParaGanancia;
  const ultimo = ordenados.at(-1) as PesajeParaGanancia;
  return {
    animalId: primero.animalId,
    arete: primero.arete,
    categoria: primero.categoria,
    loteNombre: primero.loteNombre,
    localidadNombre: primero.localidadNombre,
    pesajes: ordenados.length,
    fechaInicial: primero.fecha,
    pesoInicialKg: primero.pesoKg,
    fechaFinal: ultimo.fecha,
    pesoFinalKg: ultimo.pesoKg,
    dias: diasEntre(primero.fecha, ultimo.fecha),
    gananciaDiariaKg:
      ordenados.length < 2
        ? null
        : gananciaDiaria(
            { fecha: primero.fecha, pesoKg: primero.pesoKg },
            { fecha: ultimo.fecha, pesoKg: ultimo.pesoKg },
          ),
  };
}

/** La ganancia diaria de cada animal con pesajes en el período (§13), por arete. */
export function gananciaPorAnimal(pesajes: readonly PesajeParaGanancia[]): GananciaDelAnimal[] {
  const porAnimal = new Map<string, PesajeParaGanancia[]>();
  for (const pesaje of pesajes) porAnimal.set(pesaje.animalId, [...(porAnimal.get(pesaje.animalId) ?? []), pesaje]);
  return [...porAnimal.values()]
    .map(deUnAnimal)
    .sort((a, b) => (a.arete ?? '').localeCompare(b.arete ?? '') || a.animalId.localeCompare(b.animalId));
}
