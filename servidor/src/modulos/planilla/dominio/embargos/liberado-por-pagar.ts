/**
 * Lo que de cada liberación autorizada se puede entregar hoy (`docs/modulos/diseno-planilla.md` §43.16, paso 6b). Entre
 * autorizar y pagar pudo llegar una orden que su resolución no nombra, así que se vuelve a medir como al pedirla.
 */
import { loLiberable, type PedidoDeLiberable } from './lo-liberable.js';
import type {
  LiberacionDeLaLinea,
  LineaRetenida,
  PorPagarDeUnaLiberacion,
  RetencionesDeUnaPersona,
} from './retencion.js';

export interface LiberadoDeLaLinea {
  porPagar: PorPagarDeUnaLiberacion[];
  /**
   * Lo que hoy sueltan las resoluciones de las liberaciones sin pagos a las que una orden sin nombrar les frena una
   * parte; nulo si no hay ninguna. Esas no se pagan en parte: se quitan y se pide otra.
   */
  seLiberaHoy: number | null;
}

/** La línea como antes de autorizar lo que todavía no se ha pagado. */
const sinLoPendiente = (linea: LineaRetenida): LineaRetenida => ({
  ...linea,
  liberable: 0,
  liberaciones: linea.liberaciones.map(({ monto, nombradas, porPagar }) => ({
    nombradas,
    monto: monto - (porPagar?.monto ?? 0),
  })),
});

const conLaLinea = (persona: RetencionesDeUnaPersona, linea: LineaRetenida): RetencionesDeUnaPersona => ({
  ...persona,
  lineas: persona.lineas.map((otra) => (otra.lineaId === linea.lineaId ? linea : otra)),
});

/**
 * Lo que sale de una liberación, medido con cada estado dado: manda el menor. Con `sinFreno` se compara qué saldría si
 * la resolución nombrara a todas las órdenes.
 */
function medirUna(
  estados: readonly RetencionesDeUnaPersona[],
  { pedido, autorizado }: { pedido: PedidoDeLiberable; autorizado: number },
): { sale: number; sinFreno: number } {
  const menor = (nombradasDe: (estado: RetencionesDeUnaPersona) => readonly string[]) =>
    Math.min(
      autorizado,
      ...estados.map((estado) => loLiberable(estado, { ...pedido, nombradas: nombradasDe(estado) })!.maximo),
    );
  const todas = (estado: RetencionesDeUnaPersona) =>
    [...estado.paraMedir.values()].flat().map(({ descuento }) => descuento.id);
  return {
    sale: menor(() => pedido.nombradas),
    sinFreno: menor((estado) => [...pedido.nombradas, ...todas(estado)]),
  };
}

interface Medicion {
  /** Las retenciones como están hoy. */
  deHoy: RetencionesDeUnaPersona;
  /** Como quedarían con las líneas más recientes ya pagadas. */
  conLoRecientePagado: RetencionesDeUnaPersona;
  linea: LineaRetenida;
  siempre: boolean;
}

/** Las liberaciones de una línea, una tras otra en el orden en que se autorizaron. */
function deLaLinea({ deHoy, conLoRecientePagado, linea, siempre }: Medicion): LiberadoDeLaLinea {
  let medida = sinLoPendiente(linea);
  const resultado: LiberadoDeLaLinea = { porPagar: [], seLiberaHoy: null };
  const sumar = ({ monto, nombradas, porPagar }: LiberacionDeLaLinea & { porPagar: PorPagarDeUnaLiberacion }) => {
    const estados = [conLaLinea(deHoy, medida), conLaLinea(conLoRecientePagado, medida)];
    const pedido = { lineaId: linea.lineaId, nombradas, siempre };
    const { sale, sinFreno } = medirUna(estados, { pedido, autorizado: porPagar.monto });
    const liberaciones = [...medida.liberaciones, { nombradas, monto: sale }];
    medida = { ...medida, liberable: medida.liberable + sale, liberaciones };
    if (sale <= 0) return;
    // Con algo ya pagado no se puede quitar: lo que quede de ella se sigue pagando.
    if (sale < sinFreno && porPagar.monto === monto) resultado.seLiberaHoy = (resultado.seLiberaHoy ?? 0) + sale;
    else resultado.porPagar.push({ ...porPagar, monto: sale });
  };
  for (const liberacion of linea.liberaciones) {
    if (liberacion.porPagar) sumar({ ...liberacion, porPagar: liberacion.porPagar });
  }
  return resultado;
}

const comoPagada = (linea: LineaRetenida, porPagar: readonly PorPagarDeUnaLiberacion[]): LineaRetenida => ({
  ...sinLoPendiente(linea),
  pagadoLiberado: linea.pagadoLiberado + porPagar.reduce((suma, { monto }) => suma + monto, 0),
});

/**
 * De cada línea, desde el período más reciente. Cada una se mide como está hoy y como si las anteriores ya se hubieran
 * pagado, y sale lo menor: así los atrasos con cifra que pasan de una a otra no salen aunque las dos vayan en el mismo
 * pago, ni se entrega de la anterior lo que hoy frena una orden que la resolución no nombra.
 */
export function liberadoPorPagar(
  persona: RetencionesDeUnaPersona,
  { siempre }: { siempre: boolean },
): Map<string, LiberadoDeLaLinea> {
  const conAutorizado = persona.lineas
    .filter((linea) => linea.liberaciones.some(({ porPagar }) => porPagar !== undefined))
    .sort((a, b) => b.periodoHasta.localeCompare(a.periodoHasta) || a.lineaId.localeCompare(b.lineaId));
  const resultado = new Map<string, LiberadoDeLaLinea>();
  let conLoRecientePagado = persona;
  for (const { lineaId } of conAutorizado) {
    const linea = persona.lineas.find((otra) => otra.lineaId === lineaId)!;
    const liberado = deLaLinea({ deHoy: persona, conLoRecientePagado, linea, siempre });
    resultado.set(lineaId, liberado);
    conLoRecientePagado = conLaLinea(conLoRecientePagado, comoPagada(linea, liberado.porPagar));
  }
  return resultado;
}
