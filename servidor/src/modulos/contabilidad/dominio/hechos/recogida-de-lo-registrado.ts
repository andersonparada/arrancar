import { informanteDe } from './auxiliares-de-la-apertura.js';
import { nombreDeModulo } from './modulos-que-informan.js';
import type { CandidataDeContraria } from './partida-contraria.js';
import type { LineaPlanificada, PartidaPlanificada } from './plan-de-hecho.js';

/** Lo que hace falta saber además de las partidas que el documento habría tenido. */
export interface SituacionDeLoRegistrado {
  /** El módulo dueño de lo que está por asignar (Caja chica o Cuentas por liquidar). */
  destino: string;
  /** Se desligó un cheque de apertura: el cheque sigue en el banco. */
  desligado: boolean;
}

const DESLIGADO = 'Pago desligado de un cheque de apertura que sigue en el banco. Se salda al clasificar el cheque';

const MOVIMIENTO =
  'Movimiento bancario que la apertura ya incluía. Se salda contra el gasto o contra ajustes de ejercicios anteriores';

const DESCRIPCIONES: Partial<Record<LineaPlanificada['rol'], string>> = {
  puente_de_apertura: 'Pago que la apertura ya incluía. Se salda contra Puente de apertura',
  cuenta_bancaria: MOVIMIENTO,
  concepto_bancario: MOVIMIENTO,
  pagos_por_aplicar: MOVIMIENTO,
  isr_sobre_intereses: MOVIMIENTO,
};

function descripcionDe(rol: LineaPlanificada['rol'], glosa: string): string {
  return (
    DESCRIPCIONES[rol] ??
    `${glosa}, que la apertura ya incluía. Se salda contra el gasto o, si es de otro ejercicio, contra ajustes de ejercicios anteriores`
  );
}

/** Lo que dice una línea cuyo saldo nadie puso en la apertura porque su módulo no informó. */
function sinInformar(rol: LineaPlanificada['rol'], { destino }: SituacionDeLoRegistrado, glosa: string) {
  const informante = informanteDe(rol);
  const modulo = informante.tipo === 'destino' ? destino : informante.tipo === 'modulo' ? informante.modulo : null;
  if (modulo === null) return undefined;
  return (
    `${glosa}: ${nombreDeModulo(modulo)} no informó este saldo en la apertura. ` +
    'Se salda contra la cuenta donde el contador dejó ese saldo'
  );
}

function candidata(
  original: LineaPlanificada,
  { glosa, situacion }: { glosa: string; situacion: SituacionDeLoRegistrado },
): CandidataDeContraria {
  const linea = { ...original, debe: original.haber, haber: original.debe, descripcion: null };
  const delCheque = situacion.desligado && linea.rol === 'cuenta_bancaria';
  return {
    linea,
    fueraDeSuCuenta: delCheque,
    porRegularizar: {
      concepto: `${linea.rol}:${linea.llave ?? ''}`,
      descripcion: delCheque ? DESLIGADO : descripcionDe(linea.rol, glosa),
      sinInformar: sinInformar(linea.rol, situacion, glosa),
    },
  };
}

/** Las líneas que quitan lo que la apertura trajo: las de las partidas que habría tenido el documento, al revés. */
export function candidatasDeLoRegistrado(
  partidas: readonly PartidaPlanificada[],
  situacion: SituacionDeLoRegistrado,
): CandidataDeContraria[] {
  return partidas.flatMap(({ glosa, lineas }) => lineas.map((linea) => candidata(linea, { glosa, situacion })));
}
