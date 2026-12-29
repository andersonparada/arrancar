/** Lo que un hecho real consume de lo previsto: primero lo de su mes y después lo atrasado, de lo más viejo. */
import type { HechoQueConsume, MedidaQueConsume, RubroDelDinero } from './previsto.js';

export interface Pieza {
  renglonId: string;
  rubroId: string;
  mes: string;
  mesesParaPagar: number;
  pendiente: number;
  /** Salió de «mover»: no es lo que el renglón tenía en ese mes. */
  movida: boolean;
  /** Es un resto pequeño que se dio por terminado: ya no falta. */
  terminada: boolean;
}

export interface ReglasDeConsumo {
  rubros: readonly RubroDelDinero[];
  restoQueSeIgnora: number;
}

export const faltaEn = ({ pendiente, terminada }: Pieza): number => (terminada ? 0 : pendiente);

const esDeSuCuenta = ({ cuentaIds }: RubroDelDinero, { cuentaId }: HechoQueConsume): boolean =>
  !!cuentaId && cuentaIds.includes(cuentaId);

/** Las ventas consumen los ingresos en conjunto (lo que no es venta, solo su rubro sin IVA); la planilla, en sus rubros; lo demás, por concepto o cuenta. */
function consume(rubro: RubroDelDinero, hecho: HechoQueConsume): boolean {
  if (hecho.medidas.includes('planilla')) return rubro.esDePlanilla;
  if (!hecho.medidas.includes(rubro.mide as MedidaQueConsume)) return false;
  if (rubro.mide === 'ingreso') return !hecho.noEsVenta || (!rubro.pagaIva && esDeSuCuenta(rubro, hecho));
  return rubro.conceptoIds.includes(hecho.conceptoId ?? '') || esDeSuCuenta(rubro, hecho);
}

/** Un resto terminado solo recibe lo de su propio mes: no le quita a otro mes lo que sí falta. */
function alcanza({ mes, soloDelMes, adelantado }: HechoQueConsume, pieza: Pieza): boolean {
  if (pieza.mes === mes) return true;
  if (soloDelMes || pieza.terminada) return false;
  return adelantado || pieza.mes < mes;
}

/** Su mes; luego (solo un anticipo) los siguientes; luego lo atrasado; cada grupo, de lo más viejo a lo más nuevo. */
const grupoDe = (mes: string, pieza: Pieza) => (pieza.mes === mes ? 0 : pieza.mes > mes ? 1 : 2);

function candidatas(piezas: readonly Pieza[], hecho: HechoQueConsume, rubros: readonly RubroDelDinero[]): Pieza[] {
  const orden = new Map(
    rubros
      .filter((rubro) => consume(rubro, hecho))
      .sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id))
      .map((rubro, i) => [rubro.id, i]),
  );
  return piezas
    .filter((pieza) => orden.has(pieza.rubroId) && alcanza(hecho, pieza))
    .sort(
      (a, b) =>
        grupoDe(hecho.mes, a) - grupoDe(hecho.mes, b) ||
        a.mes.localeCompare(b.mes) ||
        orden.get(a.rubroId)! - orden.get(b.rubroId)! ||
        Number(a.movida) - Number(b.movida) ||
        a.renglonId.localeCompare(b.renglonId),
    );
}

/** Un resto pequeño de un rubro y mes que ya tuvo gasto se da por terminado. */
function terminarResto(piezas: readonly Pieza[], { rubroId, mes }: Pieza, limite: number): void {
  const suyas = piezas.filter((pieza) => pieza.rubroId === rubroId && pieza.mes === mes);
  if (suyas.reduce((total, pieza) => total + faltaEn(pieza), 0) > limite) return;
  for (const pieza of suyas) pieza.terminada = true;
}

/** Devuelve lo que el hecho no encontró dónde consumir. */
export function consumir(piezas: readonly Pieza[], hecho: HechoQueConsume, reglas: ReglasDeConsumo): number {
  let queda = hecho.centavos;
  const tocadas: Pieza[] = [];
  for (const pieza of candidatas(piezas, hecho, reglas.rubros)) {
    const quitado = Math.min(pieza.pendiente, queda);
    if (quitado <= 0) continue;
    pieza.pendiente -= quitado;
    queda -= quitado;
    tocadas.push(pieza);
  }
  for (const pieza of tocadas) terminarResto(piezas, pieza, reglas.restoQueSeIgnora);
  return queda;
}
