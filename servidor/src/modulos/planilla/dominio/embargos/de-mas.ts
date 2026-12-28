/**
 * Lo retenido de más de una orden y por qué, línea por línea (`diseno-planilla.md` §43.18). Solo se devuelve lo que hoy
 * no le corresponde a nadie; si no se puede medir, o a otra orden le faltó, queda frenado con su motivo.
 */
import { medirRetenciones } from './disputa-de-la-retencion.js';
import { rehacerLineas, type LineaRehecha } from './recibos-rehechos.js';
import { comprometido, excesoDelTotal } from './exceso-del-total.js';
import type { CausaDeDevolucion } from './datos-de-autorizacion.js';
import type { OrdenDeLaRetencion, RetencionesDeUnaPersona } from './retencion.js';

export type ImpedimentoDeDevolver =
  | 'sin_levantamiento'
  | 'alimentos_posteriores'
  | 'por_autorizar'
  | 'no_pagar'
  | 'finiquito_sin_pagar'
  | 'sin_medicion'
  | 'otra_orden';

export interface LineaDeMas {
  lineaId: string;
  periodoDesde: string;
  periodoHasta: string;
  fechaDeDevengo: string;
  /** Lo retenido en la línea. */
  retenido: number;
  correcto: number | null;
  /** Lo que sigue retenido y hoy no le toca a la orden. Con un impedimento, queda frenado. */
  deMas: number;
  /** Lo que se puede pedir devolver hoy. */
  devolvible: number;
  causa: CausaDeDevolucion;
  impedimento: ImpedimentoDeDevolver | null;
  /** Lo ya entregado al acreedor de más: no se devuelve, solo se informa. */
  entregadoDeMas: number;
  rehecho: Record<string, number>;
}

export interface PedidoDeLoDeMas {
  descuentoId: string;
  siempre: boolean;
  /** Las líneas de la solicitud que se revisa, para no contarlas dos veces. */
  propias?: ReadonlyMap<string, number> | undefined;
}

/** Sin las líneas de la solicitud que se revisa. */
function sinLasPropias(persona: RetencionesDeUnaPersona, { descuentoId, propias }: PedidoDeLoDeMas) {
  if (!propias) return persona;
  const suma = [...propias.values()].reduce((total, monto) => total + monto, 0);
  const lineas = persona.lineas.map((linea) => ({
    ...linea,
    devuelto: linea.devuelto - (propias.get(linea.lineaId) ?? 0),
  }));
  const orden = persona.ordenes.get(descuentoId);
  if (!orden || orden.sobreElTotal === null) return { ...persona, lineas };
  const ordenes = new Map(persona.ordenes).set(descuentoId, { ...orden, sobreElTotal: orden.sobreElTotal + suma });
  return { ...persona, lineas, ordenes };
}

/** Lo correcto de la línea una vez quitado lo que además pasa del total ordenado. */
function queCorresponde({ linea, correcto }: LineaRehecha, exceso: number): number | null {
  if (correcto === null || exceso === 0) return correcto;
  return Math.min(correcto, linea.monto - linea.devuelto - linea.reasignado) - exceso;
}

/**
 * A las otras pudo faltarles lo que la orden tomó sobre su total (§43.18, respuesta 2): en esas líneas se rehace el recibo
 * con la orden limitada a lo que de verdad le correspondía.
 */
function conLaFaltaBajoElTotal(
  persona: RetencionesDeUnaPersona,
  descuentoId: string,
  { rehechas, exceso }: { rehechas: LineaRehecha[]; exceso: ReadonlyMap<string, number> },
): LineaRehecha[] {
  const topes = new Map<string, number>();
  for (const rehecha of rehechas) {
    const quitado = exceso.get(rehecha.linea.lineaId) ?? 0;
    const correcto = queCorresponde(rehecha, quitado);
    if (quitado > 0 && correcto !== null) topes.set(rehecha.linea.lineaId, Math.max(0, correcto));
  }
  if (topes.size === 0) return rehechas;
  const limitadas = rehacerLineas(persona, descuentoId, { topes });
  return rehechas.map((rehecha, i) =>
    topes.has(rehecha.linea.lineaId) ? { ...rehecha, faltaDeOtras: limitadas[i]!.faltaDeOtras } : rehecha,
  );
}

function cifras({ linea }: LineaRehecha, correcto: number | null) {
  const aQuienCobra = comprometido(linea);
  const queda = Math.max(0, linea.monto - aQuienCobra - linea.reasignado - linea.devuelto);
  const debido = correcto ?? 0;
  return {
    correcto,
    deMas: Math.max(0, queda - Math.max(0, debido - aQuienCobra)),
    entregadoDeMas: correcto === null ? 0 : Math.max(0, aQuienCobra - linea.liberable - debido),
  };
}

