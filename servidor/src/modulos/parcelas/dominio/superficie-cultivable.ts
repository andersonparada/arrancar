/** Una parcela activa de la finca con lo que regía en la fecha: su medición y su período de uso. */
export interface NodoDeSuperficie {
  id: string;
  madreId: string | null;
  nombre: string;
  /** Superficie útil medida, en centésimas de m²; nulo si no está medida. */
  utilCentesimas: number | null;
  /** Superficie total medida, en centésimas de m²; nulo si no está medida. */
  totalCentesimas: number | null;
  /** El uso de su propio período; nulo si no tiene ninguno. */
  uso: string | null;
}

/** Un terreno medido cuyas divisiones, juntas, miden más que él. */
export interface DivisionesDeMas {
  madreId: string;
  nombre: string;
  /** La medida que se pasan: la útil (las divisiones aprovechables) o la total (todas). */
  medida: 'util' | 'total';
  madreCentesimas: number;
  divisionesCentesimas: number;
}

export interface SuperficieCultivable {
  centesimas: number;
  divisionesDeMas: DivisionesDeMas[];
}

const USOS_DE_CULTIVO: readonly string[] = ['cultivo_anual', 'cultivo_permanente'];
/** Tierra que no se siembra ni se pastorea: la superficie útil del terreno ya la tiene descontada. */
const USOS_NO_APROVECHABLES: readonly string[] = ['bosque', 'conservacion', 'infraestructura'];

interface Rama {
  /** Lo cultivable del nodo y de todo lo que cuelga de él. */
  suma: number;
  /** La tierra útil que ocupa: su medida o, sin medir, la de sus divisiones; lo no aprovechable no cuenta. */
  aprovechable: number;
  /** La tierra total que ocupa, sea cual sea su uso: su medida o, sin medir, la de sus divisiones. */
  total: number;
}

type NodoMedido = NodoDeSuperficie & { utilCentesimas: number; totalCentesimas: number };

const estaMedido = (nodo: NodoDeSuperficie): nodo is NodoMedido =>
  nodo.utilCentesimas !== null && nodo.totalCentesimas !== null;

const sumar = (ramas: readonly Rama[], campo: keyof Rama): number =>
  ramas.reduce((total, rama) => total + rama[campo], 0);

/** Lo que el nodo ocupa visto desde su madre, y lo cultivable de él y de lo que cuelga. */
function ramaDe(nodo: NodoDeSuperficie, uso: string | null, divisiones: readonly Rama[]): Rama {
  const aprovecha = !USOS_NO_APROVECHABLES.includes(uso ?? '');
  const cubierta = { aprovechable: sumar(divisiones, 'aprovechable'), total: sumar(divisiones, 'total') };
  const suma = sumar(divisiones, 'suma');
  if (!estaMedido(nodo)) return { suma, ...cubierta };
  // Lo que queda sin dividir no puede pasar de la útil ni del terreno que las divisiones dejan libre.
  const libre = Math.min(nodo.utilCentesimas - cubierta.aprovechable, nodo.totalCentesimas - cubierta.total);
  const resto = USOS_DE_CULTIVO.includes(uso ?? '') ? Math.max(0, libre) : 0;
  const aprovechable = aprovecha ? nodo.utilCentesimas : cubierta.aprovechable;
  return { suma: suma + resto, aprovechable, total: nodo.totalCentesimas };
}

/** La medida del terreno que sus divisiones más se pasan; en empate, la total. Nulo si no se pasan. */
function excesoDe(nodo: NodoMedido, divisiones: readonly Rama[]): DivisionesDeMas | null {
  const { id: madreId, nombre, utilCentesimas, totalCentesimas } = nodo;
  const aprovechables = sumar(divisiones, 'aprovechable');
  const todas = sumar(divisiones, 'total');
  const porTotal = todas - totalCentesimas;
  const porUtil = aprovechables - utilCentesimas;
  if (Math.max(porTotal, porUtil) <= 0) return null;
  return porTotal >= porUtil
    ? { madreId, nombre, medida: 'total', madreCentesimas: totalCentesimas, divisionesCentesimas: todas }
    : { madreId, nombre, medida: 'util', madreCentesimas: utilCentesimas, divisionesCentesimas: aprovechables };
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
      const hermanas = this.hijas.get(madre);
      if (hermanas) hermanas.push(nodo);
      else this.hijas.set(madre, [nodo]);
    }
  }

  total(): number {
    return (this.hijas.get(null) ?? []).reduce((suma, raiz) => suma + this.rama(raiz, null).suma, 0);
  }

  private rama(nodo: NodoDeSuperficie, usoHeredado: string | null): Rama {
    const uso = nodo.uso ?? usoHeredado;
    const divisiones = (this.hijas.get(nodo.id) ?? []).map((hija) => this.rama(hija, uso));
    const exceso = estaMedido(nodo) ? excesoDe(nodo, divisiones) : null;
    if (exceso) this.divisionesDeMas.push(exceso);
    return ramaDe(nodo, uso, divisiones);
  }
}

/**
 * La superficie cultivable de una finca (`docs/modulos/diseno-centros-de-costo.md` §4.1): cada división cuenta por sí
 * misma y del terreno solo lo que le queda sin dividir. Una división sin período de uso hereda el de su terreno, y las
 * de bosque, conservación o infraestructura no se restan de la útil, que ya no las tiene.
 */
export function superficieCultivable(nodos: readonly NodoDeSuperficie[]): SuperficieCultivable {
  const arbol = new ArbolDeLaFinca(nodos);
  const centesimas = arbol.total();
  return { centesimas, divisionesDeMas: arbol.divisionesDeMas };
}
