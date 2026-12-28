/**
 * Lo que en cada período habría tomado la orden como pensión de alimentos y no se retuvo (§43.19): solo se informa al
 * juzgado, nunca se le descuenta al trabajador. Entre todos los períodos no pasa de lo que la orden ordena: ni del tope
 * del mes ni del monto total.
 */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import { rehacerLineas, type LineaRehecha } from './recibos-rehechos.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

/** Lo que decide cuánto toman unos alimentos. */
export interface AlimentosSupuestos {
  alimentosAtrasadosDesde: string | null;
  alcanzaIndemnizacion: boolean;
}

export interface Faltante {
  lineas: {
    lineaId: string;
    periodoDesde: string;
    periodoHasta: string;
    retenido: string;
    leTocaba: string;
    falto: string;
  }[];
  total: string;
}

/** Las órdenes de cada recibo, con la que se revisa vista como alimentos. */
function comoAlimentos(persona: RetencionesDeUnaPersona, descuentoId: string, supuestos: AlimentosSupuestos) {
  const vista = (orden: OrdenParaMedir): OrdenParaMedir =>
    orden.descuento.id !== descuentoId
      ? orden
      : { ...orden, descuento: { ...orden.descuento, ...supuestos, clase: 'embargo_alimentos' } };
  const paraMedir = new Map([...persona.paraMedir].map(([reciboId, ordenes]) => [reciboId, ordenes.map(vista)]));
  return { ...persona, paraMedir };
}

/** Lo retenido en la línea menos lo que de ella se devolvió. */
const neto = ({ monto, devuelto }: LineaRetenida): number => monto - devuelto;

const leTocabaEn = ({ linea, rehecho }: LineaRehecha): number => rehecho[linea.descuentoId] ?? 0;

const mesDe = ({ periodoHasta }: LineaRetenida): string => periodoHasta.slice(0, 7);

/** El tope del mes que rige en el recibo de la línea; nulo si la orden no pide por mes allí. */
function topeDelMes(persona: RetencionesDeUnaPersona, { reciboId, descuentoId }: LineaRetenida): number | null {
  const orden = persona.paraMedir.get(reciboId)?.find(({ descuento }) => descuento.id === descuentoId)?.descuento;
  if (!orden) return null;
  const porMes = persona.recibos.get(reciboId)?.enLaLiquidacion
    ? orden.enLaLiquidacion === 'lo_que_falta_del_mes'
    : orden.forma === 'monto_mensual';
  return porMes ? (orden.cuota ?? 0) : null;
}

/** Lo que del mes falta para el tope con todo lo que se retuvo en él, antes y después del período. */
function libreEnElMes(persona: RetencionesDeUnaPersona, linea: LineaRetenida): number {
  const tope = topeDelMes(persona, linea);
  if (tope === null) return Infinity;
  const retenido = persona.lineas
    .filter((otra) => otra.descuentoId === linea.descuentoId && mesDe(otra) === mesDe(linea))
    .reduce((suma, otra) => suma + neto(otra), 0);
  return tope - retenido;
}

/** Lo que del monto total no se ha retenido; sin total ordenado, no hay límite. */
function libreDelTotal(persona: RetencionesDeUnaPersona, descuentoId: string): number {
  const sobre = persona.ordenes.get(descuentoId)?.sobreElTotal ?? null;
  return sobre === null ? Infinity : Math.max(0, -sobre);
}

/** Lo que faltó en cada línea, en orden de período y sin pasar de lo que queda del mes y del total. */
function repartirLoQueFalto(persona: RetencionesDeUnaPersona, rehechas: readonly LineaRehecha[]) {
  let delTotal = libreDelTotal(persona, rehechas[0]?.linea.descuentoId ?? '');
  const porMes = new Map<string, number>();
  return rehechas.map((rehecha) => {
    const { linea } = rehecha;
    const delMes = porMes.get(mesDe(linea)) ?? libreEnElMes(persona, linea);
    const falto = Math.max(0, Math.min(leTocabaEn(rehecha) - neto(linea), delMes, delTotal));
    porMes.set(mesDe(linea), delMes - falto);
    delTotal -= falto;
    return { linea, leTocaba: leTocabaEn(rehecha), falto };
  });
}

export function faltanteComoAlimentos(
  persona: RetencionesDeUnaPersona,
  descuentoId: string,
  supuestos: AlimentosSupuestos,
): Faltante {
  const vista = comoAlimentos(persona, descuentoId, supuestos);
  const rehechas = rehacerLineas(vista, descuentoId, { tomado: leTocabaEn });
  const conFalta = repartirLoQueFalto(vista, rehechas).filter(({ falto }) => falto > 0);
  const lineas = conFalta.map(({ linea, leTocaba, falto }) => ({
    lineaId: linea.lineaId,
    periodoDesde: linea.periodoDesde,
    periodoHasta: linea.periodoHasta,
    retenido: deCentavos(neto(linea)),
    leTocaba: deCentavos(leTocaba),
    falto: deCentavos(falto),
  }));
  return { lineas, total: deCentavos(conFalta.reduce((suma, { falto }) => suma + falto, 0)) };
}
