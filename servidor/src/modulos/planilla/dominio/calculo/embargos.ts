import { baseDelEmbargo, pisoDelPeriodo, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { porcentajeDe } from './dinero.js';
import { embargosQueCorren, lineaDelDescuento, pedidoDe } from './descuentos-programados.js';
import type { DescuentoDeCalculo } from './entrada.js';
import type { LineaCalculada } from './salida.js';

/** La fecha seis meses antes (el día se acota al fin del mes). */
export function haceSeisMeses(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  const fin = new Date(Date.UTC(anio, mes - 7 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes - 7, Math.min(dia, fin))).toISOString().slice(0, 10);
}

/** La fecha de la orden judicial: con ella se ordenan los embargos y se mide la antigüedad de los alimentos. */
const fechaDeLaOrden = (descuento: DescuentoDeCalculo): string =>
  descuento.fechaDeNotificacion ?? descuento.fechaDeInicio;

/**
 * Los alimentos privilegiados son los presentes y los que se deban desde seis meses antes del embargo (CT art. 97): la
 * referencia es la notificación de la orden, no el período de la planilla. Los más viejos se tratan como un embargo común.
 */
const esAlimentosVigentes = (descuento: DescuentoDeCalculo): boolean =>
  descuento.clase === 'embargo_alimentos' &&
  (descuento.alimentosAtrasadosDesde === null ||
    descuento.alimentosAtrasadosDesde >= haceSeisMeses(fechaDeLaOrden(descuento)));

/** Los embargos van en el orden de su notificación judicial (§3.10). */
const porNotificacion = (a: DescuentoDeCalculo, b: DescuentoDeCalculo): number =>
  fechaDeLaOrden(a).localeCompare(fechaDeLaOrden(b));

/** Lo que se va reteniendo: lo que queda del devengado, las líneas de los embargos y lo retenido por clase. */
export interface Retenido {
  disponible: number;
  lineas: LineaCalculada[];
  alimentos: number;
  comunes: number;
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

/** Los alimentos comparten un solo límite, el 50 % de la base (CT art. 97): cada orden toma lo que dejaron las anteriores. */
function retenerAlimentos(
  contexto: ContextoDeCalculo,
  retenido: Retenido,
  datos: { alimentos: readonly DescuentoDeCalculo[]; margen: MargenDelRecibo },
): void {
  const { embargoAlimentosMaxPct } = contexto.entrada.parametros;
  for (const descuento of datos.alimentos) {
    const base = baseDelEmbargo(descuento, datos.margen);
    const pedido = pedidoDe(descuento, base);
    if (pedido === 0) continue;
    const limite = Math.max(0, porcentajeDe(base, embargoAlimentosMaxPct) - retenido.alimentos);
    retenido.alimentos += retener(contexto, retenido, { descuento, pedido, limite });
  }
}

/**
 * Lo que puede retener en total un embargo común sobre su propia base (§23.3): su límite o, con alimentos, el adicional
 * con el tope total menos lo que ya llevan los alimentos; con la combinación `excluyentes`, nada. Con la lectura literal,
 * quien gana el mínimo o menos es inembargable salvo por alimentos (CT art. 96 a).
 */
function capacidadDelComun(
  contexto: ContextoDeCalculo,
  datos: { base: number; hayAlimentos: boolean; alimentos: number; margen: MargenDelRecibo },
): number {
  const { parametros, configuracion } = contexto.entrada;
  const { base, hayAlimentos, alimentos, margen } = datos;
  if (configuracion.embargos.base === 'literal' && margen.noSuperaElMinimo) return 0;
  if (!hayAlimentos) return porcentajeDe(base, parametros.embargoComunMaxPct);
  if (configuracion.embargos.combinacion === 'excluyentes') return 0;
  const adicional = porcentajeDe(base, parametros.embargoAdicionalConAlimentosPct);
  return Math.max(0, Math.min(adicional, porcentajeDe(base, parametros.embargoTotalMaxConAlimentosPct) - alimentos));
}

/** Los comunes retienen sobre su propia base, en orden y sin pasar entre todos de la capacidad de cada uno. */
function retenerComunes(
  contexto: ContextoDeCalculo,
  retenido: Retenido,
  datos: { comunes: readonly DescuentoDeCalculo[]; margen: MargenDelRecibo; hayAlimentos: boolean },
): void {
  const { comunes, margen, hayAlimentos } = datos;
  const piso = contexto.entrada.configuracion.embargos.base === 'total_con_piso' ? pisoDelPeriodo(contexto) : 0;
  for (const descuento of comunes) {
    const base = baseDelEmbargo(descuento, margen);
    const pedido = pedidoDe(descuento, base);
    if (pedido === 0) continue;
    const capacidad = capacidadDelComun(contexto, { base, hayAlimentos, alimentos: retenido.alimentos, margen });
    const limite = Math.min(Math.max(0, capacidad - retenido.comunes), Math.max(0, retenido.disponible - piso));
    retenido.comunes += retener(contexto, retenido, { descuento, pedido, limite });
  }
}

/**
 * Retiene los embargos programados del recibo (CT arts. 96 y 97, §23.3): primero los de alimentos, que entre todos no
 * pasan del 50 % de la base; luego los comunes en el orden de su notificación, cada uno con su propia base (el límite
 * común, o con alimentos el adicional y el tope total; con la combinación `excluyentes`, ninguno). Con la base `literal`,
 * quien gana el mínimo o menos no sufre embargo común; con `total_con_piso` los comunes no bajan al trabajador del mínimo
 * del período. Lo que no cabe queda pendiente en la línea.
 */
export function calcularEmbargos(contexto: ContextoDeCalculo, margen: MargenDelRecibo): LineaCalculada[] {
  const todos = embargosQueCorren(contexto).sort(porNotificacion);
  const alimentos = todos.filter(esAlimentosVigentes);
  const comunes = todos.filter((descuento) => !esAlimentosVigentes(descuento));
  const retenido: Retenido = { disponible: margen.disponible, lineas: [], alimentos: 0, comunes: 0 };
  retenerAlimentos(contexto, retenido, { alimentos, margen });
  retenerComunes(contexto, retenido, { comunes, margen, hayAlimentos: alimentos.length > 0 });
  return retenido.lineas;
}
