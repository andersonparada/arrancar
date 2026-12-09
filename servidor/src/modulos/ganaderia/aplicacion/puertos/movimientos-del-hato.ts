import type { AnimalParaMover } from '../../dominio/movimiento-de-animales.js';

/** A dónde van los animales de un traslado y qué más cambia con él. */
export interface DestinoDeMovimiento {
  fecha: string;
  localidadId: string;
  parcelaId: string | null;
  trasladoId: string;
  /** El lote que viaja completo con sus animales (su finca cambia con ellos); nulo si se mueven animales sueltos. */
  loteQueSeMueve: string | null;
  /** Los animales sueltos que cambian de finca salen de su lote. */
  sacarDelLote: boolean;
}

/**
 * Lo que un traslado lee y escribe del hato: las ubicaciones de los animales y las copias de `animales` (finca,
 * potrero y lote), juntas en la transacción. La seguridad por empresa y por finca (RLS) limita lo que se ve.
 */
export interface MovimientosDelHato {
  /** Los animales pedidos que el operador ve (los que no aparecen no existen para él), con su ubicación de hoy. */
  animales(animalIds: string[]): Promise<AnimalParaMover[]>;
  /** Los animales en el hato que están hoy en el lote. */
  animalesDelLote(loteId: string): Promise<AnimalParaMover[]>;
  /** Cierra la ubicación vigente un día antes de `fecha`, abre la nueva y actualiza las copias de cada animal. */
  reubicar(animalIds: string[], destino: DestinoDeMovimiento): Promise<void>;
}

/** Una ubicación que creó un traslado. */
export interface UbicacionDeTraslado {
  animalId: string;
  /** Nula si el animal sigue ahí; con fecha, si después hubo otro movimiento. */
  hasta: string | null;
  /** Cada lote en que estuvo el animal desde el traslado (uno por fila) y la finca de ese lote; nulos si en ninguno. */
  loteId: string | null;
  loteLocalidadId: string | null;
}

/** Un animal que el traslado sacó de su lote (por irse solo a otra finca) y ese lote. */
export type SalidaDeLote = {
  animalId: string;
  loteId: string;
  loteAbierto: boolean;
  loteLocalidadId: string;
  /** La finca en que estaba el animal antes del traslado. */
  localidadDeOrigenId: string;
};

/** Lo que hace falta para deshacer un traslado. */
export interface RestitucionDeTraslado {
  trasladoId: string;
  fecha: string;
  /** El lote que viajó completo, y la finca a la que regresa. */
  loteQueSeMovio: { loteId: string; localidadDeOrigenId: string } | null;
}

/** Deshacer un traslado: restituye las ubicaciones y las copias de los animales. */
export interface RestitucionesDeTraslados {
  ubicacionesDelTraslado(trasladoId: string): Promise<UbicacionDeTraslado[]>;
  /** Los animales que el traslado sacó de su lote: al anularlo vuelven a él si sigue abierto y en su finca. */
  salidasDeLote(trasladoId: string): Promise<SalidaDeLote[]>;
  /** Borra las ubicaciones del traslado, reabre las anteriores y vuelve a copiarlas en cada animal. */
  restituir(restitucion: RestitucionDeTraslado): Promise<void>;
}