function causaDe(rehecha: LineaRehecha, orden: OrdenDeLaRetencion, exceso: number): CausaDeDevolucion {
  const { linea, pedido } = rehecha;
  if (orden.errorConfirmado) return 'error_de_registro';
  if (linea.trasElCese) return 'tras_el_cese';
  if (exceso > 0 || pedido < linea.monto) return 'sobre_lo_ordenado';
  return (linea.repartoPorFuente?.indemnizacion ?? 0) > 0 ? 'fuente_no_embargable' : 'sobre_el_limite';
}

interface Freno {
  persona: RetencionesDeUnaPersona;
  orden: OrdenDeLaRetencion;
  rehecha: LineaRehecha;
  porAlimentos: boolean;
}

/** Lo retenido tras el cese pide un levantamiento, y que nada posterior a él mande entregarlo. */
function faltaElLevantamiento(orden: OrdenDeLaRetencion, { linea }: LineaRehecha): boolean {
  if (!linea.trasElCese || orden.errorConfirmado) return false;
  return !orden.levantada || orden.entregaPosterior;
}

/** Lo que falta que alguien haga sobre la orden o sobre la persona. */
function loPendiente({ persona, orden, rehecha, porAlimentos }: Freno): ImpedimentoDeDevolver | null {
  if (faltaElLevantamiento(orden, rehecha)) return 'sin_levantamiento';
  if (porAlimentos) return 'alimentos_posteriores';
  if ([...persona.ordenes.values()].some(({ porAutorizar }) => porAutorizar)) return 'por_autorizar';
  return orden.detieneTodo || orden.detenido > 0 ? 'no_pagar' : null;
}

/** Lo que dice el recibo de la línea. */
function loDelRecibo({ persona, rehecha }: Freno): ImpedimentoDeDevolver | null {
  const { linea, correcto, faltaDeOtras } = rehecha;
  if (persona.recibos.get(linea.reciboId)?.enLaLiquidacion === true && !linea.cobrado) return 'finiquito_sin_pagar';
  if (correcto === null) return 'sin_medicion';
  return faltaDeOtras > 0 ? 'otra_orden' : null;
}

interface DeLaOrden {
  persona: RetencionesDeUnaPersona;
  orden: OrdenDeLaRetencion;
  medidas: ReturnType<typeof medirRetenciones>;
}

function lineaDeMas(
  { persona, orden, medidas }: DeLaOrden,
  { rehecha, exceso }: { rehecha: LineaRehecha; exceso: number },
): LineaDeMas {
  const { linea } = rehecha;
  const porAlimentos = medidas.get(linea.lineaId)?.frenadaPorAlimentos !== undefined;
  const freno = { persona, orden, rehecha, porAlimentos };
  const impedimento = loPendiente(freno) ?? loDelRecibo(freno);
  const suyas = cifras(rehecha, queCorresponde(rehecha, exceso));
  const { lineaId, periodoDesde, periodoHasta, fechaDeDevengo, monto: retenido } = linea;
  return {
    ...{ lineaId, periodoDesde, periodoHasta, fechaDeDevengo, retenido, impedimento },
    ...suyas,
    devolvible: impedimento === null ? suyas.deMas : 0,
    causa: causaDe(rehecha, orden, exceso),
    rehecho: rehecha.rehecho,
  };
}

/** Lo entregado de más que ya se descuenta de lo que falta entregar, desde el período más reciente. */
function sinLoCompensado(lineas: LineaDeMas[], compensado: number): LineaDeMas[] {
  let queda = compensado;
  return [...lineas].reverse().map((linea) => {
    const toma = Math.min(queda, linea.entregadoDeMas);
    queda -= toma;
    return { ...linea, entregadoDeMas: linea.entregadoDeMas - toma };
  });
}

/** Las líneas de la orden con algo retenido o entregado de más. */
export function medirLoDeMas(original: RetencionesDeUnaPersona, pedido: PedidoDeLoDeMas): LineaDeMas[] {
  const persona = sinLasPropias(original, pedido);
  const orden = persona.ordenes.get(pedido.descuentoId);
  if (!orden) return [];
  const medidas = medirRetenciones(persona, pedido);
  const rehechas = rehacerLineas(persona, pedido.descuentoId);
  const { exceso, compensado } = excesoDelTotal(rehechas, orden.sobreElTotal ?? 0);
  const lineas = conLaFaltaBajoElTotal(persona, pedido.descuentoId, { rehechas, exceso }).map((rehecha) =>
    lineaDeMas({ persona, orden, medidas }, { rehecha, exceso: exceso.get(rehecha.linea.lineaId) ?? 0 }),
  );
  return sinLoCompensado(lineas, compensado)
    .reverse()
    .filter(({ deMas, entregadoDeMas }) => deMas > 0 || entregadoDeMas > 0);
}
