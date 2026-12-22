import type { ConceptoDeCalculo } from '../entrada.js';
import { deCentavosEnteros, numeroDeTexto } from '../dinero.js';
import { aEntero, entre, fraccion, por, sumaDe, type Fraccion } from '../fraccion.js';
import type { LineaCalculada } from '../salida.js';
import { horasDeLaJornada } from './minimo-del-finiquito.js';

/** Lo que se necesita para llevar a días lo que paga cada línea del finiquito. */
export interface DatosDelPiso {
  minimoDiario: number | null;
  conceptoPorId: ReadonlyMap<string, ConceptoDeCalculo>;
  /** Unidad del salario de la última condición: respaldo cuando el concepto no dice cómo se calcula. */
  unidadDelSalario?: string | null;
  /** Jornada de la última condición; sin ella se supone la de 8 horas y se avisa. */
  jornada?: string;
  /** Los días trabajados que paga el finiquito: con ellos se miden el destajo y el monto fijo (§31 punto D). */
  diasDeSalario?: string | null;
}

/** El piso y lo que no se pudo medir de él. */
export interface PisoDelFiniquito {
  /** Centavos. */
  monto: number;
  /** Alguna línea de salario no se pudo llevar a días: no suma al piso y rige §31.1. */
  desconocido: boolean;
  /** Se contaron horas sin saber la jornada: se usaron 8. */
  jornadaSupuesta: boolean;
}

/** Las líneas que pagan días de salario por su cantidad: las vacaciones, siempre en días. */
const NATURALEZAS_EN_DIAS = ['vacaciones_compensadas', 'vacaciones_gozadas'];

type Medida = 'dias' | 'horas' | 'periodo' | 'ninguna';

const MEDIDA_DE_LA_FORMA: Readonly<Record<string, Medida>> = {
  por_dia: 'dias',
  por_hora: 'horas',
  por_unidad: 'periodo',
  monto_fijo: 'periodo',
};
const MEDIDA_DE_LA_UNIDAD: Readonly<Record<string, Medida>> = { hora: 'horas', dia: 'dias' };

/** Cómo se mide lo que paga una línea de salario: por la forma de cálculo de su concepto o, sin ella, por la unidad del salario. */
function medidaDe(linea: LineaCalculada, datos: DatosDelPiso): Medida {
  const forma = datos.conceptoPorId.get(linea.conceptoId)?.formaDeCalculo ?? '';
  return MEDIDA_DE_LA_FORMA[forma] ?? MEDIDA_DE_LA_UNIDAD[datos.unidadDelSalario ?? ''] ?? 'ninguna';
}

const esDeVacaciones = ({ naturaleza }: LineaCalculada): boolean => NATURALEZAS_EN_DIAS.includes(naturaleza);

/** Los días del destajo o del monto fijo: los que paga el finiquito, o `null` si no se conocen. */
const diasDelPeriodo = ({ diasDeSalario }: DatosDelPiso): Fraccion | null =>
  diasDeSalario === undefined || diasDeSalario === null ? null : numeroDeTexto(diasDeSalario);

/** Los días que aporta una línea de salario, o `null` si no se pueden saber (no se adivinan). */
function diasDeLaLinea(linea: LineaCalculada, datos: DatosDelPiso): Fraccion | null {
  const cantidad = numeroDeTexto(linea.cantidad ?? '0');
  const medida = esDeVacaciones(linea) ? 'dias' : medidaDe(linea, datos);
  if (medida === 'dias') return cantidad;
  if (medida === 'horas') return entre(cantidad, fraccion(horasDeLaJornada(datos.jornada)));
  return medida === 'periodo' ? diasDelPeriodo(datos) : null;
}

/**
 * El mínimo que no se baja con `total_con_piso` (§37.11): el mínimo diario por los días de salario que paga el propio
 * finiquito, medidos según la unidad de cada línea (CT arts. 96 a y 116): por día, su cantidad; por hora, las horas entre
 * las de la jornada pactada (8 diurna, 7 mixta, 6 nocturna, 8 parcial); a destajo o monto fijo, los días que paga el
 * finiquito, nunca las unidades; las vacaciones, en días. Los días no se redondean; solo el monto, al centavo. Una línea
 * sin días conocidos no suma y queda `desconocido`. Los días del último período que se pagan en la planilla ordinaria
 * llevan allí su propio piso (mínimo × días del período) y no se cuentan dos veces.
 */
export function pisoDelFiniquito(lineas: readonly LineaCalculada[], datos: DatosDelPiso): PisoDelFiniquito {
  const { minimoDiario } = datos;
  if (minimoDiario === null) return { monto: 0, desconocido: false, jornadaSupuesta: false };
  const deDias = lineas.filter(
    ({ tipo, naturaleza, monto }) =>
      tipo === 'ingreso' &&
      monto > 0 &&
      (NATURALEZAS_EN_DIAS.includes(naturaleza) || naturaleza === 'salario_ordinario'),
  );
  const dias = deDias.map((linea) => diasDeLaLinea(linea, datos));
  const hayHoras = deDias.some((linea) => !esDeVacaciones(linea) && medidaDe(linea, datos) === 'horas');
  return {
    monto: aEntero(por(deCentavosEnteros(minimoDiario), sumaDe(dias.filter((d): d is Fraccion => d !== null)))),
    desconocido: dias.some((d) => d === null),
    jornadaSupuesta: hayHoras && datos.jornada === undefined,
  };
}
