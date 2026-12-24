import { baseDelEmbargo, pisoDelPeriodo, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { avisosDeLoFijado } from './avisos-de-lo-fijado.js';
import { embargosQueCorren, lineaDelDescuento } from './descuentos-programados.js';
import { pedidoDel, pendienteDel } from './pedido-en-la-liquidacion.js';
import { retenidoPorLoFijado, type EmbargoFijado } from './embargos-fijados.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { restoDeAlimentos, restoDelComun } from './limites-de-embargo.js';
import { esAlimentosVigentes, porOrdenDeEmbargo } from './orden-de-embargos.js';
import type { FuentesDelFiniquito } from './finiquito/fuentes-del-finiquito.js';
import { acumular, conRetencion, type Acumulado, type RetencionPrevia } from './retenido-acumulado.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

/** Lo que se va reteniendo: lo que queda del devengado, las líneas de los embargos y lo retenido por clase. */
export interface Retenido {
  disponible: number;
  lineas: LineaCalculada[];
  /** Lo que ya retuvo cada orden, con sus fuentes: con ello se mide el tope de la siguiente. */
  previas: RetencionPrevia[];
  /** Las mismas retenciones, ya sumadas por clase. */
  acumulado: Acumulado;
  /** En el finiquito: lo que queda por fuente; cada embargo toma de las que su orden alcanza. */
  fuentes: FuentesDelFiniquito | null;
}

/** Lo que la orden alcanza todavía: sus fuentes en el finiquito y, en el recibo ordinario, todo lo que queda. */
const alcanceDe = (retenido: Retenido, descuento: DescuentoDeCalculo): number =>
  retenido.fuentes?.alcanzable(descuento) ?? retenido.disponible;

/** Retiene lo que el embargo pide sin pasar del límite ni de lo que queda; lo demás queda pendiente en la línea. */
function retener(
  contexto: ContextoDeEmbargos,
  retenido: Retenido,
  datos: { descuento: DescuentoDeCalculo; pedido: number; limite: number },
): void {
  const { descuento, pedido, limite } = datos;
  const monto = Math.max(0, Math.min(pedido, limite, retenido.disponible, alcanceDe(retenido, descuento)));
  retenido.disponible -= monto;
  const linea = lineaDelDescuento(contexto, descuento, {
    monto,
    pendiente: pendienteDel(contexto, descuento, { pedido, monto }),
  });
  const reparto = retenido.fuentes?.retener(descuento, monto) ?? null;
  retenido.lineas.push(reparto === null ? linea : { ...linea, repartoPorFuente: reparto });
  const previa = { descuento, monto, reparto };
  retenido.previas.push(previa);
  retenido.acumulado = conRetencion(retenido.acumulado, previa);
}

/** Los alimentos comparten un solo límite, el 50 % de la base (CT art. 97): cada orden toma lo que dejaron las anteriores. */
function retenerAlimentos(
  contexto: ContextoDeEmbargos,
  retenido: Retenido,
  datos: { alimentos: readonly DescuentoDeCalculo[]; margen: MargenDelRecibo },
): void {
  const { margen } = datos;
  for (const descuento of datos.alimentos) {
    const pedido = pedidoDel(contexto, descuento, baseDelEmbargo(descuento, margen));
    if (pedido === 0) continue;
    const resto = restoDeAlimentos(contexto, { orden: descuento, acumulado: retenido.acumulado, margen });
    retener(contexto, retenido, { descuento, pedido, limite: Math.max(0, resto) });
  }
}

/** Los comunes retienen sobre su propia base, en orden y sin pasar entre todos de los topes de la ley. */
function retenerComunes(
  contexto: ContextoDeEmbargos,
  retenido: Retenido,
  datos: { comunes: readonly DescuentoDeCalculo[]; margen: MargenDelRecibo; hayAlimentos: boolean },
): void {
  const { comunes, margen, hayAlimentos } = datos;
  const piso = contexto.entrada.configuracion.embargos.base === 'total_con_piso' ? pisoDelPeriodo(contexto) : 0;
  for (const descuento of comunes) {
    const pedido = pedidoDel(contexto, descuento, baseDelEmbargo(descuento, margen));
    if (pedido === 0) continue;
    const medicion = { orden: descuento, acumulado: retenido.acumulado, margen, hayAlimentos };
    const limite = Math.max(0, Math.min(restoDelComun(contexto, medicion), alcanceDe(retenido, descuento) - piso));
    retener(contexto, retenido, { descuento, pedido, limite });
  }
}

/** Lo que dejó el cálculo de los embargos: las líneas calculadas, lo fijado a mano que cuenta en los topes y los avisos. */
export interface ResultadoDeEmbargos {
  lineas: LineaCalculada[];
  /** Lo que retienen en total las líneas fijadas a mano (cuentan en los topes y en la capacidad de los pasos 4 a 6). */
  fijado: number;
  avisos: AvisoDeRecibo[];
  /** En el finiquito: lo que quedó por fuente y lo que tomó cada embargo, fijado a mano o calculado. */
  fuentes?: FuentesDelFiniquito | null;
}

/**
 * Retiene los embargos programados del recibo (CT arts. 96 y 97, §23.3): primero cuenta lo fijado a mano (que se respeta
 * sin recortarlo); luego los de alimentos, que entre todos no pasan del 50 % de la base; luego los comunes, todos en el
 * orden de `porOrdenDeEmbargo`, cada uno con su propia base (el límite común, o con alimentos el adicional y el tope total; con la
 * combinación `excluyentes`, ninguno). Con la base `literal`, quien gana el mínimo o menos no sufre embargo común; con
 * `total_con_piso` los comunes no bajan al trabajador del mínimo del período. Lo que no cabe queda pendiente en la línea.
 */
export function calcularEmbargos(
  contexto: ContextoDeEmbargos,
  datos: { margen: MargenDelRecibo; fijados?: readonly EmbargoFijado[] },
): ResultadoDeEmbargos {
  const { margen, fijados = [] } = datos;
  const todos = embargosQueCorren(contexto).sort(porOrdenDeEmbargo);
  const alimentos = todos.filter(esAlimentosVigentes);
  const comunes = todos.filter((descuento) => !esAlimentosVigentes(descuento));
  const { retenido, hayAlimentos } = retenerEnOrden(contexto, { alimentos, comunes, margen, fijados });
  const resumen = { margen, fijados, calculados: todos, lineas: retenido.lineas };
  return {
    lineas: retenido.lineas,
    fijado: fijados.reduce((total, { monto }) => total + monto, 0),
    avisos: avisosDeLoFijado(contexto, { ...resumen, previas: retenido.previas, hayAlimentos }),
    fuentes: retenido.fuentes,
  };
}

/**
 * Retiene en el orden en que llegan las listas, después de lo fijado a mano: primero los alimentos y luego los comunes.
 * Sirve al cálculo y a la medición de lo que está en disputa (§43.5), que arma su propio orden.
 */
export function retenerEnOrden(
  contexto: ContextoDeEmbargos,
  datos: {
    alimentos: readonly DescuentoDeCalculo[];
    comunes: readonly DescuentoDeCalculo[];
    margen: MargenDelRecibo;
    fijados?: readonly EmbargoFijado[];
    /** Corre en el recibo una orden de alimentos que no viene en la lista porque no pide nada. */
    alimentosEnElRecibo?: boolean;
  },
): { retenido: Retenido; hayAlimentos: boolean } {
  const { alimentos, comunes, margen, fijados = [] } = datos;
  const retenido = retenidoInicial(margen, { fijados, fuentes: contexto.fuentes?.copia() ?? null });
  const hayAlimentos =
    datos.alimentosEnElRecibo === true ||
    alimentos.length > 0 ||
    fijados.some(({ descuento }) => esAlimentosVigentes(descuento));
  retenerAlimentos(contexto, retenido, { alimentos, margen });
  retenerComunes(contexto, retenido, { comunes, margen, hayAlimentos });
  return { retenido, hayAlimentos };
}

/** Parte de lo ya retenido por las líneas fijadas a mano: cuentan en los topes y en lo que queda del devengado. */
function retenidoInicial(
  margen: MargenDelRecibo,
  datos: { fijados: readonly EmbargoFijado[]; fuentes: FuentesDelFiniquito | null },
): Retenido {
  const { fijados, fuentes } = datos;
  const { alimentos, comunes } = retenidoPorLoFijado(fijados);
  const previas = fijados.map(({ descuento, monto }) => ({
    descuento,
    monto,
    reparto: fuentes?.retener(descuento, monto) ?? null,
  }));
  const disponible = Math.max(0, margen.disponible - alimentos - comunes);
  return { disponible, lineas: [], fuentes, previas, acumulado: acumular(previas) };
}
