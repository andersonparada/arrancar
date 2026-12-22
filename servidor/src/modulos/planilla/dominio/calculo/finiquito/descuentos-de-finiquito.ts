import { disponibleDe, esDelParDeCondonacion } from '../bases.js';
import type { ContextoDeCuotas } from '../cuotas.js';
import { lineaDe, sumaDeLineas } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';

/** El concepto de sistema de la cuota laboral que asume el patrono, del contexto de las cuotas. */
type ConceptoDeSistema = ContextoDeCuotas['conceptoDeSistema'];

/** Lo que no responde por ningún descuento de la empresa (§23.7.2). */
const SIN_DESCUENTOS = new Set(['aguinaldo', 'bono_14']);
/** De esto tampoco se toma la cuota laboral del IGSS (decisión 1 de la revisión de PL-8d). */
const SIN_CUOTA_LABORAL = new Set([...SIN_DESCUENTOS, 'indemnizacion']);

/** El dinero del que se puede cobrar: sin especie, sin el par de la condonación, sin el reintegro y sin lo excluido. */
const dineroSin = (lineas: readonly LineaCalculada[], excluidas: ReadonlySet<string>): number =>
  disponibleDe(lineas.filter((linea) => !excluidas.has(linea.naturaleza)));

const esDescuentoDeNovedad = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' && linea.origen === 'novedad' && !esDelParDeCondonacion(linea);

/** La parte que descuenta de la condonación: va siempre entera (E3). */
const esLaParteDelPar = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' && linea.origen === 'novedad' && esDelParDeCondonacion(linea);

const enteraSiEsDelPar = (linea: LineaCalculada): LineaCalculada =>
  esLaParteDelPar(linea)
    ? { ...linea, monto: linea.monto + linea.pendienteNoDescontado, pendienteNoDescontado: 0 }
    : linea;

/**
 * La cuota laboral se toma solo del dinero que no es aguinaldo, Bono 14, indemnización, par ni reintegro; lo que no cabe lo
 * asume el patrono (E4: en un finiquito no hay otra planilla donde cobrarlo). Una cuota ajustada a mano queda como se escribió.
 */
function asumirLoQueNoCabe(lineas: LineaCalculada[], concepto: ConceptoDeSistema): LineaCalculada[] {
  const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral' && linea.origen !== 'ajuste_manual');
  if (cuota === undefined) return lineas;
  const pedido = cuota.monto + cuota.pendienteNoDescontado;
  const monto = Math.min(pedido, dineroSin(lineas, SIN_CUOTA_LABORAL));
  if (monto === pedido) return lineas;
  const asumida = lineaDe(concepto('igss_laboral_asumida'), {
    monto: pedido - monto,
    origen: 'sistema',
    base: cuota.base,
    valor: cuota.valor,
  });
  const recortada = { ...cuota, monto, pendienteNoDescontado: 0 };
  return [...lineas.map((linea) => (linea === cuota ? recortada : linea)), asumida];
}

/**
 * Limita los descuentos que la empresa agrega en el finiquito (novedades de monto de un concepto de descuento): el neto
 * nunca queda negativo y el aguinaldo y el Bono 14 no responden por ellos (§23.7.2, CT arts. 96, 99 y 100). Lo que no cabe
 * queda como `pendienteNoDescontado` en la línea y no se cobra. Primero van las cuotas de ley: la laboral del IGSS que no
 * cabe pasa a `igss_laboral_asumida`. El par de la condonación y el reintegro quedan fuera: ni se recortan ni dan dinero
 * disponible para otros descuentos (E3, E4 y A5 de §37.15).
 */
export function limitarDescuentosDelFiniquito(
  lineas: readonly LineaCalculada[],
  concepto: ConceptoDeSistema,
): LineaCalculada[] {
  const conCuota = asumirLoQueNoCabe(lineas.map(enteraSiEsDelPar), concepto);
  const fijos = sumaDeLineas(
    conCuota,
    (linea) => linea.tipo === 'descuento' && !esDescuentoDeNovedad(linea) && !esDelParDeCondonacion(linea),
  );
  let disponible = Math.max(dineroSin(conCuota, SIN_DESCUENTOS) - fijos, 0);
  return conCuota.map((linea) => {
    if (!esDescuentoDeNovedad(linea)) return linea;
    const pedido = linea.monto + linea.pendienteNoDescontado;
    const monto = Math.min(pedido, disponible);
    disponible -= monto;
    return { ...linea, monto, pendienteNoDescontado: pedido - monto };
  });
}
