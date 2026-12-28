/** Cómo habría quedado cada recibo de una orden con lo que hoy se sabe, en orden de período (PL-EMB-2b). */
import { rehacerRecibo, type ReciboRehecho } from '../calculo/recibo-rehecho.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

export interface LineaRehecha {
  linea: LineaRetenida;
  /** Lo que le tocaba a la orden en ese recibo; nulo si no hay con qué medirlo. */
  correcto: number | null;
  /** Lo que otras órdenes dejaron de tomar en ese recibo y todavía les corresponde. */
  faltaDeOtras: number;
  /** Lo que la orden pide hoy, sin mirar el límite de la ley. */
  pedido: number;
  /** Lo que hoy tomaría cada orden. */
  rehecho: Record<string, number>;
}

const porPeriodo = (a: LineaRetenida, b: LineaRetenida): number =>
  a.periodoHasta.localeCompare(b.periodoHasta) || a.lineaId.localeCompare(b.lineaId);

/** Las puestas por error y las que ya habían cesado en ese período no compiten por el sueldo. */
function excluidasEn(persona: RetencionesDeUnaPersona, hasta: string): Set<string> {
  const fuera = [...persona.ordenes.values()].filter(
    ({ errorConfirmado, cese }) => errorConfirmado || (cese !== null && cese <= hasta),
  );
  return new Set(fuera.map(({ descuentoId }) => descuentoId));
}

/** Lo que cada orden ya había tomado en el mismo mes antes del recibo de la línea. */
function delMesAntes(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  corregidas: ReadonlyMap<string, number>,
): Map<string, number> {
  const antes = persona.lineas.filter(
    (otra) =>
      otra.periodoHasta.slice(0, 7) === linea.periodoHasta.slice(0, 7) && otra.periodoHasta < linea.periodoHasta,
  );
  const suma = new Map<string, number>();
  for (const otra of antes) {
    const monto = corregidas.get(otra.lineaId) ?? otra.monto;
    suma.set(otra.descuentoId, (suma.get(otra.descuentoId) ?? 0) + monto);
  }
  return suma;
}

/** Lo que una orden tomó en un recibo, contando lo que se le pasó desde otra. */
function tomadoEn(persona: RetencionesDeUnaPersona, reciboId: string, descuentoId: string): number {
  return persona.lineas
    .filter((linea) => linea.reciboId === reciboId)
    .reduce((suma, linea) => {
      const propio = linea.descuentoId === descuentoId ? linea.monto - linea.reasignado : 0;
      const pasado = linea.reasignadoHacia.filter((destino) => destino.descuentoId === descuentoId);
      return suma + propio + pasado.reduce((total, { monto }) => total + monto, 0);
    }, 0);
}

interface DatosDeLaFalta {
  linea: LineaRetenida;
  rehecho: ReciboRehecho;
  ordenes: readonly OrdenParaMedir[];
}

function faltaDeOtras(persona: RetencionesDeUnaPersona, { linea, rehecho, ordenes }: DatosDeLaFalta): number {
  let falta = 0;
  for (const [descuentoId, leToca] of rehecho.tomado) {
    if (descuentoId === linea.descuentoId) continue;
    const saldo = ordenes.find(({ descuento }) => descuento.id === descuentoId)?.descuento.saldo ?? null;
    const sinTomar = Math.max(0, leToca - tomadoEn(persona, linea.reciboId, descuentoId));
    // Una orden con el total corregido por debajo de lo retenido tiene saldo negativo: no le falta nada ni le resta a otra.
    falta += saldo === null ? sinTomar : Math.min(sinTomar, Math.max(0, saldo));
  }
  return falta;
}

/** Sin foto del recibo solo se sabe lo que no toca a nadie más: de una orden por error o cesada no era nada. */
function sinFoto(linea: LineaRetenida, excluidas: ReadonlySet<string>): LineaRehecha {
  const nada = excluidas.has(linea.descuentoId) && !linea.huboOtro;
  return { linea, correcto: nada ? 0 : null, faltaDeOtras: 0, pedido: 0, rehecho: {} };
}

interface PorRehacer {
  linea: LineaRetenida;
  corregidas: ReadonlyMap<string, number>;
  tope: number | undefined;
}

function rehacerLinea(persona: RetencionesDeUnaPersona, { linea, corregidas, tope }: PorRehacer): LineaRehecha {
  const excluidas = excluidasEn(persona, linea.periodoHasta);
  const recibo = persona.recibos.get(linea.reciboId);
  if (recibo === undefined) return sinFoto(linea, excluidas);
  const ordenes = persona.paraMedir.get(linea.reciboId) ?? [];
  const descontadoEnElMes = delMesAntes(persona, linea, corregidas);
  const { descuentoId } = linea;
  const rehecho = rehacerRecibo(recibo, { ordenes, descuentoId, excluidas, descontadoEnElMes, tope });
  return {
    linea,
    correcto: Math.min(linea.monto, rehecho.tomado.get(descuentoId) ?? 0),
    faltaDeOtras: faltaDeOtras(persona, { linea, rehecho, ordenes }),
    pedido: rehecho.pedido,
    rehecho: Object.fromEntries(rehecho.tomado),
  };
}

export interface OpcionesDeRehacer {
  /** Cuánto de cada línea cuenta como ya tomado del mes para las siguientes; por omisión, lo que le correspondía. */
  tomado?: (rehecha: LineaRehecha) => number | null;
  /** Lo más que la orden revisada puede tomar en una línea, por id de línea. */
  topes?: ReadonlyMap<string, number>;
}

/** Las líneas de la orden rehechas en orden de período. */
export function rehacerLineas(
  persona: RetencionesDeUnaPersona,
  descuentoId: string,
  { tomado = ({ correcto }) => correcto, topes }: OpcionesDeRehacer = {},
): LineaRehecha[] {
  const corregidas = new Map<string, number>();
  return persona.lineas
    .filter((linea) => linea.descuentoId === descuentoId)
    .sort(porPeriodo)
    .map((linea) => {
      const rehecha = rehacerLinea(persona, { linea, corregidas, tope: topes?.get(linea.lineaId) });
      const delMes = rehecha.correcto === null ? null : tomado(rehecha);
      if (delMes !== null) corregidas.set(linea.lineaId, delMes);
      return rehecha;
    });
}
