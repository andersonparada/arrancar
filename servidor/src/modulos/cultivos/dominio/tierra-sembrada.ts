import { areaOcupada, seTraslapan, type OcupacionDeParcela, type RangoDeFechas } from './area-disponible.js';

/** Una parcela del árbol de un terreno, con la superficie útil que regía en la fecha. */
export interface NodoDeRama {
  parcelaId: string;
  madreId: string | null;
  codigo: string;
  nombre: string;
  /** Centésimas de m²; nulo si no tiene medición. */
  utilCentesimas: number | null;
}

/** Lo que un ciclo abierto ocupa de una parcela concreta. */
export interface OcupacionEnLaRama extends OcupacionDeParcela {
  parcelaId: string;
}

/** Un terreno sembrado dos veces; sin `terrenoSembrado`, son sus divisiones las que suman de más. */
export interface DobleSiembra {
  terreno: string;
  terrenoSembrado: boolean;
  divisiones: string[];
}

/** El árbol de un terreno con lo que los ciclos abiertos ocupan de cada una de sus parcelas. */
export class TierraSembrada {
  private readonly nodos: ReadonlyMap<string, NodoDeRama>;

  constructor(
    nodos: readonly NodoDeRama[],
    private readonly ocupaciones: readonly OcupacionEnLaRama[] = [],
  ) {
    this.nodos = new Map(nodos.map((nodo) => [nodo.parcelaId, nodo]));
  }

  /** La parcela y sus ancestros, de ella hacia arriba. */
  conAncestros(parcelaId: string): NodoDeRama[] {
    const cadena: NodoDeRama[] = [];
    let nodo = this.nodos.get(parcelaId);
    while (nodo) {
      cadena.push(nodo);
      nodo = nodo.madreId === null ? undefined : this.nodos.get(nodo.madreId);
    }
    return cadena;
  }

  /** Si la parcela es la del terreno o una división suya, a cualquier nivel. */
  esDe(terrenoId: string, parcelaId: string): boolean {
    return this.conAncestros(parcelaId).some((nodo) => nodo.parcelaId === terrenoId);
  }

  tieneDivisiones(parcelaId: string): boolean {
    return [...this.nodos.values()].some((nodo) => nodo.madreId === parcelaId);
  }

  /** Lo que ocupan la parcela y todo lo que está debajo de ella. */
  ocupacionDe(parcelaId: string): OcupacionEnLaRama[] {
    return this.ocupaciones.filter((ocupacion) => this.esDe(parcelaId, ocupacion.parcelaId));
  }

  /** Los terrenos con divisiones, entre los de las parcelas del ciclo y sus ancestros, donde ya no cabe lo sembrado. */
  sembradaDosVeces(cicloId: string, parcelaIds: readonly string[]): DobleSiembra[] {
    const cadenas = parcelaIds.flatMap((parcelaId) => this.conAncestros(parcelaId));
    return [...new Set(cadenas)].flatMap((nodo) => this.dobleSiembraEn(nodo, cicloId));
  }

  private dobleSiembraEn(nodo: NodoDeRama, cicloId: string): DobleSiembra[] {
    if (nodo.utilCentesimas === null || !this.tieneDivisiones(nodo.parcelaId)) return [];
    const ocupaciones = this.ocupacionDe(nodo.parcelaId);
    const propia = ocupaciones.find((ocupacion) => ocupacion.cicloId === cicloId && !ocupacion.asociado);
    if (!propia || areaOcupada(ocupaciones, propia) <= nodo.utilCentesimas) return [];
    const vigentes = ocupaciones.filter((ocupacion) => !ocupacion.asociado && seTraslapan(ocupacion, propia));
    const deDivisiones = vigentes.filter((ocupacion) => ocupacion.parcelaId !== nodo.parcelaId);
    if (deDivisiones.length === 0) return [];
    const divisiones = [...new Set(deDivisiones.map((ocupacion) => this.nodos.get(ocupacion.parcelaId)!.nombre))];
    return [{ terreno: nodo.nombre, terrenoSembrado: deDivisiones.length < vigentes.length, divisiones }];
  }
}

/** Lo que se quiere sembrar en un terreno (él y sus divisiones) frente a lo que ya tiene. */
export interface SiembraEnElTerreno {
  cicloId: string | null;
  rango: RangoDeFechas;
  pedidaCentesimas: number;
  utilCentesimas: number;
  /** Lo abierto en el terreno y sus divisiones, incluido lo que el propio ciclo ya tenía guardado. */
  ocupaciones: readonly OcupacionEnLaRama[];
  conDivisiones: boolean;
}

/**
 * El área que quedaría sembrada si no cabe en la superficie útil; nulo si se admite. En un terreno con divisiones que
 * ya estaba sembrado dos veces, se admite editar la siembra sin subir su área ni empeorar lo que había.
 */
export function areaQueNoCabe(siembra: SiembraEnElTerreno): number | null {
  const propias = siembra.ocupaciones.filter((ocupacion) => ocupacion.cicloId === siembra.cicloId);
  const ajenas = siembra.ocupaciones.filter((ocupacion) => ocupacion.cicloId !== siembra.cicloId);
  const ocupada = areaOcupada(ajenas, siembra.rango) + siembra.pedidaCentesimas;
  if (ocupada <= siembra.utilCentesimas) return null;
  const anterior = propias[0];
  const noEmpeora =
    siembra.conDivisiones &&
    anterior !== undefined &&
    areaOcupada(propias, anterior) >= siembra.pedidaCentesimas &&
    areaOcupada(siembra.ocupaciones, anterior) >= ocupada;
  return noEmpeora ? null : ocupada;
}
