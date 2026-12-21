import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { lineaDelDescuento, otrosQueCorren } from '../descuentos-programados.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo } from '../entrada.js';
import type { LineaCalculada } from '../salida.js';
import { esCondonable } from '../../datos-de-descuento.js';
import { tomarDe, topeEn, type Disponible, type Fuente } from './disponible-del-finiquito.js';
import type { PoliticaDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

/**
 * Una línea que pide descuento en los pasos 4 a 6 de la prelación (§3.10, §23.5): los anticipos y deudas con el patrono
 * (paso 4, solo les limita lo disponible) y los préstamos de terceros y voluntarios (pasos 5 y 6, con el límite del art. 96).
 */
export interface PedidaDelFiniquito {
  linea: LineaCalculada;
  /** Todo lo que no es anticipo (deuda con el patrono, préstamo de tercero, voluntario): solo toma la parte embargable (CT art. 96 y 99). */
  limitada: boolean;
  /** Deuda con el patrono: va en el paso 4, antes de los préstamos de terceros y voluntarios, con la misma capacidad. */
  delPatrono?: boolean;
  /** La línea ya dice todo (el saldo se conserva): no toma nada del recibo. */
  fija: boolean;
  /** Lo que alguien fijó a mano en la línea: toma primero y, si pasa de lo que cabe, se reduce al límite (CT arts. 96 y 99). */
  ajustada?: boolean;
}

/** Lo que va quedando mientras se aplican: lo disponible por fuente y la capacidad de los voluntarios. */
export interface RestanteDelFiniquito {
  disponible: Disponible;
  capacidad: number;
  /** Las fuentes que un anticipo puede tomar: lo salarial y, con la autorización escrita, el aguinaldo y el Bono 14 (nunca la indemnización). */
  fuentesDelAnticipo: readonly Fuente[];
}

const NATURALEZAS_LIMITADAS = ['prestamo_de_tercero', 'otro_descuento_voluntario', 'cuota_sindical'];

/** Una novedad de descuento que la empresa agrega: sigue la regla de la clase de su naturaleza (§23.5). */
export const pedidaDeNovedad = (linea: LineaCalculada): PedidaDelFiniquito => ({
  linea,
  limitada: NATURALEZAS_LIMITADAS.includes(linea.naturaleza),
  fija: false,
});

/** Una línea de capacidad limitada ajustada a mano: pide exactamente su monto y gasta la capacidad antes que los calculados. */
export const pedidaAjustada = (linea: LineaCalculada): PedidaDelFiniquito => ({
  linea,
  limitada: true,
  fija: false,
  ajustada: true,
});

/** Un anticipo ajustado a mano: pide exactamente su monto y solo toma de las fuentes del anticipo, nunca de la indemnización. */
export const pedidaAjustadaDeAnticipo = (linea: LineaCalculada): PedidaDelFiniquito => ({
  linea,
  limitada: false,
  fija: false,
  ajustada: true,
});

/**
 * La línea de un anticipo, deuda con el patrono, préstamo de tercero u otro voluntario: pide todo su saldo. Solo el
 * anticipo (y el pago en exceso) toma hasta lo disponible (CT art. 99, primer párrafo); toda otra clase, la deuda con
 * el patrono incluida, solo toma la parte embargable (art. 99, último párrafo). Con `saldo_de_anticipos = conservar` el
 * anticipo y la deuda salen en cero con todo el saldo pendiente. Sin saldo no hay línea.
 */
function pedidaDeProgramado(
  contexto: ContextoDeEmbargos,
  descuento: DescuentoDeCalculo,
  politica: PoliticaDeDescuentosDelFiniquito,
): PedidaDelFiniquito | null {
  const saldo = descuento.saldo ?? 0;
  if (saldo <= 0) return null;
  const deuda = esCondonable(descuento.clase);
  const conserva = deuda && politica.saldoDeAnticipos === 'conservar';
  const montos = { monto: conserva ? 0 : saldo, pendiente: conserva ? saldo : 0 };
  const linea = lineaDelDescuento(contexto, descuento, montos);
  return { linea, limitada: descuento.clase !== 'anticipo', delPatrono: deuda, fija: conserva };
}

/** Los descuentos programados que no son embargos (la cuota sindical no se descuenta en el finiquito). */
export function pedidasDeProgramados(
  contexto: ContextoDeEmbargos,
  politica: PoliticaDeDescuentosDelFiniquito,
): PedidaDelFiniquito[] {
  return otrosQueCorren(contexto)
    .filter(({ clase }) => clase !== 'cuota_sindical')
    .map((descuento) => pedidaDeProgramado(contexto, descuento, politica))
    .filter((pedida): pedida is PedidaDelFiniquito => pedida !== null);
}

/** Primero los anticipos, luego las deudas con el patrono y al final los préstamos y voluntarios; dentro, el orden del recibo. */
export function ordenar(
  pedidas: readonly PedidaDelFiniquito[],
  conceptos: ReadonlyMap<string, ConceptoDeCalculo>,
): PedidaDelFiniquito[] {
  const orden = ({ linea }: PedidaDelFiniquito) => conceptos.get(linea.conceptoId)?.ordenEnRecibo ?? 0;
  const rango = ({ limitada, delPatrono, ajustada }: PedidaDelFiniquito) =>
    ajustada ? -1 : limitada ? (delPatrono ? 1 : 2) : 0;
  return [...pedidas].sort((a, b) => rango(a) - rango(b) || orden(a) - orden(b));
}

/** Por qué una línea quedó con saldo sin descontar. */
export type CausaDelSaldo =
  | 'limite_legal'
  | 'sin_disponible'
  | 'sin_autorizacion_aguinaldo_bono14'
  | 'monto_desconocido'
  | 'conservado_por_la_empresa';

/** La causa real de lo que no cupo: sin salario, el tope de ley o la regla del aguinaldo y el Bono 14 (CT arts. 96 y 99). */
function causaDeLoPendiente(
  pedida: Pick<PedidaDelFiniquito, 'limitada'>,
  antes: { disponible: Disponible; capacidad: number; fuentes: readonly Fuente[] },
): CausaDelSaldo {
  const { disponible, capacidad, fuentes } = antes;
  if (pedida.limitada) return capacidad < disponible.salarial ? 'limite_legal' : 'sin_disponible';
  const hayAnualSinPermiso = !fuentes.includes('anual') && disponible.anual > 0;
  return hayAnualSinPermiso ? 'sin_autorizacion_aguinaldo_bono14' : 'sin_disponible';
}

/** Lo aplicado de cada línea y por qué quedó pendiente lo que no cupo. */
export interface PedidasAplicadas {
  aplicadas: Map<LineaCalculada, LineaCalculada>;
  /** Por el id del descuento programado. */
  causas: Map<string, CausaDelSaldo>;
}

/** Lo que pide la línea: una ajustada a mano pide exactamente su monto; las demás, su monto y lo que les quedó pendiente. */
const pedidoDe = ({ linea, ajustada }: PedidaDelFiniquito): number =>
  ajustada ? linea.monto : linea.monto + linea.pendienteNoDescontado;

/** El tope de una línea: lo disponible en sus fuentes y, si es limitada, también la capacidad común. */
function topeDe(limitada: boolean, restante: RestanteDelFiniquito, fuentes: readonly Fuente[]): number {
  const disponible = topeEn(restante.disponible, fuentes);
  return limitada ? Math.min(disponible, restante.capacidad) : disponible;
}

/** Aplica cada línea contra lo que queda: lo que no cabe queda pendiente y no se fuerza. */
export function aplicarPedidas(
  pedidas: readonly PedidaDelFiniquito[],
  restante: RestanteDelFiniquito,
): PedidasAplicadas {
  const aplicadas = new Map<LineaCalculada, LineaCalculada>();
  const causas = new Map<string, CausaDelSaldo>();
  for (const pedida of pedidas) {
    const { linea, limitada, fija } = pedida;
    if (fija) continue;
    const pedido = pedidoDe(pedida);
    const fuentes: readonly Fuente[] = limitada ? ['salarial'] : restante.fuentesDelAnticipo;
    const tope = topeDe(limitada, restante, fuentes);
    const antes = { disponible: { ...restante.disponible }, capacidad: restante.capacidad, fuentes };
    const monto = tomarDe(restante.disponible, Math.min(pedido, tope), fuentes);
    if (limitada) restante.capacidad -= monto;
    aplicadas.set(linea, { ...linea, monto, pendienteNoDescontado: pedido - monto });
    if (monto < pedido && linea.descuentoProgramadoId !== null)
      causas.set(linea.descuentoProgramadoId, causaDeLoPendiente(pedida, antes));
  }
  return { aplicadas, causas };
}
