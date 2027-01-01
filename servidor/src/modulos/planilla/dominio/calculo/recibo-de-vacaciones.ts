import { sumarDias } from '../periodos-de-planilla.js';
import { avisosDeEmbargos } from './avisos-de-embargos.js';
import { avisosDelIgss, excedeLosDiasSinDpi } from './avisos.js';
import { basesDe } from './bases.js';
import { finDeLaSemana } from './calendario-de-calculo.js';
import type { SeptimoPorCompletar } from './septimo-por-completar.js';
import { bonificacionDelGoce } from './bonificacion-del-goce.js';
import { crearContexto, type ContextoDeCalculo } from './contexto.js';
import { cotizaAlIgss } from './cuotas.js';
import { diasDeLosTramos } from './dias.js';
import type { ConceptoDeCalculo, EntradaDeCalculo } from './entrada.js';
import { aEntero, aTexto, fraccion, por, type Fraccion } from './fraccion.js';
import { CONCEPTO_DE_COMPLEMENTO_DE_VACACIONES } from '../vacaciones/complemento-del-goce.js';
import { lineaDe } from './lineas.js';
import { lineasConDependientes } from './motor.js';
import type { AvisoDeRecibo, LineaCalculada, ReciboCalculado } from './salida.js';
import { totalesDe } from './totales.js';

const SIN_DIAS = { tramos: [] };

/** El goce que paga un recibo, con su salario diario ya calculado. */
export interface GoceAPagar {
  novedadId: string;
  /** Días seguidos con el mismo salario diario (un goce que cruza el 1 de enero puede tener dos). */
  tramos: readonly { desde: string; dias: number; diario: Fraccion }[];
  /** Bonificación incentivo ya pagada de cada mes del goce (`AAAA-MM`), en centavos. */
  bonificacionDelMes: ReadonlyMap<string, number>;
  /** La fecha en que se paga la planilla: el pago de las vacaciones es anticipado (CT art. 134). */
  fechaDePago: string;
  /** Lo que el cálculo del diario quiere que se revise, sin cifras. */
  avisos: readonly string[];
  /** Lo que falta del séptimo de las semanas que una ordinaria pagó antes de saber del goce: va en línea aparte. */
  septimos?: readonly SeptimoPorCompletar[];
}

const fechasDelGoce = ({ tramos }: GoceAPagar): string[] =>
  tramos.flatMap(({ desde, dias }) => Array.from({ length: dias }, (_, i) => sumarDias(desde, i)));

/** La entrada con la que se calcula, y se recalcula al ajustar una línea, el recibo de ese goce. */
export const entradaDelReciboDeVacaciones = (
  entrada: EntradaDeCalculo,
  { tramos }: { tramos: readonly { desde: string; dias: number }[] },
): EntradaDeCalculo => ({ ...entrada, diasDelGocePagado: tramos.reduce((total, { dias }) => total + dias, 0) });

/** Una línea de vacaciones por cada salario diario del goce, enlazada a él. */
function lineasDeVacaciones(contexto: ContextoDeCalculo, goce: GoceAPagar): LineaCalculada[] {
  const concepto = contexto.conceptoDeSistema('vacaciones_gozadas');
  return goce.tramos.map(({ dias, diario }) =>
    lineaDe(concepto, {
      monto: aEntero(por(diario, fraccion(dias))),
      origen: 'novedad',
      cantidad: String(dias),
      valor: (aEntero(por(diario, fraccion(100))) / 10_000).toFixed(4),
      novedadId: goce.novedadId,
    }),
  );
}

/** Cada día del goce y, el día que termina su semana, la parte del descanso que faltaba del séptimo. */
const diasConBonificacion = (fechas: readonly string[], septimos: readonly SeptimoPorCompletar[]) => [
  ...fechas.map((fecha) => ({ fecha, dias: fraccion(1) })),
  ...septimos.map(({ semanaDesde, dias }) => ({ fecha: finDeLaSemana(semanaDesde), dias })),
];

/** Que el goce cruce de mes (el siguiente puede quedar bajo la cuota mínima del IGSS) o no se pague por anticipado. */
function avisosDelGoce(goce: GoceAPagar, fechas: readonly string[]): AvisoDeRecibo[] {
  const [primera = ''] = fechas;
  const codigos = [...goce.avisos];
  if (primera.slice(0, 7) !== fechas.at(-1)!.slice(0, 7)) codigos.push('goce_cruza_de_mes');
  if (goce.fechaDePago >= primera) codigos.push('vacaciones_sin_pago_anticipado');
  return codigos.map((codigo) => ({ codigo, detalle: primera }));
}

