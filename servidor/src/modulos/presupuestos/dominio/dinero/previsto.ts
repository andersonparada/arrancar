import type { MedidaDeRubro, SentidoDeRubro } from '../rubro.js';
import type { Seguimiento } from './seguimiento.js';

/**
 * Lo previsto que todavía falta. El primer hecho real consume lo previsto de su rubro; lo que la persona diga (mover,
 * «Ya se hizo», quitar) manda sobre lo que queda. Todo en centavos y sin IVA.
 */

export interface RubroDelDinero {
  id: string;
  nombre: string;
  orden: number;
  mide: MedidaDeRubro;
  mueveDinero: boolean;
  pagaIva: boolean;
  sentido: SentidoDeRubro | null;
  esDePlanilla: boolean;
  cuentaIds: readonly string[];
  conceptoIds: readonly string[];
}

export interface RenglonPrevisto {
  id: string;
  rubroId: string;
  mes: string;
  mesesParaPagar: number;
  centavos: number;
}

export type MedidaQueConsume = 'gasto' | 'compra' | 'inversion' | 'ingreso' | 'planilla';

export interface HechoQueConsume {
  mes: string;
  centavos: number;
  /** Lo que puede medir: una compra de inventario sin control de bodega es gasto y compra, y consume una sola vez. */
  medidas: readonly MedidaQueConsume[];
  conceptoId?: string | undefined;
  cuentaId?: string | null | undefined;
  /** No consume lo arrastrado de meses anteriores (la cuota patronal, que puede no estar presupuestada). */
  soloDelMes?: boolean;
}

export interface Pieza {
  renglonId: string;
  rubroId: string;
  mes: string;
  mesesParaPagar: number;
  pendiente: number;
  /** Salió de «mover»: no es lo que el renglón tenía en ese mes. */
  movida: boolean;
}

export interface EntradaDelPrevisto {
  rubros: readonly RubroDelDinero[];
  renglones: readonly RenglonPrevisto[];
  seguimientos: readonly Seguimiento[];
  hechos: readonly HechoQueConsume[];
  /** Si ya hubo gasto y sobra hasta esto en un rubro y mes, se da por terminado. */
  restoQueSeIgnora: number;
}

/** Quita hasta `monto` de las piezas, en su orden; devuelve lo que no alcanzó a quitar. */
function descontar(piezas: readonly Pieza[], monto: number, alDescontar?: (pieza: Pieza) => void): number {
  let falta = monto;
  for (const pieza of piezas) {
    const quitado = Math.min(pieza.pendiente, falta);
    if (quitado <= 0) continue;
    pieza.pendiente -= quitado;
    falta -= quitado;
    alDescontar?.(pieza);
  }
  return falta;
}

const porMes = (a: Pieza, b: Pieza) => a.mes.localeCompare(b.mes);

/** Primero las del mismo mes; después, lo arrastrado de antes, de lo más viejo a lo más nuevo, y lo movido al final. */
const delMesPrimero = (mes: string) => (a: Pieza, b: Pieza) =>
  Number(b.mes === mes) - Number(a.mes === mes) || porMes(a, b) || Number(a.movida) - Number(b.movida);

/** Las piezas de cada renglón, en el orden en que nacieron: lo original y cada cosa que se movió a otro mes. */
function piezasDe(renglones: readonly RenglonPrevisto[], seguimientos: readonly Seguimiento[]): Pieza[] {
  return renglones.flatMap(({ id, rubroId, mes, mesesParaPagar, centavos }) => {
    const base = { renglonId: id, rubroId, mesesParaPagar };
    const piezas: Pieza[] = [{ ...base, mes, pendiente: centavos, movida: false }];
    for (const movido of seguimientos.filter((s) => s.renglonId === id && s.accion === 'mover')) {
      // De lo más nuevo de ese mes: lo anterior es lo que los hechos ya consumieron.
      const delOrigen = piezas.filter((pieza) => pieza.mes === movido.mesOrigen).reverse();
      const sinMover = descontar(delOrigen, movido.centavos);
      const pendiente = movido.centavos - sinMover;
      piezas.push({ ...base, mes: movido.mesNuevo ?? mes, pendiente, movida: true });
    }
    return piezas;
  });
}

