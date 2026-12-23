/** Una parcela activa de la finca con lo que regía en la fecha: su medición y su período de uso. */
export interface NodoDeSuperficie {
  id: string;
  madreId: string | null;
  nombre: string;
  /** Superficie útil medida, en centésimas de m²; nulo si no está medida. */
  utilCentesimas: number | null;
  /** El uso de su propio período; nulo si no tiene ninguno. */
  uso: string | null;
}

/** Un terreno medido cuyas divisiones, juntas, miden más que él. */
export interface DivisionesDeMas {
  madreId: string;
  nombre: string;
  madreCentesimas: number;
  divisionesCentesimas: number;
}

export interface SuperficieCultivable {
  centesimas: number;
  divisionesDeMas: DivisionesDeMas[];
}

const USOS_DE_CULTIVO: readonly string[] = ['cultivo_anual', 'cultivo_permanente'];

interface Rama {
  /** Lo cultivable del nodo y de todo lo que cuelga de él. */
  suma: number;
  /** La tierra que ocupa: su medida o, sin medir, la de sus divisiones. */
  cubierta: number;
}

/** Baja por el árbol de una finca sin contar dos veces la tierra de un terreno y la de sus divisiones. */
class ArbolDeLaFinca {
  readonly divisionesDeMas: DivisionesDeMas[] = [];
  private readonly hijas = new Map<string | null, NodoDeSuperficie[]>();

  constructor(nodos: readonly NodoDeSuperficie[]) {
    const presentes = new Set(nodos.map(({ id }) => id));
    for (const nodo of nodos) {
      // Si la madre no está (inactiva o fuera de la vista), el nodo cuenta como raíz: su tierra no se pierde.
      const madre = nodo.madreId !== null && presentes.has(nodo.madreId) ? nodo.madreId : null;
      this.hijas.set(madre, [...(this.hijas.get(madre) ?? []), nodo]);
    }
  }

  total(): number {
    return (this.hijas.get(null) ?? []).reduce((suma, raiz) => suma + this.rama(raiz, null).suma, 0);
  }

  private rama(nodo: NodoDeSuperficie, usoHeredado: string | null): Rama {
    const uso = nodo.uso ?? usoHeredado;
    const divisiones = (this.hijas.get(nodo.id) ?? []).map((hija) => this.rama(hija, uso));
    const suma = divisiones.reduce((total, hija) => total + hija.suma, 0);
    const cubierta = divisiones.reduce((total, hija) => total + hija.cubierta, 0);
    if (nodo.utilCentesimas === null) return { suma, cubierta };
    this.revisarMedidas(nodo, cubierta);
    const resto = USOS_DE_CULTIVO.includes(uso ?? '') ? Math.max(0, nodo.utilCentesimas - cubierta) : 0;
    return { suma: suma + resto, cubierta: nodo.utilCentesimas };
  }

  private revisarMedidas({ id, nombre, utilCentesimas }: NodoDeSuperficie, divisionesCentesimas: number): void {
    if (utilCentesimas === null || divisionesCentesimas <= utilCentesimas) return;
    this.divisionesDeMas.push({ madreId: id, nombre, madreCentesimas: utilCentesimas, divisionesCentesimas });
  }
}

/**
 * La superficie cultivable de una finca (`docs/modulos/diseno-centros-de-costo.md` §4.1): cada división cuenta por sí
 * misma y del terreno solo lo que le queda sin dividir. Una división sin período de uso hereda el de su terreno.
 */
export function superficieCultivable(nodos: readonly NodoDeSuperficie[]): SuperficieCultivable {
  const arbol = new ArbolDeLaFinca(nodos);
  const centesimas = arbol.total();
  return { centesimas, divisionesDeMas: arbol.divisionesDeMas };
}
