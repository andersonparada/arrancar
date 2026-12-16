import { diasEntre, mesesCumplidos } from './edad.js';
import { recorrerLaHistoria, type Concepcion } from './concepciones.js';
import { enLasFincas, estaEn, type Fincas, type HistoriaPorFinca, type PartoDeFinca } from './historia-por-finca.js';
import { cuentaComoParto } from './reglas-del-parto.js';

export * from './historia-por-finca.js';

/** Los topes de los indicadores: lo que pase de los máximos sale aparte, como atípico, y no entra al promedio. */
export interface TopesDeIndicadores {
  diasMaximosDeIntervalo: number;
  diasMaximosAbiertos: number;
  /** Una vaca vacía con más días que estos desde su último parto cuenta en la alerta de cierre. */
  diasDeAlerta: number;
}

/** El período y lo que hace falta para atribuir a las fincas elegidas los eventos de la historia. */
export interface PeriodoDeIndicadores {
  desde: string;
  hasta: string;
  fincas: Fincas;
  topes: TopesDeIndicadores;
  /** Los días de gestación de la especie (con ellos se saca la concepción de un parto sin diagnóstico). */
  diasDeGestacion: number | null;
}

/** Lo que una hembra aporta a los promedios del período: cada valor es de un evento del período, nunca de otro año. */
export interface IndicadoresPorFinca {
  intervalosEntrePartos: number[];
  intervalosAtipicos: number;
  diasAbiertos: number[];
  diasAbiertosAtipicos: number;
  serviciosPorConcepcion: number[];
  edadAlPrimerPartoMeses: number | null;
  /** Vacía al cierre, en una de las fincas elegidas, con más días desde el parto que el tope de alerta. */
  vaciaEnAlerta: boolean;
}

const enElPeriodo = (fecha: string, { desde, hasta }: PeriodoDeIndicadores): boolean =>
  fecha >= desde && fecha <= hasta;

const separar = (valores: readonly number[], maximo: number) => ({
  validos: valores.filter((dias) => dias <= maximo),
  atipicos: valores.filter((dias) => dias > maximo).length,
});

/** Los intervalos que cierra un parto del período en las fincas elegidas (el parto anterior puede ser de antes). */
function intervalosDelPeriodo(partos: readonly PartoDeFinca[], periodo: PeriodoDeIndicadores): number[] {
  return partos.flatMap((parto, i) =>
    i > 0 && enElPeriodo(parto.fecha, periodo) && estaEn(parto, periodo.fincas)
      ? [diasEntre((partos[i - 1] as PartoDeFinca).fecha, parto.fecha)]
      : [],
  );
}

/** Días abiertos de las concepciones del período, de la finca del parto que abre el intervalo. */
function diasAbiertosDelPeriodo(concepciones: readonly Concepcion[], { fincas }: PeriodoDeIndicadores): number[] {
  return concepciones.flatMap(({ partoQueAbre, fecha }) =>
    partoQueAbre !== null && estaEn(partoQueAbre, fincas) ? [Math.max(0, diasEntre(partoQueAbre.fecha, fecha))] : [],
  );
}

/** Servicios de cada concepción del período, desde el parto o el diagnóstico vacío anterior, de las fincas elegidas. */
function serviciosDeLasConcepciones(
  historia: HistoriaPorFinca,
  concepciones: readonly Concepcion[],
  { fincas }: PeriodoDeIndicadores,
): number[] {
  const servicios = enLasFincas(historia.servicios, fincas);
  return concepciones
    .map(({ confirmadaEl, servicioDespuesDe }) =>
      servicios.filter((s) => s.fecha <= confirmadaEl && (servicioDespuesDe === null || s.fecha > servicioDespuesDe)),
    )
    .filter((delCiclo) => delCiclo.length > 0)
    .map((delCiclo) => delCiclo.length);
}

/** Edad al primer parto, solo si ese parto fue en el período y en las fincas elegidas. */
function edadAlPrimerPartoEn(
  historia: HistoriaPorFinca,
  primero: PartoDeFinca | undefined,
  periodo: PeriodoDeIndicadores,
) {
  if (!historia.fechaDeNacimiento || primero === undefined) return null;
  if (!enElPeriodo(primero.fecha, periodo) || !estaEn(primero, periodo.fincas)) return null;
  return mesesCumplidos(historia.fechaDeNacimiento, primero.fecha);
}

/**
 * Los indicadores de la hembra que se atribuyen a las fincas elegidas, con los eventos del período (el informe de 2025
 * es el de 2025): el intervalo que cierra un parto del período, la edad de su primer parto si fue en el período, y los
 * días abiertos y servicios de las concepciones del período. Lo que pasa de los topes sale aparte como atípico.
 */
export function indicadoresEnLasFincas(historia: HistoriaPorFinca, periodo: PeriodoDeIndicadores): IndicadoresPorFinca {
  const { topes, fincas, hasta } = periodo;
  const partos = historia.partos
    .filter((parto) => cuentaComoParto(parto.tipo) && parto.fecha <= hasta)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const recorrido = recorrerLaHistoria(historia, periodo.diasDeGestacion);
  const delPeriodo = recorrido.concepciones.filter((c) => enElPeriodo(c.fecha, periodo));
  const intervalos = separar(intervalosDelPeriodo(partos, periodo), topes.diasMaximosDeIntervalo);
  const abiertos = separar(diasAbiertosDelPeriodo(delPeriodo, periodo), topes.diasMaximosAbiertos);
  const { ultimoParto } = recorrido;
  return {
    intervalosEntrePartos: intervalos.validos,
    intervalosAtipicos: intervalos.atipicos,
    diasAbiertos: abiertos.validos,
    diasAbiertosAtipicos: abiertos.atipicos,
    serviciosPorConcepcion: serviciosDeLasConcepciones(historia, delPeriodo, periodo),
    edadAlPrimerPartoMeses: edadAlPrimerPartoEn(historia, partos[0], periodo),
    vaciaEnAlerta:
      historia.localidadAlCierre !== null &&
      fincas.has(historia.localidadAlCierre) &&
      !recorrido.prenadaAlCierre &&
      ultimoParto !== null &&
      diasEntre(ultimoParto.fecha, hasta) > topes.diasDeAlerta,
  };
}
