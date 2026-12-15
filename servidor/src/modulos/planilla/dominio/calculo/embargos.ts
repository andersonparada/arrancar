import type { ContextoDeCalculo } from './contexto.js';
import { porcentajeDe } from './dinero.js';
import { embargosQueCorren, lineaDelDescuento, pedidoDe } from './descuentos-programados.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { devengadoDe } from './bases.js';
import { sumaDeLineas } from './lineas.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';
import { diasDelPeriodo } from '../periodos-de-planilla.js';

/** Lo que ya se descontó antes (cuota laboral del IGSS e ISR) y lo que queda del devengado. */
export interface MargenDelRecibo {
  lineas: readonly LineaCalculada[];
  /** Lo que queda del devengado después del IGSS y del ISR. */
  disponible: number;
  /** Lo retenido por el IGSS y el ISR: la base embargable no lo incluye. */
  retenido: number;
}

const POR_NATURALEZA = (lineas: readonly LineaCalculada[], ...naturalezas: string[]) =>
  sumaDeLineas(lineas, (linea) => linea.tipo === 'ingreso' && naturalezas.includes(linea.naturaleza));

/**
 * La base de un embargo (PE-3): lo salarial que el concepto marca como embargable, más la bonificación incentivo si la
 * orden la incluye, más aguinaldo y Bono 14 si la orden los alcanza y la indemnización solo con alimentos; menos el IGSS y
 * el ISR retenidos. Manda la orden: sin esas marcas, solo el salario.
 */
export function baseDelEmbargo(
  descuento: Pick<DescuentoDeCalculo, 'clase' | 'incluyeBonificacion' | 'alcanzaAguinaldoYBono14'>,
  margen: MargenDelRecibo,
): number {
  const { lineas } = margen;
  let base = sumaDeLineas(lineas, (linea) => linea.tipo === 'ingreso' && linea.afectaciones.afectaBaseEmbargable);
  if (descuento.incluyeBonificacion) base += POR_NATURALEZA(lineas, 'bonificacion_incentivo');
  if (descuento.alcanzaAguinaldoYBono14) base += POR_NATURALEZA(lineas, 'aguinaldo', 'bono_14');
  if (descuento.clase === 'embargo_alimentos') base += POR_NATURALEZA(lineas, 'indemnizacion');
  return Math.max(0, base - margen.retenido);
}

/** La base de lo que no es embargo pero se pide como porcentaje: solo lo salarial, sin lo que alcanza una orden. */
export const baseSalarialDe = (margen: MargenDelRecibo): number =>
  baseDelEmbargo({ clase: 'anticipo', incluyeBonificacion: false, alcanzaAguinaldoYBono14: false }, margen);

/** La fecha seis meses antes (el día se acota al fin del mes). */
export function haceSeisMeses(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  const fin = new Date(Date.UTC(anio, mes - 7 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes - 7, Math.min(dia, fin))).toISOString().slice(0, 10);
}

/** Alimentos atrasados de más de seis meses se tratan como un embargo común (dictamen laboral §1; CT art. 97). */
const esAlimentosVigentes = (descuento: DescuentoDeCalculo, hasta: string): boolean =>
  descuento.clase === 'embargo_alimentos' &&
  (descuento.alimentosAtrasadosDesde === null || descuento.alimentosAtrasadosDesde >= haceSeisMeses(hasta));

/** Los comunes van en el orden de su notificación judicial (§3.10). */
const porNotificacion = (a: DescuentoDeCalculo, b: DescuentoDeCalculo): number =>
  (a.fechaDeNotificacion ?? a.fechaDeInicio).localeCompare(b.fechaDeNotificacion ?? b.fechaDeInicio);

/** El mínimo del período (centavos): el salario mínimo diario por los días del período; 0 si no se conoce (no se adivina). */
export const pisoDelPeriodo = (contexto: ContextoDeCalculo): number =>
  (contexto.entrada.minimoDiario ?? 0) * diasDelPeriodo(contexto.entrada.periodo);

/** Cuánto pueden retener en total los embargos comunes (§23.3): su límite, o el adicional con alimentos, con el tope total. */
function capacidadDeComunes(
  contexto: ContextoDeCalculo,
  datos: { baseDeReferencia: number; hayAlimentos: boolean; alimentos: number },
): number {
  const { parametros, configuracion } = contexto.entrada;
  const { baseDeReferencia, hayAlimentos, alimentos } = datos;
  if (!hayAlimentos) return porcentajeDe(baseDeReferencia, parametros.embargoComunMaxPct);
  if (configuracion.embargos.combinacion === 'excluyentes') return 0;
  const adicional = porcentajeDe(baseDeReferencia, parametros.embargoAdicionalConAlimentosPct);
  const total = porcentajeDe(baseDeReferencia, parametros.embargoTotalMaxConAlimentosPct) - alimentos;
  return Math.max(0, Math.min(adicional, total));
}

/** Lo que se va reteniendo: lo que queda del devengado y las líneas de los embargos. */
interface Retenido {
  disponible: number;
  lineas: LineaCalculada[];
}