/** Los ingresos se consumen en conjunto; la planilla, en sus rubros; lo demás, por concepto o cuenta. */
function consume(rubro: RubroDelDinero, hecho: HechoQueConsume): boolean {
  if (hecho.medidas.includes('planilla')) return rubro.esDePlanilla;
  if (!hecho.medidas.includes(rubro.mide as MedidaQueConsume)) return false;
  if (rubro.mide === 'ingreso') return true;
  return (
    rubro.conceptoIds.includes(hecho.conceptoId ?? '') || (!!hecho.cuentaId && rubro.cuentaIds.includes(hecho.cuentaId))
  );
}

/** Un hecho consume lo de su mes y lo arrastrado de antes. */
const alcanza = ({ mes, soloDelMes }: HechoQueConsume, pieza: Pieza) =>
  soloDelMes ? pieza.mes === mes : pieza.mes <= mes;

const claveDe = ({ rubroId, mes }: Pieza) => `${rubroId}|${mes}`;

/**
 * Antes que lo movido se consume lo que queda del mes del que salió: un hecho ya contado al mover no vuelve a consumir
 * lo que se movió. `nacidas` trae las piezas en el orden en que nacieron.
 */
function loAnteriorPrimero(candidatas: readonly Pieza[], nacidas: readonly Pieza[]): Pieza[] {
  return candidatas.flatMap((pieza) =>
    nacidas
      .slice(0, nacidas.indexOf(pieza) + 1)
      .filter((anterior) => anterior.renglonId === pieza.renglonId && candidatas.includes(anterior)),
  );
}

function consumirHechos(piezas: readonly Pieza[], { rubros, hechos }: EntradaDelPrevisto): Set<string> {
  const conGasto = new Set<string>();
  const orden = new Map([...rubros].sort((a, b) => a.orden - b.orden).map((rubro, i) => [rubro.id, i]));
  for (const hecho of [...hechos].sort((a, b) => a.mes.localeCompare(b.mes))) {
    const suyos = new Set(rubros.filter((rubro) => consume(rubro, hecho)).map(({ id }) => id));
    const candidatas = piezas
      .filter((pieza) => suyos.has(pieza.rubroId) && alcanza(hecho, pieza))
      .sort((a, b) => delMesPrimero(hecho.mes)(a, b) || orden.get(a.rubroId)! - orden.get(b.rubroId)!);
    descontar(loAnteriorPrimero(candidatas, piezas), hecho.centavos, (pieza) => conGasto.add(claveDe(pieza)));
  }
  return conGasto;
}

/** Un resto pequeño de un rubro y mes que ya tuvo gasto se da por terminado. */
function ignorarRestos(piezas: readonly Pieza[], conGasto: ReadonlySet<string>, limite: number): void {
  for (const clave of conGasto) {
    const suyas = piezas.filter((pieza) => claveDe(pieza) === clave);
    if (suyas.reduce((total, pieza) => total + pieza.pendiente, 0) > limite) continue;
    for (const pieza of suyas) pieza.pendiente = 0;
  }
}

/** Lo que falta de cada renglón, en las piezas y meses en que ahora se espera. */
export function loQueFalta(entrada: EntradaDelPrevisto): Pieza[] {
  const piezas = piezasDe(entrada.renglones, entrada.seguimientos);
  const conGasto = consumirHechos(piezas, entrada);
  ignorarRestos(piezas, conGasto, entrada.restoQueSeIgnora);
  for (const { renglonId, accion, centavos, mesOrigen } of entrada.seguimientos) {
    if (accion === 'mover') continue;
    const suyas = piezas.filter((pieza) => pieza.renglonId === renglonId && pieza.mes === mesOrigen);
    descontar(suyas, centavos);
  }
  return piezas.filter((pieza) => pieza.pendiente > 0);
}
