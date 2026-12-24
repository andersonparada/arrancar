import type { DescuentoDeCalculo, NovedadDeCalculo } from './entrada.js';
import { esAlimentosVigentes, fechaDeLaOrden } from './orden-de-embargos.js';
import type { LineaCalculada } from './salida.js';
import type { ClaseDeDescuento } from '../datos-de-descuento.js';

/** El lugar de cada clase en la fila (§3.10, PL-ORD): IGSS 0, ISR 1, alimentos 2 y embargos comunes 3, y después estos. */
const ANTICIPOS = 4;
const DEUDAS_CON_EL_PATRONO = 5;
const CUOTAS_SINDICALES = 6;
const PRESTAMOS_Y_VOLUNTARIOS = 7;

const PASO_DE_LA_CLASE: Readonly<Record<ClaseDeDescuento, number>> = {
  embargo_alimentos: 2,
  embargo_comun: 3,
  anticipo: ANTICIPOS,
  deuda_con_el_patrono: DEUDAS_CON_EL_PATRONO,
  cuota_sindical: CUOTAS_SINDICALES,
  prestamo_de_tercero: PRESTAMOS_Y_VOLUNTARIOS,
  otro_voluntario: PRESTAMOS_Y_VOLUNTARIOS,
};

/** Para las líneas sin descuento programado (novedades o de la condición); lo que no está aquí va con los anticipos. */
const PASO_DE_LA_NATURALEZA: Readonly<Record<string, number>> = {
  igss_laboral: 0,
  isr: 1,
  embargo_alimentos: 2,
  embargo_judicial: 3,
  cuota_sindical: CUOTAS_SINDICALES,
  prestamo_de_tercero: PRESTAMOS_Y_VOLUNTARIOS,
  otro_descuento_voluntario: PRESTAMOS_Y_VOLUNTARIOS,
};

/** De dónde salen las fechas que ordenan las líneas. */
export interface DatosDelOrden {
  descuentos: readonly DescuentoDeCalculo[];
  /** La fecha de cada novedad, por su id. */
  fechaDeNovedad: ReadonlyMap<string, string>;
}

export const fechasDeNovedades = (novedades: readonly Pick<NovedadDeCalculo, 'id' | 'fecha'>[]): Map<string, string> =>
  new Map(novedades.map(({ id, fecha }) => [id, fecha]));

/** Desde cuándo cuenta un descuento para hacer fila: el más antiguo de su clase va primero. */
export function fechaDeAntiguedad(descuento: DescuentoDeCalculo): string {
  const { clase, fechaDeInicio, constanciaFecha, fechaDeEntregaAnterior, fechaDePago } = descuento;
  if (clase === 'embargo_alimentos' || clase === 'embargo_comun') return fechaDeLaOrden(descuento);
  if (clase === 'anticipo') return fechaDeEntregaAnterior ?? fechaDePago ?? fechaDeInicio;
  return constanciaFecha ?? fechaDeInicio;
}

/** Las llaves de una línea, de la que manda a la que solo desempata; la siguiente cuenta si la anterior empata. */
type Llaves = [paso: number, fecha: string, sinProgramar: string, registro: string, codigo: string, id: string];

/** Va después de cualquier fecha: lo que no tiene una queda al final de su paso. */
const SIN_FECHA = '9999-99-99';

const pasoDelDescuento = (descuento: DescuentoDeCalculo): number =>
  descuento.clase === 'embargo_alimentos' && !esAlimentosVigentes(descuento)
    ? PASO_DE_LA_CLASE.embargo_comun
    : PASO_DE_LA_CLASE[descuento.clase];

export const pasoDeNaturaleza = (naturaleza: string): number => PASO_DE_LA_NATURALEZA[naturaleza] ?? ANTICIPOS;

function llavesDe(linea: LineaCalculada, { descuentos, fechaDeNovedad }: DatosDelOrden): Llaves {
  const descuento = descuentos.find(({ id }) => id === linea.descuentoProgramadoId);
  if (descuento !== undefined) {
    const { registradoEn, id } = descuento;
    return [pasoDelDescuento(descuento), fechaDeAntiguedad(descuento), '0', registradoEn, linea.codigo, id];
  }
  const fecha = fechaDeNovedad.get(linea.novedadId ?? '') ?? SIN_FECHA;
  return [pasoDeNaturaleza(linea.naturaleza), fecha, '1', '', linea.codigo, linea.novedadId ?? linea.conceptoId];
}

function comparar(a: Llaves, b: Llaves): number {
  const [paso, ...resto] = a;
  const [otroPaso, ...otros] = b;
  return paso - otroPaso || resto.map((llave, i) => llave.localeCompare(otros[i]!)).find((orden) => orden !== 0) || 0;
}

/**
 * El único comparador de las líneas de descuento (planilla ordinaria y finiquito): paso de la prelación, fecha, registro,
 * código e id. El orden del recibo (`ordenEnRecibo`) es solo de presentación y no decide a quién se le paga.
 */
export const porPrelacion =
  (datos: DatosDelOrden) =>
  (a: LineaCalculada, b: LineaCalculada): number =>
    comparar(llavesDe(a, datos), llavesDe(b, datos));