/** Retiene lo que el embargo pide sin pasar del límite ni de lo que queda; lo demás queda pendiente en la línea. */
function retener(
  contexto: ContextoDeCalculo,
  retenido: Retenido,
  datos: { descuento: DescuentoDeCalculo; pedido: number; limite: number },
): number {
  const { descuento, pedido, limite } = datos;
  const monto = Math.max(0, Math.min(pedido, limite, retenido.disponible));
  retenido.disponible -= monto;
  retenido.lineas.push(lineaDelDescuento(contexto, descuento, { monto, pendiente: pedido - monto }));
  return monto;
}

/** Los alimentos van primero y hasta su límite de la base (CT art. 97). Devuelve lo retenido por alimentos. */
function retenerAlimentos(
  contexto: ContextoDeCalculo,
  retenido: Retenido,
  datos: { alimentos: readonly DescuentoDeCalculo[]; margen: MargenDelRecibo },
): number {
  const { embargoAlimentosMaxPct } = contexto.entrada.parametros;
  let total = 0;
  for (const descuento of datos.alimentos) {
    const base = baseDelEmbargo(descuento, datos.margen);
    const pedido = pedidoDe(descuento, base);
    const limite = porcentajeDe(base, embargoAlimentosMaxPct);
    if (pedido > 0) total += retener(contexto, retenido, { descuento, pedido, limite });
  }
  return total;
}

/** Los comunes comparten una capacidad y la agotan en el orden de su notificación; con piso, no bajan al trabajador del mínimo. */
function retenerComunes(
  contexto: ContextoDeCalculo,
  retenido: Retenido,
  datos: { comunes: readonly DescuentoDeCalculo[]; margen: MargenDelRecibo; capacidad: number },
): void {
  const piso = contexto.entrada.configuracion.embargos.base === 'total_con_piso' ? pisoDelPeriodo(contexto) : 0;
  let capacidad = datos.capacidad;
  for (const descuento of datos.comunes) {
    const pedido = pedidoDe(descuento, baseDelEmbargo(descuento, datos.margen));
    if (pedido === 0) continue;
    const limite = Math.min(capacidad, Math.max(0, retenido.disponible - piso));
    capacidad -= retener(contexto, retenido, { descuento, pedido, limite });
  }
}

/**
 * Retiene los embargos programados del recibo (CT arts. 96 y 97, §23.3): primero los de alimentos, hasta su límite de la
 * base; luego los comunes en el orden de su notificación, con una capacidad común (el límite común, o con alimentos el
 * adicional y el tope total; con la combinación `excluyentes`, ninguno). Con la base `total_con_piso` los comunes no bajan
 * al trabajador del mínimo del período. Lo que no cabe queda pendiente en la línea.
 */
export function calcularEmbargos(contexto: ContextoDeCalculo, margen: MargenDelRecibo): LineaCalculada[] {
  const todos = embargosQueCorren(contexto);
  const { hasta } = contexto.entrada.periodo;
  const alimentos = todos.filter((descuento) => esAlimentosVigentes(descuento, hasta));
  const comunes = todos.filter((descuento) => !esAlimentosVigentes(descuento, hasta)).sort(porNotificacion);
  const retenido: Retenido = { disponible: margen.disponible, lineas: [] };
  const deAlimentos = retenerAlimentos(contexto, retenido, { alimentos, margen });
  const bases = todos.map((descuento) => baseDelEmbargo(descuento, margen));
  const baseDeReferencia = Math.max(0, ...bases);
  const hayAlimentos = alimentos.length > 0;
  const capacidad = capacidadDeComunes(contexto, { baseDeReferencia, hayAlimentos, alimentos: deAlimentos });
  retenerComunes(contexto, retenido, { comunes, margen, capacidad });
  return retenido.lineas;
}

const aviso = (codigo: string, detalle: string | null = null): AvisoDeRecibo => ({ codigo, detalle });

const esLineaDeEmbargo = (linea: LineaCalculada): boolean =>
  linea.descuentoProgramadoId !== null &&
  (linea.naturaleza === 'embargo_alimentos' || linea.naturaleza === 'embargo_judicial');

/**
 * Los avisos de los embargos del recibo, sin cifras, según lo que quedó en sus líneas: `embargo_sin_margen` (no se retuvo
 * nada: informe al juzgado), `embargo_excede_limite` (se retuvo menos de lo ordenado), `neto_bajo_minimo_por_embargo` y
 * `configuracion_de_embargos_no_permitida`.
 */
export function avisosDeEmbargos(contexto: ContextoDeCalculo, lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const embargos = lineas.filter(esLineaDeEmbargo);
  if (embargos.length === 0) return [];
  const avisos = embargos
    .filter((linea) => linea.pendienteNoDescontado > 0)
    .map((linea) =>
      aviso(linea.monto === 0 ? 'embargo_sin_margen' : 'embargo_excede_limite', linea.descuentoProgramadoId),
    );
  if (contexto.entrada.configuracion.embargos.fueraDeLoPermitido)
    avisos.push(aviso('configuracion_de_embargos_no_permitida'));
  const piso = pisoDelPeriodo(contexto);
  const neto = devengadoDe(lineas) - sumaDeLineas(lineas, (linea) => linea.tipo === 'descuento');
  if (piso > 0 && neto < piso && embargos.some((linea) => linea.monto > 0))
    avisos.push(aviso('neto_bajo_minimo_por_embargo'));
  return avisos;
}