function avisosDelRecibo(contexto: ContextoDeCalculo, cuantos: number): AvisoDeRecibo[] {
  const sinDpi = excedeLosDiasSinDpi(contexto, fraccion(cuantos));
  return [...avisosDelIgss(contexto), ...(sinDpi ? [{ codigo: 'dias_sin_dpi_excedidos', detalle: null }] : [])];
}

/** Los días pagados son los calendario del goce; trabajados, ninguno. */
function reciboDe(
  contexto: ContextoDeCalculo,
  { lineas, avisos, pagados }: { lineas: LineaCalculada[]; avisos: AvisoDeRecibo[]; pagados: number },
): ReciboCalculado {
  const { trabajador } = contexto.entrada;
  return {
    ...totalesDe(lineas),
    diasPagados: aTexto(fraccion(pagados)),
    diasLaborados: '0.00',
    afiliadoIgss: trabajador.afiliadoIgss,
    cotizaIgss: cotizaAlIgss(contexto),
    sinDocumento: trabajador.sinDocumento,
    bases: basesDe(lineas),
    lineas,
    avisos,
  };
}

/**
 * El recibo de un goce de vacaciones (CT arts. 130 y 134): las vacaciones, su bonificación por mes, las cuotas, los
 * aportes, las provisiones y los embargos. La entrada no lleva conceptos de la condición ni otros descuentos: el sueldo,
 * el ISR fijo, los préstamos y los anticipos siguen en la planilla ordinaria.
 */
export function calcularReciboDeVacaciones(entrada: EntradaDeCalculo, goce: GoceAPagar): ReciboCalculado {
  const fechas = fechasDelGoce(goce);
  const contexto = crearContexto(entradaDelReciboDeVacaciones(entrada, goce));
  const septimos = goce.septimos ?? [];
  const dias = diasDeLosTramos(contexto);
  const fijas = [
    ...lineasDeVacaciones(contexto, goce),
    ...septimos.map(({ linea }) => linea),
    ...bonificacionDelGoce(contexto, diasConBonificacion(fechas, septimos), goce.bonificacionDelMes),
  ];
  const lineas = lineasConDependientes(contexto, { dias, fijas, omitir: new Set() });
  const avisos = [
    ...avisosDelRecibo(contexto, fechas.length),
    ...avisosDelGoce(goce, fechas),
    ...avisosDeEmbargos(contexto, { dias, lineas }),
  ];
  return reciboDe(contexto, { lineas, avisos, pagados: fechas.length });
}

/** El complemento de un goce «con su sueldo»: solo la diferencia, sin días ni bonificación. */
export interface ComplementoAPagar {
  novedadId: string;
  /** Centavos. */
  monto: number;
  primerDia: string;
}

/** La línea «Complemento de vacaciones», enlazada a su goce y sin cantidad: sus días ya restaron del derecho. */
export function lineaDeComplemento(
  concepto: ConceptoDeCalculo,
  { monto, novedadId }: Pick<ComplementoAPagar, 'monto' | 'novedadId'>,
): LineaCalculada {
  // La base guarda lo medido: al aprobar se compara con lo que se mediría hoy, aunque el monto se haya ajustado a mano.
  return lineaDe(concepto, { monto, base: monto, origen: 'novedad', novedadId });
}

/**
 * El recibo de vacaciones de un goce «con su sueldo» (PL-COM-e): el complemento con sus cuotas, aportes, provisiones y
 * embargos. El sueldo y la bonificación de esos días ya fueron en la planilla ordinaria.
 */
export function calcularReciboDeComplemento(
  entrada: EntradaDeCalculo,
  complemento: ComplementoAPagar & Pick<GoceAPagar, 'fechaDePago' | 'avisos'>,
): ReciboCalculado {
  const contexto = crearContexto(entradaDelReciboDeVacaciones(entrada, SIN_DIAS));
  const dias = diasDeLosTramos(contexto);
  const concepto = contexto.conceptoDeSistema(CONCEPTO_DE_COMPLEMENTO_DE_VACACIONES);
  const fijas = [lineaDeComplemento(concepto, complemento)];
  const lineas = lineasConDependientes(contexto, { dias, fijas, omitir: new Set() });
  const codigos = [...complemento.avisos, 'complemento_revise_isr'];
  if (complemento.fechaDePago >= complemento.primerDia) codigos.push('vacaciones_sin_pago_anticipado');
  const avisos = [
    ...avisosDelRecibo(contexto, 0),
    ...codigos.map((codigo) => ({ codigo, detalle: complemento.primerDia })),
    ...avisosDeEmbargos(contexto, { dias, lineas }),
  ];
  return reciboDe(contexto, { lineas, avisos, pagados: 0 });
}
