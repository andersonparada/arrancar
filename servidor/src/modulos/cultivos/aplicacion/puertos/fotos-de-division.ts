import type { DatosDeProduccionEsperada } from '../../dominio/produccion-esperada.js';

/** La producción esperada de un ciclo: la del principal y la de cada coproducto. */
export interface ProduccionesDelCiclo {
  produccionEsperada: string | null;
  produccionesEsperadas: DatosDeProduccionEsperada[];
}

/** El origen de una división como estaba antes y cómo quedó al dividir (la foto guardada en su auditoría). */
export interface FotoDelOrigen {
  antes: ProduccionesDelCiclo;
  /** Nula en las divisiones que se hicieron sin guardar cómo quedó el origen. */
  despues: ProduccionesDelCiclo | null;
}

export interface FotosDeDivision {
  /** La foto del origen que guardó la auditoría al dividir; nula si no se encuentra. */
  delOrigen(divisionId: string): Promise<FotoDelOrigen | null>;
}

/** Lo que la auditoría de la división guarda del origen: cómo estaba y, en `despuesDeDividir`, cómo quedó. */
export interface AnteriorDeLaDivision {
  produccionEsperada?: string | null;
  produccionesEsperadas?: DatosDeProduccionEsperada[];
  despuesDeDividir?: AnteriorDeLaDivision;
}

const produccionesDe = (foto: AnteriorDeLaDivision): ProduccionesDelCiclo => ({
  produccionEsperada: foto.produccionEsperada ?? null,
  produccionesEsperadas: (foto.produccionesEsperadas ?? []).map(({ articuloId, cantidad }) => ({
    articuloId,
    cantidad,
  })),
});

/** La foto del origen a partir de lo que guardó la auditoría de la división. */
export function fotoDelOrigenDe(anterior: AnteriorDeLaDivision): FotoDelOrigen {
  return {
    antes: produccionesDe(anterior),
    despues: anterior.despuesDeDividir ? produccionesDe(anterior.despuesDeDividir) : null,
  };
}
